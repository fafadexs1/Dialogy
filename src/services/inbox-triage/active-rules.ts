import 'server-only';

import { db } from '@/lib/db';
import type { TriageActiveRulesSummary } from '@/lib/inbox-triage';
import { compileAgentPolicy } from '@/services/agent-core/policy-compiler';
import type { CompiledPolicy, PolicyRule } from '@/services/agent-core/types';
import { loadStudioRelease } from '@/services/agent-studio/repository';
import type { AgentReleaseManifest, AgentStudioDocument } from '@/services/agent-studio/types';
import { triageAttendantsSql } from './attendants';

export type WorkspaceCustomField = {
  id: string;
  label: string;
  type: string;
};

export type WorkspaceTeamInfo = {
  id: string;
  name: string;
  humanCount: number;
};

export type TriageAgentRuleContext = {
  workspaceId: string;
  teamId: string;
  systemAgentId: string;
  agentName: string;
  teamName: string;
  configId: string;
  autopilotConfig: Record<string, unknown>;
  studioRelease: AgentReleaseManifest | null;
  studioDocument: AgentStudioDocument | null;
  compiledAgentPolicy: CompiledPolicy;
  customFields: WorkspaceCustomField[];
  teams: WorkspaceTeamInfo[];
  hasSgpIntegration: boolean;
  summary: TriageActiveRulesSummary;
};

const DAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export function formatOperatingHoursSummary(
  rules?: Partial<AgentStudioDocument['rules']> | null,
): string | null {
  if (!rules?.operatingHoursEnabled) return null;
  const days = Array.isArray(rules.operatingDays) && rules.operatingDays.length > 0
    ? [...rules.operatingDays].sort((a, b) => a - b)
    : [1, 2, 3, 4, 5];
  const dayNames = days
    .filter((d) => d >= 0 && d <= 6)
    .map((d) => DAY_LABELS[d]);
  const dayLabel =
    dayNames.length === 5 && days.join(',') === '1,2,3,4,5'
      ? 'Seg–Sex'
      : dayNames.length === 7
        ? 'Todos os dias'
        : dayNames.join(', ');
  const start = rules.operatingHoursStart || '08:00';
  const end = rules.operatingHoursEnd || '18:00';
  return `${dayLabel} · ${start}–${end}`;
}

function isMissingTableOrColumn(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  const msg = error instanceof Error ? error.message : String(error || '');
  return code === '42P01' || code === '42703' || /does not exist/i.test(msg);
}

async function safeQueryRows<T = Record<string, unknown>>(
  sqlText: string,
  params: unknown[],
): Promise<T[]> {
  try {
    const res = await db.query(sqlText, params);
    return res.rows as T[];
  } catch (error) {
    if (isMissingTableOrColumn(error)) return [];
    throw error;
  }
}

