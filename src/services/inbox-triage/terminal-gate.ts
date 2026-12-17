import 'server-only';

import { createHash } from 'node:crypto';
import type { TriagePolicyIR, TriageSlotSpec, TriageSlotStateMap } from '@/lib/inbox-triage';
import { runPreSendSemanticCritic } from '@/services/agent-runtime/pre-send-critic';
import { matchProhibitedStudioRequest } from '@/services/agent-studio/policy';
import { guardStudioPromises } from '@/services/agent-studio/promise-guard';
import type { AgentStudioDocument } from '@/services/agent-studio/types';
import { questionReferencesCollectionField } from '@/services/autopilot/collection-completion';
import type { EscapeHatchVerdict, PreTurnRuleVerdict } from './precedence';
import { getMissingRequiredSlots } from './slot-kernel';

export type TriageTurnIntent =
  | 'COLLECT'
  | 'GUIDE'
  | 'TERMINAL_CLOSE'
  | 'TERMINAL_TRANSFER'
  | 'ESCAPE_TRANSFER'
  | 'QUEUE_OUT_OF_HOURS';

export type TriageCloseAuthorization = {
  basis: 'triage_directive_completed';
  sessionId: string;
  persistenceReceiptFingerprint: string;
};

export type TriageTransferPlan = {
  targetTeamId: string | null;
  targetTeamName: string | null;
  mode: 'human' | 'team';
  reasonCode: string;
  reasonText: string;
};

export type TriageTerminalGateDecision = {
  turnIntent: TriageTurnIntent;
  missingRequiredSlots: TriageSlotSpec[];
  nextTargetSlot: TriageSlotSpec | null;
  isOpeningStageTurn?: boolean;
  closeAuthorization?: TriageCloseAuthorization;
  transferPlan?: TriageTransferPlan;
  winningTier: 0 | 1 | 2 | 3;
  ruleId: string;
};

export function hasUnresolvedCustomerQuestion(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed || !/[?？]/.test(trimmed)) return false;
  const withoutTrailingAck = trimmed
    .replace(
      /(?:^|[\s.,;!]+)(?:tudo certo|tudo bem|certo|ok|recebeu|conseguiu|chegou|pode ser|fechado|combinado|obrigad[oa])\s*[?？!.]*$/i,
      '',
    )
    .trim();
  if (!withoutTrailingAck || !/[?？]/.test(withoutTrailingAck)) return false;
  return true;
}

