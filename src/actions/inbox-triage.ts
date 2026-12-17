'use server';

import { getCurrentUser } from '@/actions/user';
import { db } from '@/lib/db';
import {
  defaultTriageSettings,
  triageActiveRulesSummarySchema,
  triagePolicyIRSchema,
  triageSettingsSchema,
  type SectorTriageRuleRecord,
  type TriageActiveRulesSummary,
  type TriageActiveSectorSummary,
  type TriageAttendant,
  type TriageGuardrails,
  type TriageOpeningStage,
  type TriagePolicyIR,
  type TriageSettings,
  type TriageSlotSpec,
  type TriageSlotStateMap,
  type TriageTerminalAction,
} from '@/lib/inbox-triage';
import { broadcastRealtimeEvent } from '@/lib/realtime/broadcast';
import { hasWorkspacePermission } from '@/lib/workspace-permissions';
import {
  buildFallbackStudioDocument,
  loadTriageAgentRuleContext,
} from '@/services/inbox-triage/active-rules';
import { triageAttendantsSql } from '@/services/inbox-triage/attendants';
import { compileTriagePolicyIR, hashCompiledTriagePolicy } from '@/services/inbox-triage/compiler';
import { evaluateTriageEscapeHatch, evaluateTriagePreTurnRules } from '@/services/inbox-triage/precedence';
import {
  countActiveTriageSessions,
  countActiveTriageSessionsByTeam,
} from '@/services/inbox-triage/sessions';
import { extractAndValidateTriageSlots, getMissingRequiredSlots } from '@/services/inbox-triage/slot-kernel';
import { evaluateTriageTerminalGate, verifyTriageOutboundReply } from '@/services/inbox-triage/terminal-gate';

async function requireInboxAccess(workspaceId: string) {
  const user = await getCurrentUser();
  if (
    !user ||
    user.activeWorkspaceId !== workspaceId ||
    !(await hasWorkspacePermission(user.id, workspaceId, 'inbox:access'))
  ) {
    throw new Error('Sem acesso ao inbox.');
  }
  return user;
}

async function requireAutomationManage(workspaceId: string) {
  const user = await getCurrentUser();
  if (
    !user ||
    user.activeWorkspaceId !== workspaceId ||
    !(await hasWorkspacePermission(user.id, workspaceId, 'automations:manage'))
  ) {
    return null;
  }
  return user;
}

