import { z } from 'zod';

export const TRIAGE_INSTRUCTION_LIMIT = 3000;
export const TRIAGE_EXAMPLE =
  'Descubra o que o cliente precisa. Se pedir a segunda via da fatura, envie a fatura em aberto. Para qualquer outro assunto, transfira para um atendente.';

export const triageSettingsSchema = z
  .object({
    enabled: z.boolean(),
    instruction: z.string().trim().max(TRIAGE_INSTRUCTION_LIMIT),
    allowInvoices: z.boolean(),
    teamId: z.string().uuid().nullable().default(null),
    systemAgentId: z.string().uuid().nullable().default(null),
  })
  .refine((value) => !value.enabled || value.instruction.length > 0, {
    message: 'Escreva um direcionamento para ativar a triagem.',
  });

export type TriageSettings = z.infer<typeof triageSettingsSchema>;

export const defaultTriageSettings: TriageSettings = {
  enabled: false,
  instruction: '',
  allowInvoices: true,
  teamId: null,
  systemAgentId: null,
};

export const triageSlotTypeSchema = z.enum([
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
]);

export type TriageSlotType = z.infer<typeof triageSlotTypeSchema>;

export const triageSlotPersistTargetSchema = z.object({
  kind: z.enum(['contact_profile', 'custom_field', 'note_only']),
  profileField: z
    .enum(['contact.name', 'contact.email', 'contact.phone', 'contact.address'])
    .optional(),
  customFieldId: z.string().uuid().optional(),
  customFieldLabel: z.string().max(200).optional(),
});

export type TriageSlotPersistTarget = z.infer<typeof triageSlotPersistTargetSchema>;

export const triageSlotSpecSchema = z.object({
  key: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(200),
  type: triageSlotTypeSchema,
  required: z.boolean().default(true),
  reuseFromCrm: z.boolean().default(true),
  persistTarget: triageSlotPersistTargetSchema,
  maxAttempts: z.number().int().min(1).max(5).default(2),
  allowUnavailable: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  promptHint: z.string().max(400).optional(),
  source: z
    .enum(['directive', 'studio_initial_field', 'default_synthesized'])
    .default('directive'),
});

export type TriageSlotSpec = z.infer<typeof triageSlotSpecSchema>;

export const triageTerminalActionKindSchema = z.enum([
  'transfer_attendant',
  'transfer_sector',
  'close_chat',
  'resolve_or_transfer',
]);

export type TriageTerminalActionKind = z.infer<typeof triageTerminalActionKindSchema>;

export const triageTerminalActionSchema = z.object({
  kind: triageTerminalActionKindSchema,
  targetTeamId: z.string().uuid().nullable().default(null),
  targetTeamName: z.string().max(200).nullable().optional(),
  targetMode: z.enum(['human', 'team']).default('human'),
  requireAllRequiredSlots: z.boolean().default(true),
  closeBasis: z
    .enum(['triage_directive_completed', 'customer_confirmed'])
    .optional(),
  closingMessageMode: z
    .enum(['ai_farewell', 'workspace_template_only'])
    .default('ai_farewell'),
  createBriefingNote: z.boolean().default(true),
  tags: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
});

export type TriageTerminalAction = z.infer<typeof triageTerminalActionSchema>;

export const triageGuardrailsSchema = z.object({
  collectBeforeTransfer: z.boolean().default(true),
  escapePolicy: z
    .enum(['after_refusal_or_insistence', 'immediate', 'strict_until_max_retries'])
    .default('after_refusal_or_insistence'),
  maxTurns: z.number().int().min(2).max(15).default(6),
  maxSlotRetries: z.number().int().min(1).max(5).default(2),
  runOutsideOperatingHours: z.boolean().default(false),
  allowInvoices: z.boolean().default(true),
  reuseFromCrmByDefault: z.boolean().default(true),
  transferToSameTeamOnly: z.boolean().default(true),
});

export type TriageGuardrails = z.infer<typeof triageGuardrailsSchema>;

export const defaultTriageGuardrails: TriageGuardrails = {
  collectBeforeTransfer: true,
  escapePolicy: 'after_refusal_or_insistence',
  maxTurns: 6,
  maxSlotRetries: 2,
  runOutsideOperatingHours: false,
  allowInvoices: true,
  reuseFromCrmByDefault: true,
  transferToSameTeamOnly: true,
};

