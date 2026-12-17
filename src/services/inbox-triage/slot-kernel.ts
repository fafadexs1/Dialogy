import 'server-only';

import { createHash } from 'node:crypto';
import { z } from 'zod';
import { db } from '@/lib/db';
import { evaluateAutomations } from '@/lib/automation-engine';
import type {
  TriagePolicyIR,
  TriageSlotRuntimeEntry,
  TriageSlotSpec,
  TriageSlotStateMap,
} from '@/lib/inbox-triage';
import type { Contact } from '@/lib/types';
import { isValidBrazilianDocument, normalizeBrazilianDocument } from '@/lib/brazilian-document';
import {
  extractStudioFieldCandidate,
  validateStudioField,
} from '@/services/agent-studio/collection';
import { studioCrmProfileField } from '@/services/agent-studio/crm-fields';
import { matchProhibitedStudioField } from '@/services/agent-studio/policy';
import { CollectedFieldDefinitionSchema, type CollectedFieldDefinition } from '@/services/agent-studio/types';
import { requestDecisionJson } from '@/services/ai/platform-json';
import { extractAutopilotSlots, isValidCustomerIdentifier } from '@/services/autopilot/slots';
import type { TriageAgentRuleContext } from './active-rules';

export type ValidatedSlotCapture = {
  slot: TriageSlotSpec;
  value: string;
  normalizedValue: string;
  source: 'crm_prefill' | 'deterministic' | 'llm_evidence';
  sourceMessageId?: string;
  receiptFingerprint: string;
};

export type SlotExtractionTurnResult = {
  nextSlotState: TriageSlotStateMap;
  newlyValidatedSlots: ValidatedSlotCapture[];
  invalidFeedback: Array<{ key: string; label: string; error: string; attempts: number }>;
  refusedSlotKeys: string[];
};

const StructuredFieldExtractorSchema = z.object({
  extracted: z
    .array(
      z.object({
        key: z.string().min(1),
        value: z.string().min(1).max(1000),
        evidence: z.string().min(1).max(1000),
        customerRefused: z.boolean().nullable().optional(),
      }),
    )
    .max(15)
    .default([]),
  refusedKeys: z.array(z.string()).max(10).default([]),
});

const STRUCTURED_FIELD_EXTRACTOR_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['extracted', 'refusedKeys'],
  properties: {
    extracted: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['key', 'value', 'evidence', 'customerRefused'],
        properties: {
          key: { type: 'string' },
          value: { type: 'string' },
          evidence: { type: 'string' },
          customerRefused: { type: ['boolean', 'null'] },
        },
      },
    },
    refusedKeys: {
      type: 'array',
      items: { type: 'string' },
    },
  },
};