export async function getInboxTriageSettings(
  workspaceId: string,
  requestedTeamId?: string | null,
) {
  const user = await requireInboxAccess(workspaceId);
  const canEdit = await hasWorkspacePermission(user.id, workspaceId, 'automations:manage');

  let settingsRows: Array<Record<string, unknown>> = [];
  try {
    const res = await db.query(
      `SELECT enabled, instruction, allow_invoices AS "allowInvoices", revision,
              team_id AS "teamId", system_agent_id AS "systemAgentId",
              compiled_policy AS "compiledPolicy",
              active_rules_snapshot AS "activeRulesSnapshot"
       FROM public.inbox_triage_settings
       WHERE workspace_id = $1
       ORDER BY enabled DESC, updated_at DESC`,
      [workspaceId],
    );
    settingsRows = res.rows;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message : String(error || '');
    if (code !== '42703' && !/does not exist/i.test(msg)) throw error;
    const fallback = await db.query(
      `SELECT enabled, instruction, allow_invoices AS "allowInvoices", revision,
              team_id AS "teamId", system_agent_id AS "systemAgentId"
       FROM public.inbox_triage_settings
       WHERE workspace_id = $1
       ORDER BY enabled DESC`,
      [workspaceId],
    );
    settingsRows = fallback.rows;
  }

  const [attendantsRes, totalActiveSessionCount, activeCountsByTeam] = await Promise.all([
    db.query<TriageAttendant>(
      `SELECT team_id AS "teamId", team_name AS "teamName", agent_id AS "agentId",
              agent_name AS "agentName", config_id AS "configId"
       FROM (${triageAttendantsSql}) a
       WHERE workspace_id = $1
       ORDER BY team_name, team_id, agent_name, agent_id`,
      [workspaceId],
    ),
    countActiveTriageSessions(workspaceId),
    countActiveTriageSessionsByTeam(workspaceId),
  ]);

  const sectorRules: SectorTriageRuleRecord[] = [];
  for (const row of settingsRows) {
    if (!row.teamId) continue;
    const rowTeamId = String(row.teamId);
    const parsedSettings = triageSettingsSchema.safeParse(row);
    if (!parsedSettings.success) continue;
    const compiledParsed = row.compiledPolicy
      ? triagePolicyIRSchema.safeParse(row.compiledPolicy)
      : null;
    const activeRulesParsed = row.activeRulesSnapshot
      ? triageActiveRulesSummarySchema.safeParse(row.activeRulesSnapshot)
      : null;
    sectorRules.push({
      teamId: rowTeamId,
      settings: parsedSettings.data,
      compiledPolicy: compiledParsed?.success ? compiledParsed.data : null,
      activeRulesSnapshot: activeRulesParsed?.success ? activeRulesParsed.data : null,
      activeSessionCount: activeCountsByTeam[rowTeamId] ?? 0,
      revision: row.revision ? String(row.revision) : null,
    });
  }

  const activeSectors: TriageActiveSectorSummary[] = sectorRules
    .filter((rule) => rule.settings.enabled)
    .map((rule) => {
      const att = attendantsRes.rows.find(
        (a) => a.teamId === rule.teamId && a.agentId === rule.settings.systemAgentId,
      );
      return {
        teamId: rule.teamId,
        teamName: att?.teamName ?? rule.activeRulesSnapshot?.teamName ?? 'Setor',
        agentId: rule.settings.systemAgentId,
        agentName: att?.agentName ?? rule.activeRulesSnapshot?.agentName ?? null,
        summary: rule.compiledPolicy?.summary ?? (rule.settings.instruction || null),
        activeSessionCount: rule.activeSessionCount,
      };
    });

  const primarySectorRule =
    (requestedTeamId ? sectorRules.find((r) => r.teamId === requestedTeamId) : undefined) ??
    sectorRules.find((r) => r.settings.enabled) ??
    sectorRules[0];

  const primaryFallbackRow = !primarySectorRule ? settingsRows[0] : undefined;
  const settings = primarySectorRule
    ? primarySectorRule.settings
    : triageSettingsSchema.parse(primaryFallbackRow ?? defaultTriageSettings);
  const compiledPolicy = primarySectorRule
    ? primarySectorRule.compiledPolicy
    : primaryFallbackRow?.compiledPolicy
      ? (() => {
          const parsed = triagePolicyIRSchema.safeParse(primaryFallbackRow.compiledPolicy);
          return parsed.success ? parsed.data : null;
        })()
      : null;
  let liveActiveRules: TriageActiveRulesSummary | null = primarySectorRule
    ? primarySectorRule.activeRulesSnapshot
    : primaryFallbackRow?.activeRulesSnapshot
      ? (() => {
          const parsed = triageActiveRulesSummarySchema.safeParse(
            primaryFallbackRow.activeRulesSnapshot,
          );
          return parsed.success ? parsed.data : null;
        })()
      : null;

  if (!liveActiveRules && settings.teamId && settings.systemAgentId) {
    const ctx = await loadTriageAgentRuleContext({
      workspaceId,
      teamId: settings.teamId,
      systemAgentId: settings.systemAgentId,
    }).catch(() => null);
    liveActiveRules = ctx?.summary ?? null;
  }

  const activeSessionCount = primarySectorRule
    ? primarySectorRule.activeSessionCount
    : totalActiveSessionCount;
  const revision = primarySectorRule
    ? primarySectorRule.revision
    : ((primaryFallbackRow?.revision ?? null) as string | null);

  return {
    settings,
    compiledPolicy,
    activeRulesSnapshot: liveActiveRules,
    activeSessionCount,
    totalActiveSessionCount,
    revision,
    canEdit,
    attendants: attendantsRes.rows,
    sectorRules,
    activeSectors,
  };
}