export function buildFallbackStudioDocument(input: {
  workspaceId: string;
  configId: string;
  agentName: string;
  teamName: string;
  autopilotConfig: Record<string, unknown>;
}): AgentStudioDocument {
  return {
    id: input.configId,
    workspaceId: input.workspaceId,
    name: input.agentName,
    objective: String(input.autopilotConfig.knowledge_base || ''),
    serviceType: 'support',
    language: 'pt-BR',
    aiModel: typeof input.autopilotConfig.ai_model === 'string' ? input.autopilotConfig.ai_model : undefined,
    status: 'published',
    publishedVersion: null,
    understandStage: {
      welcomeMessage: 'Olá! Como posso te ajudar hoje?',
      askInitialData: true,
      initialFields: [],
      outOfScopeMessage: 'Desculpe, não consigo ajudar com este assunto no momento.',
    },
    resolveStage: {
      knowledgeCollectionIds: [],
      procedures: [],
      allowGeneralAiChat: true,
    },
    concludeStage: {
      confirmResolutionQuestion: 'Conseguiu resolver tudo o que precisava?',
      successClosingMessage: 'Agradecemos o seu contato! Tenha um ótimo dia.',
      handoffTeam: input.teamName || 'Suporte',
      handoffMessage: 'Vou transferir seu atendimento para um de nossos atendentes.',
      maxRetriesBeforeHandoff: 3,
      automation: {
        transferWhenCustomerAsksForPerson: true,
        closeOnCustomerConfirmation: false,
        promiseGuard: 'enforce',
        inactivity: {
          enabled: false,
          followupMinutes: 30,
          closeMinutes: 30,
          windowStartHour: 8,
          windowEndHour: 21,
          followupMessage: '',
          closeMessage: '',
        },
        returnToQueue: { enabled: false, afterMinutes: 60 },
        queue: {
          enabled: false,
          alertAfterMinutes: 10,
          escalateAfterMinutes: 20,
          escalationTeamId: null,
          notifyCustomer: true,
          alertWebhookUrl: null,
        },
      },
    },
    appearance: {
      colorTheme: 'emerald',
      showAvatar: true,
      botTitle: input.agentName,
    },
    rules: {
      operatingHoursEnabled: false,
      operatingHoursStart: '08:00',
      operatingHoursEnd: '18:00',
      outOfHoursMessage: 'Nosso atendimento funciona de segunda a sexta, das 08h às 18h.',
      toneOfVoice: 'cordial, objetivo e prestativo',
      excludedTopics: [],
      prohibitedDataLabels: [],
      businessRules: [],
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function loadTriageAgentRuleContext(input: {
  workspaceId: string;
  teamId: string;
  systemAgentId: string;
}): Promise<TriageAgentRuleContext | null> {
  const attendantRows = await safeQueryRows<{
    team_id: string;
    team_name: string;
    agent_id: string;
    agent_name: string;
    config_id: string;
  }>(
    `SELECT team_id, team_name, agent_id, agent_name, config_id
     FROM (${triageAttendantsSql}) a
     WHERE workspace_id = $1 AND team_id = $2 AND agent_id = $3
     LIMIT 1`,
    [input.workspaceId, input.teamId, input.systemAgentId],
  );

  const attendant = attendantRows[0];
  if (!attendant) return null;

  const [configRows, studioRelease, customFieldsRows, teamRows, integrationRows] = await Promise.all([
    safeQueryRows<Record<string, unknown>>(
      `SELECT * FROM public.autopilot_configs WHERE id = $1 AND workspace_id = $2 LIMIT 1`,
      [attendant.config_id, input.workspaceId],
    ),
    loadStudioRelease(input.workspaceId, attendant.config_id).catch(() => null),
    safeQueryRows<{ id: string; label: string; type: string }>(
      `SELECT id, label, type FROM public.custom_field_definitions WHERE workspace_id = $1 ORDER BY label`,
      [input.workspaceId],
    ),
    safeQueryRows<{ id: string; name: string; human_count: string | number }>(
      `SELECT t.id, t.name, COUNT(tm.user_id)::int AS human_count
       FROM public.teams t
       LEFT JOIN public.team_members tm ON tm.team_id = t.id
       WHERE t.workspace_id = $1
       GROUP BY t.id, t.name
       ORDER BY t.name`,
      [input.workspaceId],
    ),
    safeQueryRows<{ provider: string }>(
      `SELECT provider FROM public.workspace_integrations
       WHERE workspace_id = $1 AND is_active = true AND lower(provider) LIKE '%sgp%'
       LIMIT 1`,
      [input.workspaceId],
    ),
  ]);

  // Fallback team list when team_members does not exist in stripped PGlite fixtures.
  const teams: WorkspaceTeamInfo[] = teamRows.length > 0
    ? teamRows.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        humanCount: Number(row.human_count || 0),
      }))
    : (
        await safeQueryRows<{ id: string; name: string }>(
          `SELECT id, name FROM public.teams WHERE workspace_id = $1 ORDER BY name`,
          [input.workspaceId],
        )
      ).map((row) => ({
        id: String(row.id),
        name: String(row.name),
        humanCount: 1,
      }));

  const autopilotConfig = configRows[0] || {};
  const snap = studioRelease?.agentSnapshot ?? null;
  const studioDocument = snap ?? buildFallbackStudioDocument({
    workspaceId: input.workspaceId,
    configId: attendant.config_id,
    agentName: attendant.agent_name,
    teamName: attendant.team_name,
    autopilotConfig,
  });

  const instructionText = [
    snap?.objective,
    ...(studioRelease?.publishedProcedures || []).flatMap((proc) => [
      proc.objective,
      proc.whenToUse,
      ...proc.steps.flatMap((s) => [s.title, s.subtitle, s.messageText, s.validationRule]),
    ]),
    typeof autopilotConfig.knowledge_base === 'string' ? autopilotConfig.knowledge_base : '',
    typeof autopilotConfig.escalation_policy === 'string' ? autopilotConfig.escalation_policy : '',
    typeof autopilotConfig.closing_policy === 'string' ? autopilotConfig.closing_policy : '',
  ]
    .filter(Boolean)
    .join('\n');

  const compiledAgentPolicy = compileAgentPolicy({
    businessRules: (snap?.rules?.businessRules as PolicyRule[] | undefined) ?? undefined,
    instructions: instructionText,
    excludedTopics: snap?.rules?.excludedTopics,
    prohibitedDataLabels: snap?.rules?.prohibitedDataLabels,
  });

  const enabledToolNames = Array.isArray(autopilotConfig.enabled_tool_names)
    ? autopilotConfig.enabled_tool_names.map(String).filter(Boolean)
    : [];

  const selectedTeamInfo = teams.find((t) => t.id === attendant.team_id);
  const procedures = studioRelease?.publishedProcedures || snap?.resolveStage?.procedures || [];
  const initialFields = snap?.understandStage?.initialFields || [];
  const hasSgpTool = enabledToolNames.some((name) => name.startsWith('sgp_'));

  const summary: TriageActiveRulesSummary = {
    configId: attendant.config_id,
    agentName: attendant.agent_name,
    teamId: attendant.team_id,
    teamName: attendant.team_name,
    isStudioPublished: Boolean(studioRelease),
    studioVersion: studioRelease?.version ?? null,
    businessRulesCount: compiledAgentPolicy.rules.length,
    businessRules: compiledAgentPolicy.rules.map((r) => ({
      id: r.id,
      name: r.name,
      effect: r.effect,
      toolNames: r.toolNames,
    })),
    excludedTopics: compiledAgentPolicy.excludedTopics,
    prohibitedDataLabels: compiledAgentPolicy.prohibitedDataLabels,
    operatingHoursEnabled: Boolean(snap?.rules?.operatingHoursEnabled),
    operatingHoursSummary: formatOperatingHoursSummary(snap?.rules),
    initialFieldsCount: initialFields.length,
    initialFields: initialFields.map((f) => ({
      variableKey: f.variableKey,
      name: f.name,
      type: f.type,
      required: f.required !== false,
    })),
    proceduresCount: procedures.length,
    procedureNames: procedures.map((p) => p.name).filter(Boolean),
    handoffMode: snap?.concludeStage?.handoffMode ?? null,
    transferTeamIds: Array.isArray(snap?.concludeStage?.transferTeamIds)
      ? snap.concludeStage.transferTeamIds
      : [],
    teamHumanCount: selectedTeamInfo?.humanCount ?? 0,
    enabledToolNames,
    hasSgpIntegration: integrationRows.length > 0 || hasSgpTool,
    closeOnCustomerConfirmation: Boolean(snap?.concludeStage?.automation?.closeOnCustomerConfirmation),
  };

  return {
    workspaceId: input.workspaceId,
    teamId: attendant.team_id,
    systemAgentId: attendant.agent_id,
    agentName: attendant.agent_name,
    teamName: attendant.team_name,
    configId: attendant.config_id,
    autopilotConfig,
    studioRelease,
    studioDocument,
    compiledAgentPolicy,
    customFields: customFieldsRows.map((row) => ({
      id: String(row.id),
      label: String(row.label),
      type: String(row.type || 'text'),
    })),
    teams,
    hasSgpIntegration: summary.hasSgpIntegration,
    summary,
  };
}

export function buildAgentSystemInstructionsFromRuleContext(
  ruleContext: TriageAgentRuleContext,
  triageInstruction?: string | null,
): string {
  const snap = ruleContext.studioRelease?.agentSnapshot ?? ruleContext.studioDocument;
  const procedures =
    ruleContext.studioRelease?.publishedProcedures ||
    snap?.resolveStage?.procedures ||
    [];
  const procedureLines = procedures.map((proc) => {
    const stepSummary = (proc.steps || [])
      .map(
        (step, idx) =>
          `  ${idx + 1}. ${step.title}${step.subtitle || step.messageText ? `: ${step.subtitle || step.messageText}` : ''}`,
      )
      .join('\n');
    return [`Procedimento "${proc.name}"`, proc.objective, proc.whenToUse, stepSummary]
      .filter(Boolean)
      .join('\n');
  });

  const kb =
    typeof ruleContext.autopilotConfig.knowledge_base === 'string'
      ? ruleContext.autopilotConfig.knowledge_base
      : '';

  return [
    snap?.objective,
    ...procedureLines,
    kb,
    triageInstruction?.trim() ? `Critério adicional da triagem: ${triageInstruction.trim()}` : null,
  ]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join('\n\n');
}