export function evaluateTriageTerminalGate(input: {
  sessionId: string;
  policy: TriagePolicyIR;
  slotState: TriageSlotStateMap;
  escapeVerdict: EscapeHatchVerdict;
  preTurnVerdict: PreTurnRuleVerdict;
  customerMessage: string;
  turnCount?: number;
  hasUncertainOperations?: boolean;
}): TriageTerminalGateDecision {
  const missingRequiredSlots = getMissingRequiredSlots(input.policy, input.slotState);

  // Tier 2 pre-turn out of hours -> queue cleanly
  if (input.preTurnVerdict.action === 'queue_out_of_hours') {
    return {
      turnIntent: 'QUEUE_OUT_OF_HOURS',
      missingRequiredSlots,
      nextTargetSlot: null,
      transferPlan: {
        targetTeamId: input.policy.terminalAction.targetTeamId,
        targetTeamName: input.policy.terminalAction.targetTeamName ?? null,
        mode: 'human',
        reasonCode: input.preTurnVerdict.reasonCode,
        reasonText: input.preTurnVerdict.customerMessage,
      },
      winningTier: 2,
      ruleId: input.preTurnVerdict.ruleId,
    };
  }

  // Tier 2 excluded topic -> escalate to team
  if (input.preTurnVerdict.action === 'escalate_excluded_topic') {
    return {
      turnIntent: 'ESCAPE_TRANSFER',
      missingRequiredSlots,
      nextTargetSlot: null,
      transferPlan: {
        targetTeamId: input.policy.terminalAction.targetTeamId,
        targetTeamName: input.policy.terminalAction.targetTeamName ?? null,
        mode: 'human',
        reasonCode: input.preTurnVerdict.reasonCode,
        reasonText: `Assunto fora do escopo permitido pela regra ativa ("${input.preTurnVerdict.topic}").`,
      },
      winningTier: 2,
      ruleId: input.preTurnVerdict.ruleId,
    };
  }

  // Tier 1 escape hatch (urgent/severe, refusal/insistence, retry/turn ceiling)
  if (
    input.escapeVerdict.decision === 'escape_now' ||
    input.escapeVerdict.decision === 'escape_ceiling'
  ) {
    return {
      turnIntent: 'ESCAPE_TRANSFER',
      missingRequiredSlots,
      nextTargetSlot: null,
      transferPlan: {
        targetTeamId: input.policy.terminalAction.targetTeamId,
        targetTeamName: input.policy.terminalAction.targetTeamName ?? null,
        mode: 'human',
        reasonCode: input.escapeVerdict.reasonCode,
        reasonText: input.escapeVerdict.reasonText,
      },
      winningTier: 1,
      ruleId: input.escapeVerdict.ruleId,
    };
  }

  // Tier 3 compiled directive evaluation
  const hasRequiredSlots = input.policy.requiredSlots.some((s) => s.required);
  const currentTurn = input.turnCount ?? 1;
  const isOpeningTurn = Boolean(input.policy.openingStage && currentTurn <= 1);

  // Free / guided mode when user cleared all fixed slots: AI follows real instructions + procedures
  if (!hasRequiredSlots) {
    return {
      turnIntent: 'GUIDE',
      missingRequiredSlots: [],
      nextTargetSlot: null,
      isOpeningStageTurn: isOpeningTurn,
      ...(input.policy.terminalAction.kind === 'close_chat'
        ? {
            closeAuthorization: {
              basis: 'triage_directive_completed',
              sessionId: input.sessionId,
              persistenceReceiptFingerprint: createHash('sha256')
                .update(`${input.sessionId}:guided`)
                .digest('hex'),
            },
          }
        : {}),
      winningTier: 3,
      ruleId: isOpeningTurn ? 'triage-opening-stage' : 'triage-guided-agent-instructions',
    };
  }

  // Opening / presentation stage on Turn 1 when directive requires presenting/serving before collecting or transferring
  if (
    isOpeningTurn &&
    (input.policy.openingStage?.deferCollectionOnFirstTurn ||
      (missingRequiredSlots.length === 0 && input.policy.openingStage?.requireBeforeTerminal))
  ) {
    return {
      turnIntent: 'COLLECT',
      missingRequiredSlots,
      nextTargetSlot: missingRequiredSlots[0] || null,
      isOpeningStageTurn: true,
      winningTier: 3,
      ruleId: 'triage-opening-stage',
    };
  }

  if (missingRequiredSlots.length > 0) {
    return {
      turnIntent: 'COLLECT',
      missingRequiredSlots,
      nextTargetSlot: missingRequiredSlots[0] || null,
      winningTier: input.escapeVerdict.decision === 'acknowledge_and_collect' ? 1 : 3,
      ruleId:
        input.escapeVerdict.decision === 'acknowledge_and_collect'
          ? input.escapeVerdict.ruleId
          : 'triage-collect-required-slots',
    };
  }

  // All required slots collected & validated!
  if (input.policy.terminalAction.kind === 'close_chat') {
    const unresolvedQuestion = hasUnresolvedCustomerQuestion(input.customerMessage);
    const receipts = input.policy.requiredSlots
      .filter((s) => s.required)
      .map((s) => `${s.key}:${input.slotState[s.key]?.receiptFingerprint || input.slotState[s.key]?.status || 'missing'}`);
    const persistenceReceiptFingerprint = createHash('sha256')
      .update(`${input.sessionId}:${receipts.join('|')}`)
      .digest('hex');

    // Do not close prematurely if customer asked an unresolved side question or a write was uncertain
    if (unresolvedQuestion || input.hasUncertainOperations) {
      return {
        turnIntent: 'COLLECT',
        missingRequiredSlots: [],
        nextTargetSlot: null,
        winningTier: 0,
        ruleId: unresolvedQuestion ? 'hold-close-unresolved-question' : 'hold-close-uncertain-op',
      };
    }

    return {
      turnIntent: 'TERMINAL_CLOSE',
      missingRequiredSlots: [],
      nextTargetSlot: null,
      closeAuthorization: {
        basis: 'triage_directive_completed',
        sessionId: input.sessionId,
        persistenceReceiptFingerprint,
      },
      winningTier: 3,
      ruleId: 'triage-terminal-close-authorized',
    };
  }

  if (
    input.policy.terminalAction.kind === 'transfer_attendant' ||
    input.policy.terminalAction.kind === 'transfer_sector' ||
    input.policy.terminalAction.kind === 'resolve_or_transfer'
  ) {
    // If resolve_or_transfer has already handled an SGP/knowledge request cleanly without needing transfer,
    // runtime still uses COLLECT when user asked for 2nd copy invoice unless transfer is explicitly due.
    const invoicePattern = /\b(?:fatura|segunda via|2a via|boleto|pix|c[oó]digo de barras|vencimento)\b/i;
    const subjectText = String(input.slotState.subject_summary?.value || '');
    const trimmedMsg = input.customerMessage.trim();
    const isBareDataOrAck =
      /^(?:(?:meu\s+)?(?:cpf|cnpj|documento|e-mail|email|telefone|cep)[\s:=eé-]*)?[\d.\-/\s()]+$/i.test(trimmedMsg) ||
      /^(?:sim|ok|pode|obrigad[oa]|valeu|certo|perfeito|recebi|consegui)[!.\s?]*$/i.test(trimmedMsg);
    if (
      input.policy.terminalAction.kind === 'resolve_or_transfer' &&
      input.policy.guardrails.allowInvoices &&
      (invoicePattern.test(trimmedMsg) || (invoicePattern.test(subjectText) && isBareDataOrAck))
    ) {
      return {
        turnIntent: 'COLLECT',
        missingRequiredSlots: [],
        nextTargetSlot: null,
        winningTier: 3,
        ruleId: 'triage-resolve-invoice-first',
      };
    }

    return {
      turnIntent: 'TERMINAL_TRANSFER',
      missingRequiredSlots: [],
      nextTargetSlot: null,
      transferPlan: {
        targetTeamId: input.policy.terminalAction.targetTeamId,
        targetTeamName: input.policy.terminalAction.targetTeamName ?? null,
        mode: input.policy.terminalAction.targetMode,
        reasonCode: 'triagem_concluida',
        reasonText: `Triagem concluída conforme direcionamento: ${input.policy.summary}`,
      },
      winningTier: 3,
      ruleId: 'triage-terminal-transfer-authorized',
    };
  }

  return {
    turnIntent: 'COLLECT',
    missingRequiredSlots: [],
    nextTargetSlot: null,
    winningTier: 3,
    ruleId: 'triage-continue',
  };
}