function normalizeComparable(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeSlotReceiptFingerprint(input: {
  key: string;
  normalizedValue: string;
  sourceMessageId?: string | null;
}): string {
  return createHash('sha256')
    .update(`${input.key}:${input.normalizedValue}:${input.sourceMessageId || 'crm'}`)
    .digest('hex');
}

function toCollectedFieldDef(slot: TriageSlotSpec): CollectedFieldDefinition {
  const mappedType =
    slot.type === 'free_text' || slot.type === 'name'
      ? 'text'
      : slot.type;
  return CollectedFieldDefinitionSchema.parse({
    id: slot.key,
    variableKey: slot.key,
    name: slot.label,
    type: mappedType,
    required: slot.required,
    promptMessage: slot.promptHint || `Informe ${slot.label}`,
    options: slot.options,
    maxAttempts: slot.maxAttempts,
  });
}

function isUsableContactName(name?: string | null): boolean {
  const trimmed = String(name || '').trim();
  if (trimmed.length < 2) return false;
  if (/^\+?\d[\d\s().-]{6,}$/.test(trimmed)) return false;
  if (/^(?:cliente|whatsapp(?:\s+user)?|sem nome|desconhecido|usuario|visitante)$/i.test(normalizeComparable(trimmed))) {
    return false;
  }
  return /[a-zA-ZÀ-ÿ]{2,}/.test(trimmed);
}

function isSlotSatisfied(slot: TriageSlotSpec, entry?: TriageSlotRuntimeEntry): boolean {
  if (!entry) return false;
  if (entry.status === 'valid') return true;
  if (slot.allowUnavailable && entry.status === 'unavailable') return true;
  return false;
}

export function getMissingRequiredSlots(
  policy: TriagePolicyIR,
  slotState: TriageSlotStateMap,
): TriageSlotSpec[] {
  return policy.requiredSlots.filter(
    (slot) => slot.required && !isSlotSatisfied(slot, slotState[slot.key]),
  );
}

function looksLikeNonNamePhrase(text: string): boolean {
  const norm = normalizeComparable(text);
  if (!norm) return true;
  if (
    /\b(?:quero|preciso|gostaria|estou|tenho|quero falar|atendente|ajuda|segunda via|fatura|boleto|nao sei|nao tenho|cancelar|plano|internet|suporte|problema|duvida|atendimento|obrigado|obrigada|tudo bem|bom dia|boa tarde|boa noite|meu|minha|mudar|trocar|contratar|pagar|parcelar|sem sinal|lento|caiu|ola|oi)\b/.test(
      norm,
    )
  ) {
    return true;
  }
  return false;
}

function validateTriageSlotValue(
  slot: TriageSlotSpec,
  rawCandidate: unknown,
): { valid: true; value: string; normalizedValue: string } | { valid: false; error: string } {
  const trimmed = String(rawCandidate ?? '').trim();
  if (!trimmed) {
    return { valid: false, error: `Informe ${slot.label}.` };
  }

  if (slot.type === 'name') {
    if (trimmed.length < 2 || /^\d+$/.test(trimmed) || !/[a-zA-ZÀ-ÿ]{2,}/.test(trimmed)) {
      return { valid: false, error: 'Informe um nome válido (apenas letras).' };
    }
    if (looksLikeNonNamePhrase(trimmed)) {
      return { valid: false, error: 'Confirme o nome completo do cliente.' };
    }
    const cleanName = trimmed
      .replace(/^(?:meu nome [eé]|me chamo|sou o|sou a|nome[:=])\s+/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanName.length < 2 || looksLikeNonNamePhrase(cleanName)) {
      return { valid: false, error: 'Informe um nome válido.' };
    }
    return { valid: true, value: cleanName, normalizedValue: cleanName };
  }

  if (slot.type === 'cpf') {
    const digits = trimmed.replace(/[.\-\s]/g, '');
    if (!/^\d{11}$/.test(digits) || !isValidCustomerIdentifier(digits)) {
      return { valid: false, error: 'O CPF informado é inválido. Peça para o cliente conferir os 11 dígitos.' };
    }
    return { valid: true, value: trimmed, normalizedValue: digits };
  }

  if (slot.type === 'cnpj') {
    const normalized = normalizeBrazilianDocument(trimmed);
    if (!isValidBrazilianDocument(normalized) || normalized.length !== 14) {
      return { valid: false, error: 'O CNPJ informado é inválido. Peça para conferir os 14 dígitos.' };
    }
    return { valid: true, value: trimmed, normalizedValue: normalized };
  }

  if (slot.type === 'cpf_cnpj') {
    const normalized = normalizeBrazilianDocument(trimmed);
    if (!isValidBrazilianDocument(normalized)) {
      return { valid: false, error: 'O CPF ou CNPJ informado é inválido. Peça para conferir os dígitos.' };
    }
    return { valid: true, value: trimmed, normalizedValue: normalized };
  }

  const def = toCollectedFieldDef(slot);
  const validated = validateStudioField(def, rawCandidate);
  if (!validated.valid) {
    return { valid: false, error: validated.error };
  }
  const normalizedValue = Array.isArray(validated.value)
    ? validated.value.join(', ')
    : String(validated.value);
  return { valid: true, value: trimmed, normalizedValue };
}

export function hydrateSlotsFromContact(input: {
  policy: TriagePolicyIR;
  contact: Contact | null;
  existingSlotState: TriageSlotStateMap;
}): { slotState: TriageSlotStateMap; prefilledSlots: ValidatedSlotCapture[] } {
  const nextState: TriageSlotStateMap = { ...input.existingSlotState };
  const prefilledSlots: ValidatedSlotCapture[] = [];
  if (!input.contact) return { slotState: nextState, prefilledSlots };

  const customFields = (input.contact.custom_fields || {}) as Record<string, unknown>;

  for (const slot of input.policy.requiredSlots) {
    if (!slot.reuseFromCrm) continue;
    const current = nextState[slot.key];
    if (isSlotSatisfied(slot, current)) continue;

    let rawCandidate: unknown;
    if (slot.persistTarget.kind === 'contact_profile') {
      switch (slot.persistTarget.profileField) {
        case 'contact.name':
          rawCandidate = isUsableContactName(input.contact.name) ? input.contact.name : undefined;
          break;
        case 'contact.email':
          rawCandidate = input.contact.email || undefined;
          break;
        case 'contact.phone':
          rawCandidate = input.contact.phone || undefined;
          break;
        case 'contact.address':
          rawCandidate = input.contact.address || undefined;
          break;
      }
    } else if (slot.persistTarget.kind === 'custom_field') {
      if (slot.persistTarget.customFieldId && customFields[slot.persistTarget.customFieldId] != null) {
        rawCandidate = customFields[slot.persistTarget.customFieldId];
      } else if (
        slot.persistTarget.customFieldLabel &&
        customFields[slot.persistTarget.customFieldLabel] != null
      ) {
        rawCandidate = customFields[slot.persistTarget.customFieldLabel];
      }
    } else if (slot.type === 'cpf' || slot.type === 'cnpj' || slot.type === 'cpf_cnpj') {
      const matchingKey = Object.keys(customFields).find((k) =>
        /\b(?:cpf|cnpj|documento)\b/i.test(normalizeComparable(k)),
      );
      if (matchingKey) rawCandidate = customFields[matchingKey];
    }

    if (rawCandidate == null || String(rawCandidate).trim() === '') continue;
    const check = validateTriageSlotValue(slot, rawCandidate);
    if (!check.valid) continue;

    const receiptFingerprint = computeSlotReceiptFingerprint({
      key: slot.key,
      normalizedValue: check.normalizedValue,
      sourceMessageId: 'crm_prefill',
    });
    nextState[slot.key] = {
      status: 'valid',
      value: check.value,
      normalizedValue: check.normalizedValue,
      attempts: current?.attempts || 0,
      source: 'crm_prefill',
      receiptFingerprint,
      updatedAt: new Date().toISOString(),
    };
    prefilledSlots.push({
      slot,
      value: check.value,
      normalizedValue: check.normalizedValue,
      source: 'crm_prefill',
      receiptFingerprint,
    });
  }

  return { slotState: nextState, prefilledSlots };
}

function extractNameCandidateFromMessage(message: string, isDirectNameAnswer: boolean): string | null {
  const trimmed = message.trim();
  if (!trimmed) return null;

  // Explicit label or self-introduction
  const labelled = /(?:^|[\n;,|])\s*(?:nome(?:\s+completo)?)\s*(?::|=|\s+[eé]\s+)\s*([^\n;,|]{2,100})/i.exec(trimmed);
  if (labelled?.[1]) {
    return labelled[1].replace(/\s+(?:e|cpf|cnpj|email|e-mail|tel|telefone).*$/i, '').trim();
  }
  const intro = /\b(?:meu nome [eé]|me chamo|sou o|sou a)\s+([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){0,5})/i.exec(trimmed);
  if (intro?.[1]) {
    return intro[1].replace(/\s+(?:e|cpf|cnpj|meu|minha).*$/i, '').trim();
  }

  // Name + document/phone/email/cep combined in a single message (e.g. "Maria Silva, CPF 52998224725" or "Lucas Andrade, telefone (11) 98765-4321")
  const beforeStructuredField =
    /^([A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){1,5})[\s,;|-]+(?:(?:cpf|cnpj|telefone|tel|whatsapp|whats|celular|fone|email|e-mail|cep)\b[:=\s-]*|\d{3}[.\s-]?\d{3}[.\s-]?\d{3}[-\s]?\d{2}|\(\d{2}\)\s*\d{4,5}|[^\s@]+@[^\s@]+\.[^\s@]+)/i.exec(
      trimmed,
    );
  if (beforeStructuredField?.[1] && !looksLikeNonNamePhrase(beforeStructuredField[1])) {
    return beforeStructuredField[1].trim();
  }

  if (isDirectNameAnswer && !/[?？]/.test(trimmed)) {
    const clean = trimmed
      .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '')
      .replace(/\b(?:cpf|cnpj|email|e-mail)\b[:=\s-]*/gi, '')
      .replace(/[,;|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (/^[A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+){0,6}$/.test(clean) && clean.length >= 2 && !looksLikeNonNamePhrase(clean)) {
      return clean;
    }
  }
  return null;
}

function extractPhoneCandidateFromMessage(message: string, isDirectPhoneAnswer: boolean): string | null {
  const labelledRegex =
    /(?:^|[\n;,|]|\b)(?:telefone|tel|whatsapp|whats|celular|fone|contato)\s*(?::|=|\s+[eé]\s+)?\s*(\+?(?:\d[\d\s().-]{8,18}\d))/gi;
  for (const match of message.matchAll(labelledRegex)) {
    const raw = String(match[1] || '').trim();
    if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(raw)) continue;
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) {
      return raw;
    }
  }

  const formattedPhoneRegex = /(?:\+55\s*)?(?:\(\d{2}\)\s*|\b\d{2}\s+)(?:9\s*)?\d{4}[-\s.]?\d{4}\b/g;
  for (const match of message.matchAll(formattedPhoneRegex)) {
    const raw = match[0].trim();
    const idx = match.index ?? 0;
    const nearby = normalizeComparable(message.slice(Math.max(0, idx - 24), idx + raw.length + 12));
    if (/\b(?:cpf|cnpj|cep|protocolo)\b/.test(nearby)) continue;
    const digits = raw.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) {
      return raw;
    }
  }

  if (isDirectPhoneAnswer) {
    const bareDigitsMatch = /\b(\d{10,15})\b/.exec(message);
    if (bareDigitsMatch?.[1]) {
      return bareDigitsMatch[1];
    }
  }

  return null;
}