export const triageConflictSchema = z.object({
  id: z.string().min(1).max(160),
  severity: z.enum(['blocking', 'warning', 'info']),
  code: z.string().min(1).max(120),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(800),
  fieldKey: z.string().max(120).optional(),
});

export type TriageConflict = z.infer<typeof triageConflictSchema>;

export const triageActiveRulesSummarySchema = z.object({
  configId: z.string().uuid(),
  agentName: z.string().max(200),
  teamId: z.string().uuid(),
  teamName: z.string().max(200),
  isStudioPublished: z.boolean(),
  studioVersion: z.number().int().nullable(),
  businessRulesCount: z.number().int().nonnegative(),
  businessRules: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      effect: z.enum(['deny', 'require_confirmation', 'allow']),
      toolNames: z.array(z.string()),
    }),
  ),
  excludedTopics: z.array(z.string()),
  prohibitedDataLabels: z.array(z.string()),
  operatingHoursEnabled: z.boolean(),
  operatingHoursSummary: z.string().nullable(),
  initialFieldsCount: z.number().int().nonnegative(),
  initialFields: z.array(
    z.object({
      variableKey: z.string(),
      name: z.string(),
      type: z.string(),
      required: z.boolean(),
    }),
  ),
  proceduresCount: z.number().int().nonnegative(),
  procedureNames: z.array(z.string()),
  handoffMode: z.string().nullable(),
  transferTeamIds: z.array(z.string()),
  teamHumanCount: z.number().int().nonnegative(),
  enabledToolNames: z.array(z.string()),
  hasSgpIntegration: z.boolean(),
  closeOnCustomerConfirmation: z.boolean().default(false),
});

export type TriageActiveRulesSummary = z.infer<typeof triageActiveRulesSummarySchema>;

export const triageOpeningStageSchema = z.object({
  instruction: z.string().trim().min(1).max(600),
  matchedProcedureNames: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  deferCollectionOnFirstTurn: z.boolean().default(true),
  requireBeforeTerminal: z.boolean().default(true),
});

export type TriageOpeningStage = z.infer<typeof triageOpeningStageSchema>;

export const triagePolicyIRSchema = z.object({
  version: z.literal(1).default(1),
  summary: z.string().min(1).max(400),
  directiveText: z.string().max(TRIAGE_INSTRUCTION_LIMIT),
  openingStage: triageOpeningStageSchema.nullable().optional(),
  requiredSlots: z.array(triageSlotSpecSchema).max(20),
  terminalAction: triageTerminalActionSchema,
  guardrails: triageGuardrailsSchema,
  inheritedRuleSummary: triageActiveRulesSummarySchema,
  conflicts: z.array(triageConflictSchema).max(30),
  compiledAt: z.string(),
});

export type TriagePolicyIR = z.infer<typeof triagePolicyIRSchema>;

export const triageSessionStatusSchema = z.enum([
  'collecting',
  'ready_for_terminal',
  'executing_terminal',
  'completed_transferred',
  'completed_closed',
  'escalated',
  'aborted_human',
  'aborted_paused',
]);

export type TriageSessionStatus = z.infer<typeof triageSessionStatusSchema>;

export const triageSlotRuntimeEntrySchema = z.object({
  status: z.enum(['missing', 'valid', 'invalid_retry', 'unavailable']),
  value: z.string().optional(),
  normalizedValue: z.string().optional(),
  attempts: z.number().int().nonnegative().default(0),
  lastError: z.string().optional(),
  source: z.enum(['crm_prefill', 'deterministic', 'llm_evidence']).optional(),
  sourceMessageId: z.string().optional(),
  receiptFingerprint: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type TriageSlotRuntimeEntry = z.infer<typeof triageSlotRuntimeEntrySchema>;
export type TriageSlotStateMap = Record<string, TriageSlotRuntimeEntry>;

export const chatTriageStateSchema = z.object({
  sessionId: z.string(),
  status: triageSessionStatusSchema,
  collectedCount: z.number().int().nonnegative(),
  requiredCount: z.number().int().nonnegative(),
  terminalAction: triageTerminalActionKindSchema,
  directiveSummary: z.string(),
  slots: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      status: z.enum(['missing', 'valid', 'invalid_retry', 'unavailable']),
      displayValue: z.string().optional(),
      source: z.string().optional(),
    }),
  ),
  updatedAt: z.string().optional(),
});

export type ChatTriageState = z.infer<typeof chatTriageStateSchema>;

export type TriageAttendant = {
  teamId: string;
  teamName: string;
  agentId: string;
  agentName: string;
  configId: string;
};