export function verifyTriageOutboundReply(input: {
  reply: string;
  customerMessage: string;
  policy: TriagePolicyIR;
  studioDocument: AgentStudioDocument;
  turnIntent: TriageTurnIntent;
  missingRequiredSlots: TriageSlotSpec[];
  isOpeningStageTurn?: boolean;
  executedTransfer: boolean;
  executedClose: boolean;
  successfulWrites?: number;
  successfulOperations?: number;
  verifiedToolValues?: Record<string, unknown>;
}): { reply: string; violations: string[]; repaired: boolean } {
  let reply = input.reply.trim();
  const violations: string[] = [];
  let repaired = false;

  // 1. Prohibited data request check (Tier 0)
  const prohibitedMatch = matchProhibitedStudioRequest(reply, input.studioDocument);
  if (prohibitedMatch) {
    violations.push(`prohibited_data_request:${prohibitedMatch}`);
    repaired = true;
    if (input.missingRequiredSlots.length > 0) {
      const next = input.missingRequiredSlots[0];
      reply = `Para seguirmos com o seu atendimento, por favor informe seu ${next.label.toLowerCase()}.`;
    } else {
      reply = 'Perfeito, obrigado pelas informações! Vou dar andamento ao seu atendimento.';
    }
  }

  // 2. Promise guard in ENFORCE mode (prevents fake "já transferi" / "já encerrei")
  const promiseResult = guardStudioPromises({
    response: reply,
    facts: {
      transferred: input.executedTransfer,
      closing: input.executedClose,
      successfulWrites: input.successfulWrites ?? 0,
      successfulOperations: input.successfulOperations ?? 0,
    },
  });
  if (promiseResult.changed) {
    violations.push(...promiseResult.violations.map((v) => `promise_violation:${v.kind}`));
    reply = promiseResult.response;
    repaired = true;
  }

  // 3. Semantic payment critic (strips hallucinated PIX/boleto codes)
  const critic = runPreSendSemanticCritic({
    customerMessage: input.customerMessage,
    draftResponse: reply,
    verifiedToolValues: input.verifiedToolValues,
  });
  if (critic.strippedHallucinatedPaymentCode) {
    violations.push('stripped_hallucinated_payment_code');
    reply = critic.response;
    repaired = true;
  }

  // 4. Triage adherence check during COLLECT (skipped on Turn 1 when presenting opening stage): ensure reply asks for at least one missing slot
  if (
    input.turnIntent === 'COLLECT' &&
    !input.isOpeningStageTurn &&
    input.missingRequiredSlots.length > 0
  ) {
    const asksMissingSlot = input.missingRequiredSlots.some((slot) =>
      questionReferencesCollectionField(reply, slot.label) ||
      questionReferencesCollectionField(reply, slot.key),
    );
    if (!asksMissingSlot) {
      const targetNames = input.missingRequiredSlots
        .slice(0, 2)
        .map((s) => s.label)
        .join(' e ');
      const suffix = `Para continuarmos, poderia me informar ${targetNames}?`;
      reply = reply ? `${reply}\n\n${suffix}` : suffix;
      violations.push('missing_slot_prompt_appended');
      repaired = true;
    }
  }

  return { reply: reply.trim(), violations, repaired };
}

