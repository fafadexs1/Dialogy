import type { TriagePolicyIR, TriageSlotSpec, TriageSlotStateMap } from '@/lib/inbox-triage';
import { detectHumanRequest } from '@/services/agent-studio/human-request';
import {
  matchExcludedStudioTopic,
  matchProhibitedStudioRequest,
  studioOperatingHoursAllow,
} from '@/services/agent-studio/policy';
import type { AgentStudioDocument } from '@/services/agent-studio/types';

export type PreTurnRuleVerdict =
  | { action: 'proceed'; winningTier: 2; ruleId: 'preturn-ok' }
  | {
      action: 'queue_out_of_hours';
      winningTier: 2;
      ruleId: 'operating-hours-closed';
      reasonCode: 'fora_do_horario';
      customerMessage: string;
    }
  | {
      action: 'escalate_excluded_topic';
      winningTier: 2;
      ruleId: 'excluded-topic-matched';
      topic: string;
      reasonCode: 'fora_de_escopo';
    };

export type EscapeHatchVerdict =
  | { decision: 'none'; winningTier: 3; ruleId: 'no-escape' }
  | {
      decision: 'acknowledge_and_collect';
      winningTier: 1;
      ruleId: 'first-turn-polite-human-request' | 'first-turn-polite-human-request-close-directive';
      incrementHumanRequestCount: true;
      guidance: string;
    }
  | {
      decision: 'escape_now' | 'escape_ceiling';
      winningTier: 1;
      ruleId: string;
      reasonCode: 'reclamacao_grave' | 'cliente_pediu' | 'limite_de_turnos';
      reasonText: string;
      incrementHumanRequestCount: boolean;
    };

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const URGENT_OR_SEVERE_PATTERN =
  /\b(?:fraude|golpe|clonag\w*|procon|advogad[oa]|processo judicial|ameaca|reclamacao grave|cancelar urgente|muito irritad[oa]|absurdo|inadmissivel)\b/;

const EXPLICIT_REFUSAL_PATTERN =
  /\b(?:nao quero falar com (?:robo|bot|maquina|ia)|nao vou (?:informar|passar|mandar|enviar|dar)|me recuso a (?:informar|passar)|para de perguntar|chega de perguntas|me passa logo|nao quero responder)\b/;

export function evaluateTriagePreTurnRules(input: {
  policy: TriagePolicyIR;
  studioDocument: AgentStudioDocument;
  customerMessage: string;
  now?: number;
}): PreTurnRuleVerdict {
  if (
    input.studioDocument.rules.operatingHoursEnabled &&
    !input.policy.guardrails.runOutsideOperatingHours &&
    !studioOperatingHoursAllow(input.studioDocument, input.now ?? Date.now())
  ) {
    return {
      action: 'queue_out_of_hours',
      winningTier: 2,
      ruleId: 'operating-hours-closed',
      reasonCode: 'fora_do_horario',
      customerMessage:
        input.studioDocument.rules.outOfHoursMessage?.trim() ||
        'Nosso atendimento humano está fora do expediente no momento. Sua conversa foi registrada na fila e retornaremos assim que possível.',
    };
  }

  const excludedTopic = matchExcludedStudioTopic(input.customerMessage, input.studioDocument);
  if (excludedTopic) {
    return {
      action: 'escalate_excluded_topic',
      winningTier: 2,
      ruleId: 'excluded-topic-matched',
      topic: excludedTopic,
      reasonCode: 'fora_de_escopo',
    };
  }

  return { action: 'proceed', winningTier: 2, ruleId: 'preturn-ok' };
}