function extractDirectDocumentDigits(message: string, type: 'cpf' | 'cnpj' | 'cpf_cnpj', directAnswer: boolean): string | null {
  if (type === 'cpf' || type === 'cpf_cnpj') {
    const cpfRegex = /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g;
    const matches = [...message.matchAll(cpfRegex)];
    for (const match of matches) {
      const raw = match[0];
      const idx = match.index ?? 0;
      const nearby = normalizeComparable(message.slice(Math.max(0, idx - 30), idx + raw.length + 15));
      if (!/[.\-]/.test(raw) && /\b(?:telefone|tel|whatsapp|celular|fone)\b/.test(nearby)) {
        continue;
      }
      return raw;
    }
  }
  if (type === 'cnpj' || type === 'cpf_cnpj') {
    const cnpjRegex = /\b[A-Z\d]{2}\.?[A-Z\d]{3}\.?[A-Z\d]{3}\/?[A-Z\d]{4}-?\d{2}\b/i;
    const match = cnpjRegex.exec(message);
    if (match?.[0]) return match[0];
  }
  return null;
}

function evidenceMatchesMessage(message: string, evidence: string): boolean {
  const normMsg = normalizeComparable(message);
  const normEv = normalizeComparable(evidence);
  return Boolean(normEv && normMsg.includes(normEv));
}

