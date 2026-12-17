import 'server-only';

import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  defaultTriageGuardrails,
  isTriageSlotTypeCompatible,
  triagePolicyIRSchema,
  type TriageConflict,
  type TriageGuardrails,
  type TriageOpeningStage,
  type TriagePolicyIR,
  type TriageSlotPersistTarget,
  type TriageSlotSpec,
  type TriageSlotType,
  type TriageTerminalAction,
} from '@/lib/inbox-triage';
import {
  matchProhibitedStudioField,
  matchProhibitedStudioRequest,
  prohibitedStudioDataTerms,
} from '@/services/agent-studio/policy';
import { CollectedFieldDefinitionSchema } from '@/services/agent-studio/types';
import { requestDecisionJson } from '@/services/ai/platform-json';
import { loadTriageAgentRuleContext, type TriageAgentRuleContext } from './active-rules';

const DirectiveCandidateSlotSchema = z.object({
  key: z.string().min(1).max(80),
  label: z.string().min(1).max(160),
  type: z.enum([
    'name',
    'cpf',
    'cnpj',
    'cpf_cnpj',
    'email',
    'phone',
    'cep',
    'date',
    'number',
    'boolean',
    'single_select',
    'free_text',
  ]),
  required: z.boolean().default(true),
  promptHint: z.string().max(300).nullable().optional(),
});

const DirectiveCandidateSchema = z.object({
  summary: z.string().min(1).max(300),
  openingInstruction: z.string().max(600).nullable().optional(),
  matchedProcedureNames: z.array(z.string().max(200)).max(8).default([]),
  usesInheritedFields: z.boolean().default(false),
  explicitSlots: z.array(DirectiveCandidateSlotSchema).max(12).default([]),
  terminalActionKind: z
    .enum(['transfer_attendant', 'transfer_sector', 'close_chat', 'resolve_or_transfer'])
    .default('transfer_attendant'),
  targetTeamNameHint: z.string().max(160).nullable().optional(),
  tags: z.array(z.string().max(80)).max(10).default([]),
  mentionsInvoices: z.boolean().default(false),
});

const DIRECTIVE_CANDIDATE_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: [
    'summary',
    'openingInstruction',
    'matchedProcedureNames',
    'usesInheritedFields',
    'explicitSlots',
    'terminalActionKind',
    'targetTeamNameHint',
    'tags',
    'mentionsInvoices',
  ],
  properties: {
    summary: { type: 'string' },
    openingInstruction: { type: ['string', 'null'] },
    matchedProcedureNames: { type: 'array', items: { type: 'string' } },
    usesInheritedFields: { type: 'boolean' },
    explicitSlots: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['key', 'label', 'type', 'required', 'promptHint'],
        properties: {
          key: { type: 'string' },
          label: { type: 'string' },
          type: {
            type: 'string',
            enum: [
              'name',
              'cpf',
              'cnpj',
              'cpf_cnpj',
              'email',
              'phone',
              'cep',
              'date',
              'number',
              'boolean',
              'single_select',
              'free_text',
            ],
          },
          required: { type: 'boolean' },
          promptHint: { type: ['string', 'null'] },
        },
      },
    },
    terminalActionKind: {
      type: 'string',
      enum: ['transfer_attendant', 'transfer_sector', 'close_chat', 'resolve_or_transfer'],
    },
    targetTeamNameHint: { type: ['string', 'null'] },
    tags: { type: 'array', items: { type: 'string' } },
    mentionsInvoices: { type: 'boolean' },
  },
};

type DirectiveCandidate = z.infer<typeof DirectiveCandidateSchema>;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PROCEDURE_STOPWORDS = new Set([
  'para', 'como', 'com', 'sem', 'sobre', 'cliente', 'clientes', 'atendente',
  'atendimento', 'atender', 'atual', 'ideal', 'conhecer', 'descobrir', 'iniciar',
  'consultar', 'suporte', 'informacoes', 'informacao', 'dados', 'transfira',
  'transferir', 'depois', 'primeiro', 'antes', 'voce', 'seu', 'sua', 'nosso', 'nossa',
]);