const SENSITIVE_KEY = /senha|password|token|cvv|otp|secret|chave/i;

export function buildTriageSummaryNote(input: {
  policy: TriagePolicyIR;
  slotState: TriageSlotStateMap;
  extraReason?: string | null;
}): string {
  const lines: string[] = [
    `Resumo da Triagem — ${input.policy.summary}`,
  ];
  if (input.extraReason?.trim()) {
    lines.push(`Motivo/Status: ${input.extraReason.trim()}`);
  }
  const collectedLines: string[] = [];
  for (const slot of input.policy.requiredSlots) {
    if (SENSITIVE_KEY.test(`${slot.key} ${slot.label}`)) continue;
    const entry = input.slotState[slot.key];
    if (entry?.status === 'valid') {
      const displayVal = entry.normalizedValue || entry.value || '';
      collectedLines.push(`- ${slot.label}: ${displayVal} (${entry.source === 'crm_prefill' ? 'CRM' : 'coletado'})`);
    } else if (entry?.status === 'unavailable') {
      collectedLines.push(`- ${slot.label}: não informado pelo cliente`);
    } else if (slot.required) {
      collectedLines.push(`- ${slot.label}: pendente`);
    }
  }
  if (collectedLines.length > 0) {
    lines.push('Dados coletados:');
    lines.push(...collectedLines);
  }
  return lines.join('\n');
}