export async function extractAndValidateTriageSlots(input: {
  workspaceId: string;
  policy: TriagePolicyIR;
  slotState: TriageSlotStateMap;
  lastAskedSlotKey: string | null;
  customerMessage: string;
  sourceMessageId?: string | null;
  skipLlmExtractor?: boolean;
}): Promise<SlotExtractionTurnResult> {
  const nextSlotState: TriageSlotStateMap = { ...input.slotState };
  const newlyValidatedSlots: ValidatedSlotCapture[] = [];
  const invalidFeedback: SlotExtractionTurnResult['invalidFeedback'] = [];
  const refusedSlotKeys: string[] = [];

  const message = String(input.customerMessage || '').trim();
  if (!message) {
    return { nextSlotState, newlyValidatedSlots, invalidFeedback, refusedSlotKeys };
  }

  const missingBefore = getMissingRequiredSlots(input.policy, nextSlotState);
  if (missingBefore.length === 0) {
    return { nextSlotState, newlyValidatedSlots, invalidFeedback, refusedSlotKeys };
  }

  // Stage 1: Deterministic 0ms extractors
  const autopilotSlots = extractAutopilotSlots({ customerMessage: message });
  const remainingMissingAfterSingle = missingBefore.length === 1 ? missingBefore[0]?.key : null;

  for (const slot of input.policy.requiredSlots) {
    if (isSlotSatisfied(slot, nextSlotState[slot.key])) continue;

    const isDirectAnswer =
      input.lastAskedSlotKey === slot.key ||
      (remainingMissingAfterSingle === slot.key && missingBefore.length === 1);

    let candidate: unknown;

    if (slot.type === 'name') {
      candidate =
        extractNameCandidateFromMessage(message, isDirectAnswer) ||
        autopilotSlots.slots.name;
    } else if (slot.type === 'cpf' || slot.type === 'cnpj' || slot.type === 'cpf_cnpj') {
      candidate = extractDirectDocumentDigits(message, slot.type, isDirectAnswer);
      if (!candidate && autopilotSlots.slots.customer_identifier) {
        candidate = autopilotSlots.slots.customer_identifier;
      }
    } else if (slot.type === 'email') {
      candidate = autopilotSlots.slots.email || extractStudioFieldCandidate(toCollectedFieldDef(slot), message, isDirectAnswer);
    } else if (slot.type === 'phone') {
      candidate =
        extractPhoneCandidateFromMessage(message, isDirectAnswer) ||
        autopilotSlots.slots.phone ||
        extractStudioFieldCandidate(toCollectedFieldDef(slot), message, isDirectAnswer);
    } else if (slot.type === 'cep') {
      candidate =
        extractStudioFieldCandidate(toCollectedFieldDef(slot), message, isDirectAnswer) ||
        /\b\d{5}-\d{3}\b/.exec(message)?.[0];
    } else if (slot.type === 'free_text') {
      const def = toCollectedFieldDef(slot);
      const labelled = extractStudioFieldCandidate(def, message, false);
      if (labelled) {
        candidate = labelled;
      } else if (
        isDirectAnswer &&
        !/[?？]\s*$/.test(message) &&
        !/^(?:oi|ol[aá]|bom dia|boa tarde|boa noite|tudo bem)[!.]*$/i.test(message) &&
        message.length >= 3
      ) {
        candidate = message;
      }
    } else {
      candidate = extractStudioFieldCandidate(toCollectedFieldDef(slot), message, isDirectAnswer);
    }

    if (candidate === undefined || candidate === null || String(candidate).trim() === '') {
      continue;
    }

    const prevEntry = nextSlotState[slot.key];
    const check = validateTriageSlotValue(slot, candidate);
    if (check.valid) {
      const receiptFingerprint = computeSlotReceiptFingerprint({
        key: slot.key,
        normalizedValue: check.normalizedValue,
        sourceMessageId: input.sourceMessageId,
      });
      nextSlotState[slot.key] = {
        status: 'valid',
        value: check.value,
        normalizedValue: check.normalizedValue,
        attempts: prevEntry?.attempts || 0,
        source: 'deterministic',
        sourceMessageId: input.sourceMessageId || undefined,
        receiptFingerprint,
        updatedAt: new Date().toISOString(),
      };
      newlyValidatedSlots.push({
        slot,
        value: check.value,
        normalizedValue: check.normalizedValue,
        source: 'deterministic',
        sourceMessageId: input.sourceMessageId || undefined,
        receiptFingerprint,
      });
    } else {
      const nextAttempts = (prevEntry?.attempts || 0) + 1;
      nextSlotState[slot.key] = {
        status: 'invalid_retry',
        value: String(candidate),
        attempts: nextAttempts,
        lastError: check.error,
        updatedAt: new Date().toISOString(),
      };
      invalidFeedback.push({
        key: slot.key,
        label: slot.label,
        error: check.error,
        attempts: nextAttempts,
      });
    }
  }

  // Stage 2: LLM structured extractor ONLY when required slots remain missing & text is informative
  const stillMissing = getMissingRequiredSlots(input.policy, nextSlotState);
  if (
    !input.skipLlmExtractor &&
    stillMissing.length > 0 &&
    message.length >= 2 &&
    !/^(?:oi|ol[aá]|bom dia|boa tarde|boa noite)[!.\s]*$/i.test(message)
  ) {
    try {
      const llmResult = await requestDecisionJson('fieldExtractor', {
        workspaceId: input.workspaceId,
        schemaName: 'triage_slot_extractor',
        schema: StructuredFieldExtractorSchema,
        jsonSchema: STRUCTURED_FIELD_EXTRACTOR_JSON_SCHEMA,
        maxTokens: 450,
        systemPrompt: [
          'Extraia APENAS campos explicitamente informados pelo cliente nesta última mensagem.',
          'REGRA OBRIGATÓRIA: Todo item em `extracted` DEVE conter `evidence` igual a um trecho literal copiado da mensagem do cliente.',
          'Nunca invente, deduza ou complete dados que o cliente não escreveu.',
          'Se o cliente recusar explicitamente informar algum campo, inclua a chave em `refusedKeys`.',
        ].join('\n'),
        userPrompt: [
          `Última pergunta feita ao cliente: ${input.lastAskedSlotKey || 'nenhuma'}`,
          `Campos faltantes: ${stillMissing.map((s) => `${s.key} (${s.label}, tipo=${s.type})`).join('; ')}`,
          `Mensagem do cliente:\n${message}`,
        ].join('\n\n'),
      });

      for (const refused of llmResult.refusedKeys || []) {
        if (stillMissing.some((s) => s.key === refused)) {
          refusedSlotKeys.push(refused);
        }
      }

      for (const item of llmResult.extracted || []) {
        const slot = stillMissing.find((s) => s.key === item.key);
        if (!slot) continue;
        if (item.customerRefused) {
          refusedSlotKeys.push(slot.key);
          continue;
        }
        // Hard anti-hallucination invariant: evidence must exist literally in customerMessage
        if (!evidenceMatchesMessage(message, item.evidence)) {
          continue;
        }
        if (isSlotSatisfied(slot, nextSlotState[slot.key])) continue;

        const prevEntry = nextSlotState[slot.key];
        const check = validateTriageSlotValue(slot, item.value);
        if (check.valid) {
          const receiptFingerprint = computeSlotReceiptFingerprint({
            key: slot.key,
            normalizedValue: check.normalizedValue,
            sourceMessageId: input.sourceMessageId,
          });
          nextSlotState[slot.key] = {
            status: 'valid',
            value: check.value,
            normalizedValue: check.normalizedValue,
            attempts: prevEntry?.attempts || 0,
            source: 'llm_evidence',
            sourceMessageId: input.sourceMessageId || undefined,
            receiptFingerprint,
            updatedAt: new Date().toISOString(),
          };
          newlyValidatedSlots.push({
            slot,
            value: check.value,
            normalizedValue: check.normalizedValue,
            source: 'llm_evidence',
            sourceMessageId: input.sourceMessageId || undefined,
            receiptFingerprint,
          });
        } else if (!invalidFeedback.some((f) => f.key === slot.key)) {
          const nextAttempts = (prevEntry?.attempts || 0) + 1;
          nextSlotState[slot.key] = {
            status: 'invalid_retry',
            value: item.value,
            attempts: nextAttempts,
            lastError: check.error,
            updatedAt: new Date().toISOString(),
          };
          invalidFeedback.push({
            key: slot.key,
            label: slot.label,
            error: check.error,
            attempts: nextAttempts,
          });
        }
      }
    } catch {
      // Deterministic Stage 1 stays authoritative when extractor model is unavailable.
    }
  }

  return {
    nextSlotState,
    newlyValidatedSlots,
    invalidFeedback,
    refusedSlotKeys: [...new Set(refusedSlotKeys)],
  };
}