function stemToken(token: string): string {
  return token
    .replace(/coes$/i, 'cao')
    .replace(/s$/i, '')
    .trim();
}

function matchProceduresForDirective(instruction: string, availableProcedureNames: string[]): string[] {
  if (!availableProcedureNames.length) return [];
  const normTokens = normalizeText(instruction)
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !PROCEDURE_STOPWORDS.has(t));
  const stemmedDirective = new Set(normTokens.map(stemToken));

  const scored: Array<{ name: string; score: number }> = [];
  for (const name of availableProcedureNames) {
    const procTokens = normalizeText(name)
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !PROCEDURE_STOPWORDS.has(t));
    if (procTokens.length === 0) continue;

    let score = 0;
    for (const pt of procTokens) {
      const stem = stemToken(pt);
      if (normTokens.includes(pt)) {
        score += 2;
      } else if (stemmedDirective.has(stem)) {
        score += 1;
      }
    }
    if (score > 0) {
      scored.push({ name, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.name);
}

function extractOpeningInstructionClause(instruction: string): string | null {
  const trimmed = instruction.trim();
  if (!trimmed) return null;
  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length > 1) {
    const openingParts: string[] = [];
    for (const sentence of sentences) {
      const normS = normalizeText(sentence);
      if (/\b(?:transfira|transferir|encaminhe|encaminhar|encerre|encerrar|pegue as|colete)\b/.test(normS)) {
        const beforeConnective = sentence
          .split(/\s*,\s*(?=(?:pegue|colete|peca|e\s+(?:depois\s+)?(?:transfira|encaminhe|encerre)))/i)[0]
          ?.trim();
        if (beforeConnective && beforeConnective.length >= 8 && !/\b(?:transfira|encaminhe|encerre)\b/i.test(beforeConnective)) {
          openingParts.push(beforeConnective);
        }
        break;
      }
      openingParts.push(sentence);
    }
    if (openingParts.length > 0) {
      return openingParts.join(' ').slice(0, 580);
    }
  }
  const beforeCollect = trimmed.split(/\s*[,;]\s*(?=(?:pegue|colete|peca|e\s+depois|e\s+transfira))/i)[0]?.trim();
  return (beforeCollect && beforeCollect.length >= 10 ? beforeCollect : trimmed).slice(0, 580);
}