export function evaluateTriageEscapeHatch(input: {
  policy: TriagePolicyIR;
  humanRequestCount: number;
  turnCount: number;
  slotState: TriageSlotStateMap;
  customerMessage: string;
  missingRequiredSlots: TriageSlotSpec[];
  refusedSlotKeys?: string[];
  honorHumanRequestImmediately?: boolean;
}): EscapeHatchVerdict {
  const norm = normalize(input.customerMessage);

  // 1. Severe / legal / fraud risk beats everything on any turn (Tier 1)
  if (URGENT_OR_SEVERE_PATTERN.test(norm)) {
    return {
      decision: 'escape_now',
      winningTier: 1,
      ruleId: 'escape-urgent-severe',
      reasonCode: 'reclamacao_grave',
      reasonText: 'Cliente relatou urgência ou assunto sensível/crítico; atendimento encaminhado imediatamente.',
      incrementHumanRequestCount: detectHumanRequest(input.customerMessage),
    };
  }

  const isHumanRequest = detectHumanRequest(input.customerMessage);
  if (isHumanRequest && input.honorHumanRequestImmediately) {
    return {
      decision: 'escape_now',
      winningTier: 1,
      ruleId: 'escape-requested-human',
      reasonCode: 'cliente_pediu',
      reasonText: 'Cliente solicitou atendimento humano.',
      incrementHumanRequestCount: true,
    };
  }
  const explicitRefusal =
    EXPLICIT_REFUSAL_PATTERN.test(norm) || (input.refusedSlotKeys?.length ?? 0) > 0;
  const nextHumanCount = input.humanRequestCount + (isHumanRequest ? 1 : 0);

  // 2. Explicit refusal or insistence (>= 2 requests) escapes immediately
  if (explicitRefusal || nextHumanCount >= 2) {
    return {
      decision: 'escape_now',
      winningTier: 1,
      ruleId: explicitRefusal ? 'escape-explicit-refusal' : 'escape-human-insistence',
      reasonCode: 'cliente_pediu',
      reasonText: explicitRefusal
        ? 'Cliente recusou seguir com a coleta automática ou insistiu em atendimento humano.'
        : 'Cliente reiterou o pedido para falar com um atendente humano.',
      incrementHumanRequestCount: isHumanRequest,
    };
  }

  // 3. First polite request for a human when directive wants collect -> transfer
  if (isHumanRequest && input.missingRequiredSlots.length > 0) {
    if (input.policy.guardrails.escapePolicy === 'immediate') {
      return {
        decision: 'escape_now',
        winningTier: 1,
        ruleId: 'escape-immediate-policy',
        reasonCode: 'cliente_pediu',
        reasonText: 'Cliente solicitou atendimento humano imediato.',
        incrementHumanRequestCount: true,
      };
    }

    if (
      input.policy.terminalAction.kind !== 'close_chat' &&
      input.policy.guardrails.collectBeforeTransfer
    ) {
      return {
        decision: 'acknowledge_and_collect',
        winningTier: 1,
        ruleId: 'first-turn-polite-human-request',
        incrementHumanRequestCount: true,
        guidance:
          'Acolha o pedido com cordialidade, confirme que já vai encaminhar para um atendente e peça apenas os campos obrigatórios que faltam para agilizar o atendimento.',
      };
    }

    if (input.policy.terminalAction.kind === 'close_chat' && input.policy.guardrails.escapePolicy === 'after_refusal_or_insistence') {
      return {
        decision: 'acknowledge_and_collect',
        winningTier: 1,
        ruleId: 'first-turn-polite-human-request-close-directive',
        incrementHumanRequestCount: true,
        guidance:
          'Explique com cordialidade que só faltam os dados solicitados para concluir o registro rápido (e caso o cliente prefira não informar, ele será encaminhado).',
      };
    }
  }

  // 4. Retry ceiling or turn ceiling prevents infinite loops
  const maxedSlot = input.missingRequiredSlots.find((slot) => {
    const entry = input.slotState[slot.key];
    return (entry?.attempts || 0) >= Math.min(slot.maxAttempts, input.policy.guardrails.maxSlotRetries) && !slot.allowUnavailable;
  });
  if (maxedSlot) {
    return {
      decision: 'escape_ceiling',
      winningTier: 1,
      ruleId: 'escape-slot-retry-ceiling',
      reasonCode: 'limite_de_turnos',
      reasonText: `Limite de tentativas atingido para validar "${maxedSlot.label}". Encaminhado com o contexto coletado.`,
      incrementHumanRequestCount: false,
    };
  }

  if (input.turnCount >= input.policy.guardrails.maxTurns && input.missingRequiredSlots.length > 0) {
    return {
      decision: 'escape_ceiling',
      winningTier: 1,
      ruleId: 'escape-turn-ceiling',
      reasonCode: 'limite_de_turnos',
      reasonText: 'Limite de turnos da triagem atingido sem concluir toda a coleta. Encaminhado com o contexto atual.',
      incrementHumanRequestCount: false,
    };
  }

  return { decision: 'none', winningTier: 3, ruleId: 'no-escape' };
}

export function checkOutboundProhibitedData(
  reply: string,
  studioDocument: AgentStudioDocument,
): string | null {
  return matchProhibitedStudioRequest(reply, studioDocument);
}