export async function getTriageAgentRulesAction(
  workspaceId: string,
  teamId: string,
  systemAgentId: string,
) {
  await requireInboxAccess(workspaceId);
  const context = await loadTriageAgentRuleContext({
    workspaceId,
    teamId,
    systemAgentId,
  });
  if (!context) {
    return {
      success: false as const,
      error: 'Agente não encontrado ou inativo para o setor selecionado.',
    };
  }
  return {
    success: true as const,
    activeRulesSummary: context.summary,
    customFields: context.customFields,
    teams: context.teams,
  };
}

export async function compileTriageDirectiveAction(
  workspaceId: string,
  draft: {
    instruction: string;
    teamId: string;
    systemAgentId: string;
    allowInvoices: boolean;
    guardrailsOverride?: Partial<TriageGuardrails>;
    openingStageOverride?: TriageOpeningStage | null;
    slotOverrides?: TriageSlotSpec[];
    terminalOverride?: Partial<TriageTerminalAction>;
  },
) {
  const user = await requireAutomationManage(workspaceId);
  if (!user) {
    return { success: false as const, error: 'Você precisa de permissão para gerenciar automações.' };
  }
  if (!draft.teamId || !draft.systemAgentId || !draft.instruction.trim()) {
    return {
      success: false as const,
      error: 'Selecione setor, IA e preencha o direcionamento antes de gerar o plano.',
    };
  }

  try {
    const result = await compileTriagePolicyIR({
      workspaceId,
      instruction: draft.instruction,
      teamId: draft.teamId,
      systemAgentId: draft.systemAgentId,
      allowInvoices: draft.allowInvoices,
      guardrailsOverride: draft.guardrailsOverride,
      openingStageOverride: draft.openingStageOverride,
      slotOverrides: draft.slotOverrides,
      terminalOverride: draft.terminalOverride,
    });
    return {
      success: true as const,
      compiledPolicy: result.compiledPolicy,
      compiledPolicyHash: result.compiledPolicyHash,
      conflicts: result.conflicts,
    };
  } catch (error) {
    return {
      success: false as const,
      error: error instanceof Error ? error.message : 'Não foi possível compilar o direcionamento.',
    };
  }
}