export function compileTriageDirectiveCandidateDeterministic(
  instruction: string,
  availableProcedureNames: string[] = [],
): DirectiveCandidate {
  const norm = normalizeText(instruction);
  const explicitSlots: DirectiveCandidate['explicitSlots'] = [];

  const pushSlot = (slot: DirectiveCandidate['explicitSlots'][number]) => {
    if (!explicitSlots.some((s) => s.key === slot.key)) {
      explicitSlots.push(slot);
    }
  };

  if (/\b(?:nome|nome completo)\b/.test(norm)) {
    pushSlot({
      key: 'contact_name',
      label: 'Nome completo',
      type: 'name',
      required: true,
    });
  }
  if (/\bcpf\b/.test(norm) && /\bcnpj\b/.test(norm)) {
    pushSlot({
      key: 'cpf_cnpj',
      label: 'CPF ou CNPJ',
      type: 'cpf_cnpj',
      required: true,
    });
  } else if (/\bcpf\b/.test(norm)) {
    pushSlot({
      key: 'cpf',
      label: 'CPF',
      type: 'cpf',
      required: true,
    });
  } else if (/\bcnpj\b/.test(norm)) {
    pushSlot({
      key: 'cnpj',
      label: 'CNPJ',
      type: 'cnpj',
      required: true,
    });
  }
  if (/\b(?:e mail|email|correio eletronico)\b/.test(norm)) {
    pushSlot({
      key: 'contact_email',
      label: 'E-mail',
      type: 'email',
      required: true,
    });
  }
  if (/\b(?:telefone|celular|whatsapp|numero para contato)\b/.test(norm)) {
    pushSlot({
      key: 'contact_phone',
      label: 'Telefone',
      type: 'phone',
      required: true,
    });
  }
  if (/\bcep\b/.test(norm)) {
    pushSlot({
      key: 'cep',
      label: 'CEP',
      type: 'cep',
      required: true,
    });
  }
  if (/\b(?:endereco|rua|logradouro)\b/.test(norm)) {
    pushSlot({
      key: 'contact_address',
      label: 'Endereço',
      type: 'free_text',
      required: true,
    });
  }
  if (/\b(?:motivo|assunto|resumo|solicitacao|melhor horario)\b/.test(norm)) {
    pushSlot({
      key: 'subject_summary',
      label: /\bmelhor horario\b/.test(norm)
        ? 'Motivo e melhor horário'
        : 'Motivo do atendimento',
      type: 'free_text',
      required: true,
    });
  }

  const mentionsInvoices = /\b(?:fatura|segunda via|2a via|boleto|pix)\b/.test(norm);
  const wantsClose =
    /\b(?:encerre|encerrar|finalize|finalizar|feche|fechar)\b/.test(norm) &&
    !/\b(?:nao encerre|nao finalizar|transfira|transferir|encaminhe|encaminhar)\b/.test(norm);
  const wantsTransferSector = /\b(?:setor|equipe|departamento|rotear)\b/.test(norm) && !/\batendente\b/.test(norm);
  const wantsTransfer = /\b(?:transfira|transferir|encaminhe|encaminhar|atendente|humano|fila)\b/.test(norm);

  const terminalActionKind: DirectiveCandidate['terminalActionKind'] = wantsClose
    ? 'close_chat'
    : mentionsInvoices && wantsTransfer
      ? 'resolve_or_transfer'
      : wantsTransferSector
        ? 'transfer_sector'
        : 'transfer_attendant';

  const usesInheritedFields =
    explicitSlots.length === 0 &&
    /\b(?:colete|coletar|informacoes|dados|perguntas iniciais|triagem|descubra)\b/.test(norm);

  const isInvoiceOnly =
    mentionsInvoices &&
    !/\b(?:plano|planos|cobertura|canais|catalogo|servico|servicos|produto|produtos|primeiro|apresent\w*)\b/.test(
      norm,
    );
  const hasOpeningDirective =
    !isInvoiceOnly &&
    (/\b(?:primeiro|antes|inicialmente|comece|comecando)\b.*\b(?:apresent\w*|mostr\w*|expliq\w*|inform\w*|fale|tire duvidas|atend\w*|consult\w*|verifiq\w*|descubra|oferec\w*)\b/.test(
      norm,
    ) ||
      /\b(?:apresent\w*|mostr\w*|expliq\w*|oferec\w*)\s+(?:os|as|o|a|nossos?|nossas?)?\s*(?:planos?|precos?|valores?|servicos?|produtos?|canais?|cobertura|opcoes|catalogo)\b/.test(
        norm,
      ) ||
      /\batenda o cliente\b/.test(norm));

  const openingInstruction = hasOpeningDirective
    ? extractOpeningInstructionClause(instruction)
    : null;
  const matchedProcedureNames = hasOpeningDirective
    ? matchProceduresForDirective(instruction, availableProcedureNames)
    : [];

  const summary =
    instruction.trim().length > 140
      ? `${instruction.trim().slice(0, 137)}…`
      : instruction.trim();

  return {
    summary: summary || 'Triagem ativa do setor',
    openingInstruction,
    matchedProcedureNames,
    usesInheritedFields,
    explicitSlots,
    terminalActionKind,
    targetTeamNameHint: null,
    tags: [],
    mentionsInvoices,
  };
}