export async function persistTriageCollectedSlots(input: {
  workspaceId: string;
  chatId: string;
  contactId?: string | null;
  newlyValidatedSlots: ValidatedSlotCapture[];
  ruleContext: TriageAgentRuleContext;
  sourceMessageId?: string | null;
}): Promise<{ persistedKeys: string[]; changedCustomFields: Record<string, string> }> {
  const toPersist = input.newlyValidatedSlots.filter(
    (item) => item.source !== 'crm_prefill' && item.slot.persistTarget.kind !== 'note_only',
  );
  if (toPersist.length === 0) {
    return { persistedKeys: [], changedCustomFields: {} };
  }

  // Tier 0 prohibited check
  for (const item of toPersist) {
    const prohibited = matchProhibitedStudioField(
      toCollectedFieldDef(item.slot),
      input.ruleContext.studioDocument!,
    );
    if (prohibited) {
      throw new Error(`Persistência bloqueada por política de segurança (${prohibited}).`);
    }
  }

  const persistedKeys: string[] = [];
  const changedCustomFields: Record<string, string> = {};
  let resolvedContactId = input.contactId || null;

  const client = await db.connect();
  try {
    await client.query('BEGIN');

    if (!resolvedContactId) {
      const chatRes = await client.query(
        `SELECT contact_id FROM public.chats WHERE id = $1 AND workspace_id = $2 LIMIT 1`,
        [input.chatId, input.workspaceId],
      );
      resolvedContactId = chatRes.rows[0]?.contact_id ? String(chatRes.rows[0].contact_id) : null;
    }
    if (!resolvedContactId) {
      await client.query('ROLLBACK');
      return { persistedKeys, changedCustomFields };
    }

    // Resolve canonical duplicate contacts safely (tolerates minimal PGlite schemas without phone_canonical)
    let contactIds = [resolvedContactId];
    try {
      await client.query('SAVEPOINT sp_dup_contacts');
      const dupRes = await client.query(
        `WITH target AS (
           SELECT id, workspace_id, phone_number_jid, phone_canonical
           FROM public.contacts
           WHERE id = $1 AND workspace_id = $2
           LIMIT 1
         )
         SELECT c.id FROM public.contacts c
         JOIN target t ON t.workspace_id = c.workspace_id
         WHERE c.id = t.id
            OR (t.phone_canonical IS NOT NULL AND c.phone_canonical = t.phone_canonical)
            OR (NULLIF(t.phone_number_jid, '') IS NOT NULL AND c.phone_number_jid = t.phone_number_jid)`,
        [resolvedContactId, input.workspaceId],
      );
      await client.query('RELEASE SAVEPOINT sp_dup_contacts');
      if (dupRes.rows.length > 0) {
        contactIds = dupRes.rows.map((r) => String(r.id));
      }
    } catch {
      await client.query('ROLLBACK TO SAVEPOINT sp_dup_contacts').catch(() => undefined);
      await client.query('RELEASE SAVEPOINT sp_dup_contacts').catch(() => undefined);
    }

    for (const item of toPersist) {
      const target = item.slot.persistTarget;
      if (target.kind === 'contact_profile' && target.profileField) {
        const profile = studioCrmProfileField(target.profileField);
        if (profile) {
          // Safe column from closed whitelist; contacts table does not have updated_at.
          await client.query(
            `UPDATE public.contacts SET ${profile.column} = $1 WHERE id = $2 AND workspace_id = $3`,
            [item.normalizedValue, resolvedContactId, input.workspaceId],
          );
          persistedKeys.push(item.slot.key);
        }
      } else if (target.kind === 'custom_field' && target.customFieldId) {
        const fieldRes = await client.query(
          `SELECT id, label FROM public.custom_field_definitions WHERE id = $1 AND workspace_id = $2 LIMIT 1`,
          [target.customFieldId, input.workspaceId],
        );
        if (fieldRes.rows[0]) {
          for (const cid of contactIds) {
            await client.query(
              `INSERT INTO public.contact_custom_field_values (contact_id, field_id, value)
               VALUES ($1, $2, $3)
               ON CONFLICT (contact_id, field_id)
               DO UPDATE SET value = EXCLUDED.value`,
              [cid, target.customFieldId, item.normalizedValue],
            );
          }
          changedCustomFields[String(fieldRes.rows[0].id)] = item.normalizedValue;
          persistedKeys.push(item.slot.key);
        }
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  // Trigger CRM automations post-commit when custom fields changed
  if (resolvedContactId && Object.keys(changedCustomFields).length > 0) {
    for (const [fieldId, newValue] of Object.entries(changedCustomFields)) {
      evaluateAutomations({
        type: 'custom_field_changed',
        contactId: resolvedContactId,
        workspaceId: input.workspaceId,
        data: {
          custom_field_id: fieldId,
          new_value: newValue,
          changed_fields: changedCustomFields,
        },
      }).catch((err) =>
        console.warn('[TRIAGE_AUTOMATION_TRIGGER_WARN]', err),
      );
    }
  }

  return { persistedKeys, changedCustomFields };
}