export async function simulateTriageDirectiveAction(
  workspaceId: string,
  input: {
    compiledPolicy: TriagePolicyIR;
    slotState: TriageSlotStateMap;
    lastAskedSlotKey: string | null;
    humanRequestCount: number;
    turnCount: number;
    customerMessage: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    skipLlm?: boolean;
  },
) {
  const user = await requireAutomationManage(workspaceId);
  if (!user) {
    return { success: false as const, error: 'Você precisa de permissão para gerenciar automações.' };
  }

  const parsedPolicy = triagePolicyIRSchema.safeParse(input.compiledPolicy);
  if (!parsedPolicy.success) {
    return { success: false as const, error: 'Plano de triagem inválido para simulação.' };
  }
  const policy = parsedPolicy.data;
  const ruleContext = await loadTriageAgentRuleContext({
    workspaceId,
    teamId: policy.inheritedRuleSummary.teamId,
    systemAgentId: input.compiledPolicy.inheritedRuleSummary.configId
      ? (
          await db.query(
            `SELECT id FROM public.system_agents
             WHERE workspace_id = $1 AND team_id = $2 AND autopilot_config_id = $3 AND is_active
             LIMIT 1`,
            [
              workspaceId,
              policy.inheritedRuleSummary.teamId,
              policy.inheritedRuleSummary.configId,
            ],
          )
        ).rows[0]?.id || ''
      : '',
  }).catch(() => null);

  const fallbackStudioDoc = buildFallbackStudioDocument({
    workspaceId,
    configId: policy.inheritedRuleSummary.configId,
    agentName: policy.inheritedRuleSummary.agentName,
    teamName: policy.inheritedRuleSummary.teamName,
    autopilotConfig: {},
  });
  const studioDoc = ruleContext?.studioDocument ?? {
    ...fallbackStudioDoc,
    publishedVersion: policy.inheritedRuleSummary.studioVersion,
    concludeStage: {
      ...fallbackStudioDoc.concludeStage,
      automation: {
        ...fallbackStudioDoc.concludeStage.automation,
        closeOnCustomerConfirmation: policy.inheritedRuleSummary.closeOnCustomerConfirmation,
      },
    },
    rules: {
      ...fallbackStudioDoc.rules,
      operatingHoursEnabled: policy.inheritedRuleSummary.operatingHoursEnabled,
      outOfHoursMessage:
        'Nosso atendimento funciona no horário comercial configurado. Sua conversa ficará na fila.',
      excludedTopics: policy.inheritedRuleSummary.excludedTopics,
      prohibitedDataLabels: policy.inheritedRuleSummary.prohibitedDataLabels,
    },
  };

  const preTurnVerdict = evaluateTriagePreTurnRules({
    policy,
    studioDocument: studioDoc,
    customerMessage: input.customerMessage,
  });

  const extraction = await extractAndValidateTriageSlots({
    workspaceId,
    policy,
    slotState: input.slotState || {},
    lastAskedSlotKey: input.lastAskedSlotKey,
    customerMessage: input.customerMessage,
    skipLlmExtractor: true,
  });

  const nextTurnCount = (input.turnCount || 0) + 1;
  const missingBeforeEscape = getMissingRequiredSlots(policy, extraction.nextSlotState);
  const escapeVerdict = evaluateTriageEscapeHatch({
    policy,
    humanRequestCount: input.humanRequestCount || 0,
    turnCount: nextTurnCount,
    slotState: extraction.nextSlotState,
    customerMessage: input.customerMessage,
    missingRequiredSlots: missingBeforeEscape,
    refusedSlotKeys: extraction.refusedSlotKeys,
  });

  const gate = evaluateTriageTerminalGate({
    sessionId: 'sandbox-preview',
    policy,
    slotState: extraction.nextSlotState,
    escapeVerdict,
    preTurnVerdict,
    customerMessage: input.customerMessage,
    turnCount: nextTurnCount,
  });

  let rawReply = '';

  if (gate.turnIntent === 'QUEUE_OUT_OF_HOURS') {
    rawReply = gate.transferPlan?.reasonText || 'Fora do horário de atendimento.';
  } else if (gate.turnIntent === 'ESCAPE_TRANSFER') {
    rawReply = `Entendido! Já estou encaminhando seu atendimento para um atendente humano da equipe ${policy.terminalAction.targetTeamName || policy.inheritedRuleSummary.teamName} com o que já conversamos.`;
  } else {
    if (!rawReply) {
      if (gate.turnIntent === 'TERMINAL_CLOSE') {
        const collectedSummary = policy.requiredSlots
          .map((s) => {
            const entry = extraction.nextSlotState[s.key];
            return entry?.status === 'valid' ? `${s.label}: ${entry.value}` : null;
          })
          .filter(Boolean)
          .join(', ');
        rawReply = `Perfeito! Dados confirmados (${collectedSummary}). Obrigado pelo contato, estamos encerrando seu atendimento por aqui!`;
      } else if (gate.turnIntent === 'TERMINAL_TRANSFER') {
        rawReply = `Obrigado pelas informações! Já validei os dados e estou transferindo seu atendimento para ${policy.terminalAction.targetTeamName || 'um atendente'} continuar por aqui.`;
      } else if (gate.turnIntent === 'GUIDE') {
        rawReply = policy.openingStage
          ? `Olá! Conforme as instruções da IA (${policy.openingStage.instruction}), vou te apresentar as opções e conduzir o seu atendimento antes de seguir.`
          : `Olá! Como não há formulário fixo configurado, seguirei as instruções reais e os procedimentos do agente (${policy.inheritedRuleSummary.agentName}) para te atender.`;
      } else if (gate.isOpeningStageTurn && policy.openingStage) {
        const procsText =
          policy.openingStage.matchedProcedureNames.length > 0
            ? ` (usando ${policy.openingStage.matchedProcedureNames.join(', ')})`
            : '';
        rawReply = `Olá! Claro — vou cumprir primeiro a etapa inicial (${policy.openingStage.instruction}${procsText}) e em seguida alinhamos os próximos dados necessários.`;
      } else {
        const feedback = extraction.invalidFeedback[0]?.error;
        const ack =
          escapeVerdict.decision === 'acknowledge_and_collect'
            ? 'Claro! Já vou te encaminhar para um atendente. Só para agilizar o atendimento, '
            : '';
        const missingNames = gate.missingRequiredSlots
          .slice(0, 2)
          .map((s) => s.label)
          .join(' e ');
        rawReply = feedback
          ? `${feedback} Por favor, informe ${missingNames}.`
          : `${ack}${ack ? 'poderia me informar' : 'Para continuarmos, por favor informe'} ${missingNames || 'como posso ajudar'}?`;
      }
    }
  }

  const executedTransfer =
    gate.turnIntent === 'TERMINAL_TRANSFER' ||
    gate.turnIntent === 'ESCAPE_TRANSFER';
  const executedClose = gate.turnIntent === 'TERMINAL_CLOSE';

  const verified = verifyTriageOutboundReply({
    reply: rawReply,
    customerMessage: input.customerMessage,
    policy,
    studioDocument: studioDoc,
    turnIntent: gate.turnIntent,
    missingRequiredSlots: gate.missingRequiredSlots,
    isOpeningStageTurn: gate.isOpeningStageTurn,
    executedTransfer,
    executedClose,
  });

  return {
    success: true as const,
    reply: verified.reply,
    nextSlotState: extraction.nextSlotState,
    lastAskedSlotKey: gate.nextTargetSlot?.key ?? null,
    humanRequestCount:
      escapeVerdict.decision !== 'none' &&
      'incrementHumanRequestCount' in escapeVerdict &&
      escapeVerdict.incrementHumanRequestCount
        ? (input.humanRequestCount || 0) + 1
        : input.humanRequestCount || 0,
    turnCount: nextTurnCount,
    turnIntent: gate.turnIntent,
    terminalActionTriggered:
      executedClose
        ? 'closed'
        : executedTransfer
          ? 'transferred'
          : gate.turnIntent === 'QUEUE_OUT_OF_HOURS'
            ? 'queued_out_of_hours'
            : null,
    traceBadges: [
      `Tier ${gate.winningTier}: ${gate.ruleId}`,
      ...extraction.newlyValidatedSlots.map((s) => `${s.slot.label} ✓`),
      ...extraction.invalidFeedback.map((f) => `${f.label} ✕`),
      ...verified.violations,
    ],
  };
}