function resolveSlotPersistTarget(
  slot: { key: string; label: string; type: TriageSlotType },
  customFields: TriageAgentRuleContext['customFields'],
): { target: TriageSlotPersistTarget; missingCrmCustomFieldWarning?: string } {
  const normKey = normalizeText(`${slot.key} ${slot.label}`);
  if (slot.type === 'name' || /\b(?:nome|nome completo)\b/.test(normKey)) {
    return { target: { kind: 'contact_profile', profileField: 'contact.name' } };
  }
  if (slot.type === 'email' || /\b(?:email|e mail)\b/.test(normKey)) {
    return { target: { kind: 'contact_profile', profileField: 'contact.email' } };
  }
  if (slot.type === 'phone' || /\b(?:telefone|celular|whatsapp)\b/.test(normKey)) {
    return { target: { kind: 'contact_profile', profileField: 'contact.phone' } };
  }
  if (/\b(?:endereco|morada|rua)\b/.test(normKey)) {
    return { target: { kind: 'contact_profile', profileField: 'contact.address' } };
  }

  const exactMatch = customFields.find(
    (cf) => normalizeText(cf.label) === normalizeText(slot.label),
  );
  if (exactMatch) {
    return {
      target: {
        kind: 'custom_field',
        customFieldId: exactMatch.id,
        customFieldLabel: exactMatch.label,
      },
    };
  }

  if (slot.type === 'cpf' || slot.type === 'cnpj' || slot.type === 'cpf_cnpj') {
    const docField = customFields.find((cf) =>
      /\b(?:cpf|cnpj|documento)\b/.test(normalizeText(cf.label)),
    );
    if (docField) {
      return {
        target: {
          kind: 'custom_field',
          customFieldId: docField.id,
          customFieldLabel: docField.label,
        },
      };
    }
    return {
      target: { kind: 'note_only' },
      missingCrmCustomFieldWarning: `Nenhum campo personalizado de ${slot.label} foi encontrado no CRM; o valor validado será registrado no resumo interno da conversa.`,
    };
  }

  const partialMatch = customFields.find((cf) => {
    const cfNorm = normalizeText(cf.label);
    return cfNorm.length >= 3 && (normKey.includes(cfNorm) || cfNorm.includes(normalizeText(slot.label)));
  });
  if (partialMatch) {
    return {
      target: {
        kind: 'custom_field',
        customFieldId: partialMatch.id,
        customFieldLabel: partialMatch.label,
      },
    };
  }

  return { target: { kind: 'note_only' } };
}

export function hashCompiledTriagePolicy(policy: TriagePolicyIR): string {
  return createHash('sha256').update(JSON.stringify(policy)).digest('hex');
}