export type SectorTriageRuleRecord = {
  teamId: string;
  settings: TriageSettings;
  compiledPolicy: TriagePolicyIR | null;
  activeRulesSnapshot: TriageActiveRulesSummary | null;
  activeSessionCount: number;
  revision: string | null;
};

export type TriageActiveSectorSummary = {
  teamId: string;
  teamName: string;
  agentId: string | null;
  agentName: string | null;
  summary: string | null;
  activeSessionCount: number;
};

export type TriagePreset = {
  id: string;
  label: string;
  description: string;
  instruction: string;
  allowInvoices: boolean;
  defaultGuardrails?: Partial<TriageGuardrails>;
};

export const TRIAGE_PRESETS: TriagePreset[] = [
  {
    id: 'collect-and-transfer',
    label: 'Coletar dados e transferir',
    description: 'Coleta as informações essenciais (ou herdadas do AI Studio) e encaminha para um atendente.',
    instruction:
      'Eu quero que você colete as informações essenciais do cliente e transfira para um atendente.',
    allowInvoices: true,
  },
  {
    id: 'name-cpf-and-close',
    label: 'Pedir Nome + CPF e encerrar',
    description: 'Valida nome completo e CPF (11 dígitos), salva no contato, agradece e encerra automaticamente.',
    instruction:
      'Eu quero que você peça o nome completo e o CPF do cliente, valide os dados, agradeça e encerre o atendimento.',
    allowInvoices: false,
  },
  {
    id: 'sgp-invoice-and-transfer',
    label: '2ª via SGP + transferir restante',
    description: 'Resolve solicitações de segunda via pelo SGP e transfere demais assuntos.',
    instruction: TRIAGE_EXAMPLE,
    allowInvoices: true,
  },
  {
    id: 'after-hours-intake',
    label: 'Plantão / Fora do expediente',
    description: 'Atende fora do horário, coleta nome, motivo e melhor horário de retorno e coloca na fila.',
    instruction:
      'Informe que estamos fora do horário comercial, colete nome completo, motivo do contato e melhor horário para retorno, registre e transfira para a fila.',
    allowInvoices: false,
    defaultGuardrails: { runOutsideOperatingHours: true },
  },
  {
    id: 'qualify-and-route-sector',
    label: 'Qualificar e rotear por setor',
    description: 'Identifica assunto, coleta nome e resumo e encaminha para a equipe adequada.',
    instruction:
      'Identifique o assunto principal do cliente, colete o nome e o resumo da solicitação e encaminhe para o setor adequado.',
    allowInvoices: true,
    defaultGuardrails: { transferToSameTeamOnly: false },
  },
];

export function isTriageSlotTypeCompatible(
  expected: TriageSlotType,
  rawType?: string | null,
): TriageSlotType {
  if (!rawType) return expected;
  const parsed = triageSlotTypeSchema.safeParse(rawType);
  if (parsed.success) return parsed.data;
  if (rawType === 'text') return 'free_text';
  return expected;
}

export function isActiveTriageSessionStatus(
  status?: TriageSessionStatus | string | null,
): boolean {
  return (
    status === 'collecting' ||
    status === 'ready_for_terminal' ||
    status === 'executing_terminal'
  );
}

export type TriageChatOwnershipShape = {
  status?: string | null;
  agentId?: string | null;
  agent?: { id?: string | null } | null;
  assigned_system_agent_id?: string | null;
  assignedSystemAgent?: { id?: string | null } | null;
  triageState?: ChatTriageState | null;
};

export function isChatActivelyInTriage(
  chat: TriageChatOwnershipShape | null | undefined,
): boolean {
  if (!chat?.triageState) return false;
  if (!isActiveTriageSessionStatus(chat.triageState.status)) return false;
  if (chat.status !== 'atendimentos') return false;
  if (chat.agentId || chat.agent?.id) return false;
  return Boolean(chat.assigned_system_agent_id || chat.assignedSystemAgent?.id);
}

export function resolveEffectiveChatTriageState(
  chat: TriageChatOwnershipShape | null | undefined,
): ChatTriageState | null {
  if (!chat?.triageState) return null;
  if (isActiveTriageSessionStatus(chat.triageState.status) && !isChatActivelyInTriage(chat)) {
    return {
      ...chat.triageState,
      status: chat.status === 'encerrados' ? 'completed_closed' : 'completed_transferred',
    };
  }
  return chat.triageState;
}