export async function saveInboxTriageSettings(
  workspaceId: string,
  settings: TriageSettings,
  revision: string | null,
  compiledPolicyInput?: TriagePolicyIR | null,
) {
  const user = await requireAutomationManage(workspaceId);
  if (!user) {
    return { success: false as const, error: 'Você precisa de permissão para gerenciar automações.' };
  }

  const parsed = triageSettingsSchema.safeParse(settings);
  if (!parsed.success) {
    return { success: false as const, error: 'Confira o direcionamento da triagem.' };
  }
  const { enabled, instruction, allowInvoices, teamId, systemAgentId } = parsed.data;

  if (!teamId) {
    return {
      success: false as const,
      error: 'Selecione o setor de atendimento para configurar a triagem.',
    };
  }

  if (!enabled && revision) {
    const activeCount = await countActiveTriageSessions(workspaceId, teamId);
    if (activeCount > 0) {
      return {
        success: false as const,
        activeSessionCount: activeCount,
        error: `Não é possível pausar a triagem deste setor com ${activeCount} conversa(s) em andamento. Aguarde a conclusão ou assuma/transfira essas conversas primeiro.`,
      };
    }

    let pausedRows: Array<Record<string, unknown>> = [];
    try {
      const paused = await db.query(
        `UPDATE public.inbox_triage_settings
         SET enabled = false, revision = gen_random_uuid(), updated_at = now()
         WHERE workspace_id = $1 AND team_id = $3 AND revision = $2
         RETURNING revision`,
        [workspaceId, revision, teamId],
      );
      pausedRows = paused.rows;
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const msg = error instanceof Error ? error.message : String(error || '');
      if (code !== '42703' && !/does not exist/i.test(msg)) throw error;
      const paused = await db.query(
        `UPDATE public.inbox_triage_settings
         SET enabled = false, revision = gen_random_uuid()
         WHERE workspace_id = $1 AND team_id = $3 AND revision = $2
         RETURNING revision`,
        [workspaceId, revision, teamId],
      );
      pausedRows = paused.rows;
    }

    if (!pausedRows.length) {
      return {
        success: false as const,
        error: 'A regra mudou. Recarregue para pausar a triagem atual.',
      };
    }

    const nextRevision = String(pausedRows[0].revision);
    await broadcastRealtimeEvent(`workspace:${workspaceId}:chats`, 'UPDATE', {
      id: `${workspaceId}:${teamId}`,
      schema: 'public',
      table: 'inbox_triage_settings',
      operation: 'UPDATE',
      record: {
        workspace_id: workspaceId,
        team_id: teamId,
        enabled: false,
        revision: nextRevision,
      },
      old_record: null,
    }).catch(() => undefined);

    return { success: true as const, revision: nextRevision };
  }

  if (enabled && (!teamId || !systemAgentId)) {
    return { success: false as const, error: 'Selecione um setor com uma IA ativa.' };
  }

  let compiledPolicy: TriagePolicyIR | null = null;
  let compiledPolicyHash: string | null = null;
  let activeRulesSnapshot: TriageActiveRulesSummary | null = null;

  if (teamId && systemAgentId) {
    let serverCompiled;
    try {
      serverCompiled = await compileTriagePolicyIR({
        workspaceId,
        instruction,
        teamId,
        systemAgentId,
        allowInvoices,
        ...(compiledPolicyInput
          ? {
              guardrailsOverride: {
                ...compiledPolicyInput.guardrails,
                allowInvoices,
              },
              openingStageOverride: compiledPolicyInput.openingStage ?? null,
              slotOverrides: compiledPolicyInput.requiredSlots,
              terminalOverride: compiledPolicyInput.terminalAction,
            }
          : {}),
        skipLlmCompiler: Boolean(compiledPolicyInput),
      });
    } catch (error) {
      return {
        success: false as const,
        error:
          error instanceof Error
            ? error.message
            : 'Selecione um setor com uma IA ativa.',
      };
    }

    const blocking = serverCompiled.conflicts.find((c) => c.severity === 'blocking');
    if (blocking) {
      return {
        success: false as const,
        error: `${blocking.title}: ${blocking.description}`,
      };
    }

    compiledPolicy = serverCompiled.compiledPolicy;
    compiledPolicyHash = hashCompiledTriagePolicy(compiledPolicy);
    activeRulesSnapshot = compiledPolicy.inheritedRuleSummary;
  }

  let savedRows: Array<Record<string, unknown>> = [];
  if (!revision) {
    try {
      const { rows } = await db.query(
        `INSERT INTO public.inbox_triage_settings(
           workspace_id, enabled, instruction, allow_invoices, updated_by,
           team_id, system_agent_id, compiled_policy, compiled_policy_hash,
           compiled_at, active_rules_snapshot, updated_at
         )
         SELECT $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9,
                CASE WHEN $8::jsonb IS NOT NULL THEN now() ELSE NULL END,
                $10::jsonb, now()
         WHERE ($7::uuid IS NULL)
            OR EXISTS (
              SELECT 1 FROM (${triageAttendantsSql}) a
              WHERE workspace_id = $1 AND team_id = $6 AND agent_id = $7
            )
         ON CONFLICT (workspace_id, team_id) WHERE team_id IS NOT NULL DO NOTHING
         RETURNING revision`,
        [
          workspaceId,
          enabled,
          instruction,
          allowInvoices,
          user.id,
          teamId,
          systemAgentId,
          compiledPolicy ? JSON.stringify(compiledPolicy) : null,
          compiledPolicyHash,
          activeRulesSnapshot ? JSON.stringify(activeRulesSnapshot) : null,
        ],
      );
      savedRows = rows;
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const msg = error instanceof Error ? error.message : String(error || '');
      if (code !== '42703' && !/does not exist/i.test(msg)) throw error;
      const fallback = await db.query(
        `INSERT INTO public.inbox_triage_settings(workspace_id, enabled, instruction, allow_invoices, updated_by, team_id, system_agent_id)
         SELECT $1,$2,$3,$4,$5,$6,$7 WHERE
           $7::uuid IS NULL OR EXISTS (
             SELECT 1 FROM (${triageAttendantsSql}) a WHERE workspace_id=$1 AND team_id=$6 AND agent_id=$7)
         ON CONFLICT (workspace_id, team_id) WHERE team_id IS NOT NULL DO NOTHING
         RETURNING revision`,
        [workspaceId, enabled, instruction, allowInvoices, user.id, teamId, systemAgentId],
      );
      savedRows = fallback.rows;
    }
  } else {
    try {
      const { rows } = await db.query(
        `UPDATE public.inbox_triage_settings
         SET enabled = $2,
             instruction = $3,
             allow_invoices = $4,
             updated_by = $5,
             revision = gen_random_uuid(),
             system_agent_id = $8,
             compiled_policy = COALESCE($9::jsonb, compiled_policy),
             compiled_policy_hash = COALESCE($10, compiled_policy_hash),
             compiled_at = CASE WHEN $9::jsonb IS NOT NULL THEN now() ELSE compiled_at END,
             active_rules_snapshot = COALESCE($11::jsonb, active_rules_snapshot),
             updated_at = now()
         WHERE workspace_id = $1
           AND team_id = $7
           AND revision = $6
           AND (
             $8::uuid IS NULL
             OR EXISTS (
               SELECT 1 FROM (${triageAttendantsSql}) a
               WHERE workspace_id = $1 AND team_id = $7 AND agent_id = $8
             )
           )
         RETURNING revision`,
        [
          workspaceId,
          enabled,
          instruction,
          allowInvoices,
          user.id,
          revision,
          teamId,
          systemAgentId,
          compiledPolicy ? JSON.stringify(compiledPolicy) : null,
          compiledPolicyHash,
          activeRulesSnapshot ? JSON.stringify(activeRulesSnapshot) : null,
        ],
      );
      savedRows = rows;
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const msg = error instanceof Error ? error.message : String(error || '');
      if (code !== '42703' && !/does not exist/i.test(msg)) throw error;
      const fallback = await db.query(
        `UPDATE public.inbox_triage_settings
         SET enabled = $2,
             instruction = $3,
             allow_invoices = $4,
             updated_by = $5,
             revision = gen_random_uuid(),
             system_agent_id = $8
         WHERE workspace_id = $1
           AND team_id = $7
           AND revision = $6
           AND (
             $8::uuid IS NULL
             OR EXISTS (
               SELECT 1 FROM (${triageAttendantsSql}) a
               WHERE workspace_id = $1 AND team_id = $7 AND agent_id = $8
             )
           )
         RETURNING revision`,
        [workspaceId, enabled, instruction, allowInvoices, user.id, revision, teamId, systemAgentId],
      );
      savedRows = fallback.rows;
    }
  }

  if (!savedRows.length) {
    return {
      success: false as const,
      error: 'A regra ou a IA do setor mudou. Recarregue o painel para aplicar a configuração atual.',
    };
  }

  const nextRevision = String(savedRows[0].revision);
  await broadcastRealtimeEvent(`workspace:${workspaceId}:chats`, 'UPDATE', {
    id: `${workspaceId}:${teamId}`,
    schema: 'public',
    table: 'inbox_triage_settings',
    operation: 'UPDATE',
    record: {
      workspace_id: workspaceId,
      enabled,
      instruction,
      allow_invoices: allowInvoices,
      team_id: teamId,
      system_agent_id: systemAgentId,
      revision: nextRevision,
      compiled_policy: compiledPolicy,
    },
    old_record: null,
  }).catch(() => undefined);

  return {
    success: true as const,
    revision: nextRevision,
    compiledPolicy,
  };
}