export async function compileTriagePolicyIR(input: {
  workspaceId: string;
  instruction: string;
  teamId: string;
  systemAgentId: string;
  allowInvoices: boolean;
  guardrailsOverride?: Partial<TriageGuardrails>;
  openingStageOverride?: TriageOpeningStage | null;
  slotOverrides?: TriageSlotSpec[];
  terminalOverride?: Partial<TriageTerminalAction>;
  skipLlmCompiler?: boolean;
}): Promise<{
  compiledPolicy: TriagePolicyIR;
  compiledPolicyHash: string;
  conflicts: TriageConflict[];
  ruleContext: TriageAgentRuleContext;
}> {
  const ruleContext = await loadTriageAgentRuleContext({
    workspaceId: input.workspaceId,
    teamId: input.teamId,
    systemAgentId: input.systemAgentId,
  });

  if (!ruleContext) {
    throw new Error('Selecione um setor com uma IA ativa para compilar o direcionamento.');
  }

  const deterministicCandidate = compileTriageDirectiveCandidateDeterministic(
    input.instruction,
    ruleContext.summary.procedureNames,
  );
  let candidate: DirectiveCandidate = deterministicCandidate;

  if (!input.skipLlmCompiler && input.instruction.trim().length > 0) {
    try {
      const llmCandidate = await requestDecisionJson('workflowClassifier', {
        workspaceId: input.workspaceId,
        schemaName: 'triage_directive_candidate',
        schema: DirectiveCandidateSchema,
        jsonSchema: DIRECTIVE_CANDIDATE_JSON_SCHEMA,
        maxTokens: 700,
        systemPrompt: [
          'Você compila um direcionamento de Modo Triagem (PT-BR) em um plano estruturado.',
          'Extraia os dados explícitos solicitados pelo administrador (ex.: nome, cpf, email, telefone, motivo/assunto).',
          'Se o direcionamento pedir uma etapa prévia/abertura antes de coletar ou transferir (ex.: "Primeiro apresente os planos de internet", "Atenda o cliente antes"), preencha openingInstruction e selecione em matchedProcedureNames apenas os nomes exatos dos procedimentos publicados relevantes.',
          'Se NÃO houver etapa de apresentação/atendimento prévia (ex.: "Peça o nome e CPF e encerre", "Colete os dados e transfira"), deixe openingInstruction = null e matchedProcedureNames = [].',
          'Se o direcionamento for genérico ("colete as informações", "faça a triagem") sem listar campos específicos, marque usesInheritedFields=true.',
          'Identifique a ação terminal garantida: close_chat (quando pede para encerrar após coletar), transfer_sector (quando roteia para um setor), resolve_or_transfer (quando resolve algo como 2ª via e transfere o resto), ou transfer_attendant.',
        ].join('\n'),
        userPrompt: [
          `Setor selecionado: ${ruleContext.teamName}`,
          `Equipes disponíveis: ${ruleContext.teams.map((t) => t.name).join(', ') || ruleContext.teamName}`,
          `Campos iniciais do agente no AI Studio: ${ruleContext.summary.initialFields.map((f) => `${f.name} (${f.type})`).join(', ') || 'nenhum'}`,
          `Procedimentos publicados do agente no AI Studio: ${ruleContext.summary.procedureNames.join(', ') || 'nenhum'}`,
          `Direcionamento:\n${input.instruction.trim()}`,
        ].join('\n\n'),
      });
      const validProcs = new Map(
        ruleContext.summary.procedureNames.map((p) => [normalizeText(p), p]),
      );
      const llmFilteredProcs = llmCandidate.matchedProcedureNames
        .map((p) => validProcs.get(normalizeText(p)) || null)
        .filter((p): p is string => Boolean(p));

      candidate = {
        ...llmCandidate,
        openingInstruction:
          llmCandidate.openingInstruction?.trim() ||
          deterministicCandidate.openingInstruction ||
          null,
        matchedProcedureNames:
          llmFilteredProcs.length > 0
            ? llmFilteredProcs
            : deterministicCandidate.matchedProcedureNames,
        explicitSlots:
          llmCandidate.explicitSlots.length > 0
            ? llmCandidate.explicitSlots
            : deterministicCandidate.explicitSlots,
        mentionsInvoices: llmCandidate.mentionsInvoices || deterministicCandidate.mentionsInvoices,
      };
    } catch {
      // Offline / unit-test / transient LLM failure cleanly falls back to deterministic compiler.
      candidate = deterministicCandidate;
    }
  }

  const guardrails: TriageGuardrails = {
    ...defaultTriageGuardrails,
    ...input.guardrailsOverride,
    allowInvoices: input.allowInvoices,
  };

  const conflicts: TriageConflict[] = [];
  const rawSlots: TriageSlotSpec[] = [];

  if (input.slotOverrides !== undefined) {
    for (const slot of input.slotOverrides) {
      rawSlots.push({
        ...slot,
        maxAttempts: slot.maxAttempts ?? guardrails.maxSlotRetries,
      });
    }
  } else {
    for (const slot of candidate.explicitSlots) {
      const resolved = resolveSlotPersistTarget(slot, ruleContext.customFields);
      if (resolved.missingCrmCustomFieldWarning) {
        conflicts.push({
          id: `missing-crm-field-${slot.key}`,
          severity: 'info',
          code: 'missing_crm_custom_field',
          title: `Campo "${slot.label}" será salvo apenas no resumo`,
          description: resolved.missingCrmCustomFieldWarning,
          fieldKey: slot.key,
        });
      }
      rawSlots.push({
        key: slot.key,
        label: slot.label,
        type: slot.type,
        required: slot.required,
        reuseFromCrm: guardrails.reuseFromCrmByDefault,
        persistTarget: resolved.target,
        maxAttempts: guardrails.maxSlotRetries,
        allowUnavailable: false,
        promptHint: slot.promptHint ?? undefined,
        source: 'directive',
      });
    }

    if (
      rawSlots.length === 0 &&
      (candidate.usesInheritedFields || candidate.terminalActionKind !== 'resolve_or_transfer')
    ) {
      const studioInitialFields = ruleContext.studioDocument?.understandStage?.initialFields || [];
      if (studioInitialFields.length > 0) {
        for (const field of studioInitialFields) {
          const mappedType = isTriageSlotTypeCompatible('free_text', field.type);
          const resolved = resolveSlotPersistTarget(
            { key: field.variableKey, label: field.name, type: mappedType },
            ruleContext.customFields,
          );
          rawSlots.push({
            key: field.variableKey,
            label: field.name,
            type: mappedType,
            required: field.required !== false,
            reuseFromCrm: guardrails.reuseFromCrmByDefault,
            persistTarget: resolved.target,
            maxAttempts: Math.min(5, Math.max(1, field.maxAttempts || guardrails.maxSlotRetries)),
            allowUnavailable: field.onUnavailable === 'help',
            options: field.options,
            promptHint: field.promptMessage,
            source: 'studio_initial_field',
          });
        }
      } else if (candidate.terminalActionKind === 'resolve_or_transfer') {
        rawSlots.push({
          key: 'subject_summary',
          label: 'Motivo do atendimento',
          type: 'free_text',
          required: true,
          reuseFromCrm: false,
          persistTarget: { kind: 'note_only' },
          maxAttempts: guardrails.maxSlotRetries,
          allowUnavailable: false,
          source: 'default_synthesized',
        });
        conflicts.push({
          id: 'default-synthesized-slots',
          severity: 'info',
          code: 'default_synthesized_slots',
          title: 'Campo inicial aplicado automaticamente',
          description:
            'A IA não tinha campos iniciais configurados no AI Studio, então aplicamos Motivo do atendimento para identificar a demanda antes de resolver ou transferir.',
        });
      } else {
        rawSlots.push(
          {
            key: 'contact_name',
            label: 'Nome completo',
            type: 'name',
            required: true,
            reuseFromCrm: guardrails.reuseFromCrmByDefault,
            persistTarget: { kind: 'contact_profile', profileField: 'contact.name' },
            maxAttempts: guardrails.maxSlotRetries,
            allowUnavailable: false,
            source: 'default_synthesized',
          },
          {
            key: 'subject_summary',
            label: 'Motivo do atendimento',
            type: 'free_text',
            required: true,
            reuseFromCrm: false,
            persistTarget: { kind: 'note_only' },
            maxAttempts: guardrails.maxSlotRetries,
            allowUnavailable: false,
            source: 'default_synthesized',
          },
        );
        conflicts.push({
          id: 'default-synthesized-slots',
          severity: 'info',
          code: 'default_synthesized_slots',
          title: 'Campos padrão aplicados automaticamente',
          description:
            'A IA não tinha campos iniciais configurados no AI Studio, então aplicamos Nome completo + Motivo do atendimento. Você pode editar esses campos ao lado antes de ativar.',
        });
      }
    }
  }

  // Enforce Tier-0 prohibited data check against every compiled slot
  const requiredSlots: TriageSlotSpec[] = [];
  for (const slot of rawSlots) {
    const fieldDef = CollectedFieldDefinitionSchema.parse({
      id: slot.key,
      variableKey: slot.key,
      name: slot.label,
      type: slot.type === 'free_text' || slot.type === 'name' ? 'text' : slot.type,
      promptMessage: slot.promptHint || slot.label,
    });
    const matchedProhibited = matchProhibitedStudioField(fieldDef, ruleContext.studioDocument!);
    if (matchedProhibited) {
      conflicts.push({
        id: `prohibited-slot-${slot.key}`,
        severity: 'blocking',
        code: 'prohibited_slot_conflict',
        title: `Dado proibido detectado: "${slot.label}"`,
        description: `As políticas de segurança e regras ativas da IA proíbem solicitar "${matchedProhibited}". Remova este pedido do direcionamento antes de ativar.`,
        fieldKey: slot.key,
      });
    }
    requiredSlots.push(slot);
  }

  // Also scan raw directive text directly against prohibited data terms so offline compilation catches e.g. "peça a senha"
  const normInstruction = normalizeText(input.instruction);
  const directProhibitedMatch =
    matchProhibitedStudioRequest(input.instruction, ruleContext.studioDocument!) ||
    (
      /\b(?:peca|pedir|solicite|solicitar|colete|coletar|pergunte|perguntar|exija|exigir|pegue|pegar)\b/.test(normInstruction)
        ? prohibitedStudioDataTerms(ruleContext.studioDocument!).find((term) =>
            ` ${normInstruction} `.includes(` ${term} `),
          ) || null
        : null
    );
  if (
    directProhibitedMatch &&
    !conflicts.some((c) => c.code === 'prohibited_slot_conflict')
  ) {
    conflicts.push({
      id: `prohibited-instruction-${directProhibitedMatch}`,
      severity: 'blocking',
      code: 'prohibited_slot_conflict',
      title: `Dado proibido detectado no direcionamento: "${directProhibitedMatch}"`,
      description: `As políticas de segurança e regras ativas da IA proíbem solicitar "${directProhibitedMatch}". Remova este pedido do direcionamento antes de ativar.`,
    });
  }

  const actionKind = input.terminalOverride?.kind ?? candidate.terminalActionKind;

  // Resolve target team
  let targetTeamId: string | null = input.terminalOverride?.targetTeamId ?? ruleContext.teamId;
  let targetTeamName: string | null = ruleContext.teamName;
  if (guardrails.transferToSameTeamOnly && actionKind !== 'close_chat') {
    targetTeamId = ruleContext.teamId;
    targetTeamName = ruleContext.teamName;
  } else if (!input.terminalOverride?.targetTeamId && candidate.targetTeamNameHint) {
    const hintNorm = normalizeText(candidate.targetTeamNameHint);
    const matchedTeam = ruleContext.teams.find((t) => normalizeText(t.name).includes(hintNorm));
    if (matchedTeam) {
      targetTeamId = matchedTeam.id;
      targetTeamName = matchedTeam.name;
    }
  } else if (targetTeamId) {
    targetTeamName = ruleContext.teams.find((t) => t.id === targetTeamId)?.name ?? ruleContext.teamName;
  }

  const targetMode: 'human' | 'team' =
    guardrails.transferToSameTeamOnly && actionKind !== 'close_chat'
      ? 'human'
      : input.terminalOverride?.targetMode ??
        (actionKind === 'transfer_sector' ? 'team' : 'human');

  const terminalAction: TriageTerminalAction = {
    kind: actionKind,
    targetTeamId,
    targetTeamName,
    targetMode,
    requireAllRequiredSlots: input.terminalOverride?.requireAllRequiredSlots ?? true,
    closeBasis:
      actionKind === 'close_chat'
        ? input.terminalOverride?.closeBasis ?? 'triage_directive_completed'
        : undefined,
    closingMessageMode: input.terminalOverride?.closingMessageMode ?? 'ai_farewell',
    createBriefingNote: input.terminalOverride?.createBriefingNote ?? true,
    tags: input.terminalOverride?.tags ?? candidate.tags ?? [],
  };

  // Additional static conflict / guardrail warnings
  const targetTeamInfo = ruleContext.teams.find((t) => t.id === targetTeamId);
  if (
    terminalAction.kind !== 'close_chat' &&
    targetTeamInfo &&
    targetTeamInfo.humanCount === 0
  ) {
    conflicts.push({
      id: 'no-human-attendants',
      severity: 'warning',
      code: 'no_human_attendants',
      title: `Setor "${targetTeamInfo.name}" sem atendentes humanos`,
      description:
        'Quando a triagem transferir para atendimento humano, as conversas aguardarão na fila do setor até que um atendente entre.',
    });
  }

  if (ruleContext.summary.operatingHoursEnabled && !guardrails.runOutsideOperatingHours) {
    conflicts.push({
      id: 'operating-hours-active',
      severity: 'info',
      code: 'outside_operating_hours_conflict',
      title: `Horário de atendimento ativo (${ruleContext.summary.operatingHoursSummary || 'configurado'})`,
      description:
        'Fora do expediente configurado no AI Studio, a triagem respeitará a regra ativa e encaminhará para a fila com aviso de horário (ative "Executar fora do expediente" em Avançado se quiser triar 24h).',
    });
  }

  if (
    terminalAction.kind === 'close_chat' &&
    ruleContext.summary.closeOnCustomerConfirmation
  ) {
    conflicts.push({
      id: 'close-policy-precedence',
      severity: 'info',
      code: 'close_policy_precedence',
      title: 'Encerramento determinístico pós-coleta',
      description:
        'O direcionamento encerrará o atendimento automaticamente assim que todos os campos obrigatórios forem validados e salvos, sem depender de nova confirmação do cliente.',
    });
  }

  if (!ruleContext.summary.isStudioPublished) {
    conflicts.push({
      id: 'unpublished-studio',
      severity: 'warning',
      code: 'legacy_or_unpublished_studio',
      title: 'IA sem versão publicada no AI Studio',
      description:
        'Esta IA ainda não possui versão publicada no AI Studio; serão aplicadas as regras base de autopilot_configs e os guardrails da triagem.',
    });
  }

  if (candidate.mentionsInvoices && !input.allowInvoices) {
    conflicts.push({
      id: 'invoices-disabled-warning',
      severity: 'warning',
      code: 'missing_sgp_when_invoice_requested',
      title: 'Direcionamento cita faturas, mas 2ª via está desativada',
      description:
        'Ative "Permitir segunda via pelo SGP" se quiser que a IA consulte faturas antes de transferir.',
    });
  }

  if (requiredSlots.length === 0) {
    conflicts.push({
      id: 'free-guided-mode',
      severity: 'info',
      code: 'free_guided_mode',
      title: 'Modo livre pelas instruções da IA',
      description:
        'Sem campos fixos obrigatórios: a IA seguirá as regras ativas, os procedimentos do AI Studio e o seu direcionamento, decidindo quando transferir ou encerrar.',
    });
  }

  const openingStage: TriageOpeningStage | null =
    input.openingStageOverride !== undefined
      ? input.openingStageOverride
      : candidate.openingInstruction?.trim()
        ? {
            instruction: candidate.openingInstruction.trim(),
            matchedProcedureNames: candidate.matchedProcedureNames ?? [],
            deferCollectionOnFirstTurn: true,
            requireBeforeTerminal: true,
          }
        : null;

  const compiledPolicy = triagePolicyIRSchema.parse({
    version: 1,
    summary: candidate.summary,
    directiveText: input.instruction.trim(),
    openingStage,
    requiredSlots,
    terminalAction,
    guardrails,
    inheritedRuleSummary: ruleContext.summary,
    conflicts,
    compiledAt: new Date().toISOString(),
  });

  return {
    compiledPolicy,
    compiledPolicyHash: hashCompiledTriagePolicy(compiledPolicy),
    conflicts,
    ruleContext,
  };
}
