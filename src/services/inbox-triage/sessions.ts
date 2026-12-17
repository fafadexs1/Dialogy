import 'server-only';

import { db } from '@/lib/db';
import {
  chatTriageStateSchema,
  isActiveTriageSessionStatus,
  triagePolicyIRSchema,
  type ChatTriageState,
  type TriagePolicyIR,
  type TriageSessionStatus,
  type TriageSlotStateMap,
} from '@/lib/inbox-triage';

export type Queryable = Pick<typeof db, 'query'>;

export type TriageSessionRow = {
  id: string;
  workspaceId: string;
  chatId: string;
  protocolKey: string;
  settingsRevision: string;
  systemAgentId: string | null;
  autopilotConfigId: string | null;
  teamId: string | null;
  status: TriageSessionStatus;
  pinnedPolicy: TriagePolicyIR;
  slotState: TriageSlotStateMap;
  lastAskedSlotKey: string | null;
  humanRequestCount: number;
  turnCount: number;
  version: number;
  terminalOutcome: Record<string, unknown> | null;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
};

export const ACTIVE_TRIAGE_STATUSES: readonly TriageSessionStatus[] = [
  'collecting',
  'ready_for_terminal',
  'executing_terminal',
];

export const activeTriageSessionSql = (chatAlias: 'c' | 'chat') => `EXISTS (
  SELECT 1
  FROM public.inbox_triage_sessions ts
  WHERE ts.workspace_id = ${chatAlias}.workspace_id
    AND ts.chat_id = ${chatAlias}.id
    AND ts.protocol_key = COALESCE(${chatAlias}.protocol, ${chatAlias}.id::text)
    AND ts.status IN ('collecting', 'ready_for_terminal', 'executing_terminal')
)`;

function parseSessionRow(row: Record<string, unknown>): TriageSessionRow {
  const pinnedPolicy = triagePolicyIRSchema.parse(row.pinned_policy);
  const slotState =
    row.slot_state && typeof row.slot_state === 'object'
      ? (row.slot_state as TriageSlotStateMap)
      : {};
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    chatId: String(row.chat_id),
    protocolKey: String(row.protocol_key),
    settingsRevision: String(row.settings_revision),
    systemAgentId: row.system_agent_id ? String(row.system_agent_id) : null,
    autopilotConfigId: row.autopilot_config_id ? String(row.autopilot_config_id) : null,
    teamId: row.team_id ? String(row.team_id) : null,
    status: String(row.status) as TriageSessionStatus,
    pinnedPolicy,
    slotState,
    lastAskedSlotKey: row.last_asked_slot_key ? String(row.last_asked_slot_key) : null,
    humanRequestCount: Number(row.human_request_count || 0),
    turnCount: Number(row.turn_count || 0),
    version: Number(row.version || 1),
    terminalOutcome:
      row.terminal_outcome && typeof row.terminal_outcome === 'object'
        ? (row.terminal_outcome as Record<string, unknown>)
        : null,
    startedAt: row.started_at ? new Date(String(row.started_at)).toISOString() : new Date().toISOString(),
    completedAt: row.completed_at ? new Date(String(row.completed_at)).toISOString() : null,
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
  };
}

export async function loadActiveTriageSession(
  input: { workspaceId: string; chatId: string; protocolKey?: string | null },
  database: Queryable = db,
): Promise<TriageSessionRow | null> {
  const { rows } = await database.query(
    `SELECT ts.*
     FROM public.inbox_triage_sessions ts
     JOIN public.chats c ON c.id = ts.chat_id AND c.workspace_id = ts.workspace_id
     WHERE ts.workspace_id = $1
       AND ts.chat_id = $2
       AND ts.protocol_key = COALESCE($3::text, COALESCE(c.protocol, c.id::text))
       AND ts.status IN ('collecting', 'ready_for_terminal', 'executing_terminal')
     LIMIT 1`,
    [input.workspaceId, input.chatId, input.protocolKey ?? null],
  );
  if (!rows[0]) return null;
  return parseSessionRow(rows[0] as Record<string, unknown>);
}

export async function createOrLoadTriageSession(
  input: {
    workspaceId: string;
    chatId: string;
    protocolKey: string;
    settingsRevision: string;
    systemAgentId: string | null;
    autopilotConfigId: string | null;
    teamId: string | null;
    pinnedPolicy: TriagePolicyIR;
    initialSlotState?: TriageSlotStateMap;
  },
  database: Queryable = db,
): Promise<TriageSessionRow> {
  const existing = await loadActiveTriageSession(
    { workspaceId: input.workspaceId, chatId: input.chatId, protocolKey: input.protocolKey },
    database,
  );
  if (existing) return existing;

  const { rows } = await database.query(
    `INSERT INTO public.inbox_triage_sessions (
       workspace_id, chat_id, protocol_key, settings_revision,
       system_agent_id, autopilot_config_id, team_id,
       status, pinned_policy, slot_state
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'collecting', $8::jsonb, $9::jsonb)
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [
      input.workspaceId,
      input.chatId,
      input.protocolKey,
      input.settingsRevision,
      input.systemAgentId,
      input.autopilotConfigId,
      input.teamId,
      JSON.stringify(input.pinnedPolicy),
      JSON.stringify(input.initialSlotState || {}),
    ],
  );

  if (rows[0]) {
    return parseSessionRow(rows[0] as Record<string, unknown>);
  }

  const existingForSector = await database.query(
    `SELECT *
     FROM public.inbox_triage_sessions
     WHERE workspace_id = $1
       AND chat_id = $2
       AND protocol_key = $3
       AND (team_id IS NOT DISTINCT FROM $4)
     LIMIT 1`,
    [input.workspaceId, input.chatId, input.protocolKey, input.teamId],
  );
  if (existingForSector.rows[0]) {
    return parseSessionRow(existingForSector.rows[0] as Record<string, unknown>);
  }

  const fallbackExisting = await database.query(
    `SELECT *
     FROM public.inbox_triage_sessions
     WHERE workspace_id = $1
       AND chat_id = $2
       AND protocol_key = $3
     ORDER BY updated_at DESC
     LIMIT 1`,
    [input.workspaceId, input.chatId, input.protocolKey],
  );
  return parseSessionRow(fallbackExisting.rows[0] as Record<string, unknown>);
}

export async function updateTriageSessionState(
  input: {
    sessionId: string;
    workspaceId: string;
    expectedVersion: number;
    status?: TriageSessionStatus;
    slotState?: TriageSlotStateMap;
    lastAskedSlotKey?: string | null;
    humanRequestCount?: number;
    turnCount?: number;
    terminalOutcome?: Record<string, unknown> | null;
    completed?: boolean;
  },
  database: Queryable = db,
): Promise<TriageSessionRow> {
  const { rows } = await database.query(
    `UPDATE public.inbox_triage_sessions
     SET status = COALESCE($4, status),
         slot_state = COALESCE($5::jsonb, slot_state),
         last_asked_slot_key = CASE WHEN $6::boolean THEN $7 ELSE last_asked_slot_key END,
         human_request_count = COALESCE($8, human_request_count),
         turn_count = COALESCE($9, turn_count),
         terminal_outcome = COALESCE($10::jsonb, terminal_outcome),
         completed_at = CASE WHEN $11::boolean THEN COALESCE(completed_at, now()) ELSE completed_at END,
         version = version + 1,
         updated_at = now()
     WHERE id = $1 AND workspace_id = $2 AND version = $3
     RETURNING *`,
    [
      input.sessionId,
      input.workspaceId,
      input.expectedVersion,
      input.status ?? null,
      input.slotState ? JSON.stringify(input.slotState) : null,
      input.lastAskedSlotKey !== undefined,
      input.lastAskedSlotKey ?? null,
      input.humanRequestCount ?? null,
      input.turnCount ?? null,
      input.terminalOutcome ? JSON.stringify(input.terminalOutcome) : null,
      Boolean(input.completed),
    ],
  );
  if (!rows[0]) {
    throw new Error('Conflito de versão ao atualizar sessão de triagem.');
  }
  return parseSessionRow(rows[0] as Record<string, unknown>);
}

export async function completeTriageSession(
  input: {
    workspaceId: string;
    chatId: string;
    protocolKey?: string | null;
    status: Extract<TriageSessionStatus, 'completed_transferred' | 'completed_closed' | 'escalated'>;
    terminalOutcome?: Record<string, unknown> | null;
  },
  database: Queryable = db,
): Promise<void> {
  await database.query(
    `UPDATE public.inbox_triage_sessions ts
     SET status = $3,
         terminal_outcome = CASE
           WHEN $4::jsonb IS NOT NULL THEN COALESCE(ts.terminal_outcome, '{}'::jsonb) || $4::jsonb
           ELSE ts.terminal_outcome
         END,
         completed_at = COALESCE(ts.completed_at, now()),
         version = ts.version + 1,
         updated_at = now()
     FROM public.chats c
     WHERE ts.workspace_id = $1
       AND ts.chat_id = $2
       AND c.id = ts.chat_id
       AND c.workspace_id = ts.workspace_id
       AND ts.protocol_key = COALESCE($5::text, COALESCE(c.protocol, c.id::text))
       AND (ts.status IN ('collecting', 'ready_for_terminal', 'executing_terminal') OR ts.status = $3)`,
    [
      input.workspaceId,
      input.chatId,
      input.status,
      input.terminalOutcome ? JSON.stringify(input.terminalOutcome) : null,
      input.protocolKey ?? null,
    ],
  );
}

export async function abortActiveTriageSession(
  database: Queryable,
  input: {
    workspaceId: string;
    chatId: string;
    reasonStatus: 'aborted_human' | 'aborted_paused';
    outcomeReason?: string;
  },
): Promise<void> {
  try {
    await database.query(
      `UPDATE public.inbox_triage_sessions ts
       SET status = $3,
           terminal_outcome = COALESCE(ts.terminal_outcome, '{}'::jsonb) || $4::jsonb,
           completed_at = COALESCE(ts.completed_at, now()),
           version = ts.version + 1,
           updated_at = now()
       WHERE ts.workspace_id = $1
         AND ts.chat_id = $2
         AND ts.status IN ('collecting', 'ready_for_terminal', 'executing_terminal')`,
      [
        input.workspaceId,
        input.chatId,
        input.reasonStatus,
        JSON.stringify({
          reason: input.outcomeReason || input.reasonStatus,
          abortedAt: new Date().toISOString(),
        }),
      ],
    );
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message : String(error || '');
    if (code === '42P01' || /does not exist/i.test(msg)) return;
    throw error;
  }
}

export async function countActiveTriageSessions(
  workspaceId: string,
  teamIdOrDatabase?: string | null | Queryable,
  databaseArg: Queryable = db,
): Promise<number> {
  const teamId = typeof teamIdOrDatabase === 'string' ? teamIdOrDatabase : null;
  const database =
    teamIdOrDatabase && typeof teamIdOrDatabase === 'object' && 'query' in teamIdOrDatabase
      ? teamIdOrDatabase
      : databaseArg;
  try {
    const params: unknown[] = teamId ? [workspaceId, teamId] : [workspaceId];
    const teamFilter = teamId ? 'AND ts.team_id = $2' : '';
    const { rows } = await database.query(
      `SELECT COUNT(*)::int AS active_count
       FROM public.inbox_triage_sessions ts
       JOIN public.chats c ON c.id = ts.chat_id AND c.workspace_id = ts.workspace_id
       WHERE ts.workspace_id = $1
         ${teamFilter}
         AND ts.protocol_key = COALESCE(c.protocol, c.id::text)
         AND ts.status IN ('collecting', 'ready_for_terminal', 'executing_terminal')
         AND c.status = 'atendimentos'
         AND c.agent_id IS NULL
         AND c.assigned_system_agent_id IS NOT NULL
         AND (ts.system_agent_id IS NULL OR c.assigned_system_agent_id = ts.system_agent_id)`,
      params,
    );
    return Number(rows[0]?.active_count || 0);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message : String(error || '');
    if (code === '42P01' || /does not exist/i.test(msg)) return 0;
    throw error;
  }
}

export async function countActiveTriageSessionsByTeam(
  workspaceId: string,
  database: Queryable = db,
): Promise<Record<string, number>> {
  try {
    const { rows } = await database.query(
      `SELECT ts.team_id, COUNT(*)::int AS active_count
       FROM public.inbox_triage_sessions ts
       JOIN public.chats c ON c.id = ts.chat_id AND c.workspace_id = ts.workspace_id
       WHERE ts.workspace_id = $1
         AND ts.team_id IS NOT NULL
         AND ts.protocol_key = COALESCE(c.protocol, c.id::text)
         AND ts.status IN ('collecting', 'ready_for_terminal', 'executing_terminal')
         AND c.status = 'atendimentos'
         AND c.agent_id IS NULL
         AND c.assigned_system_agent_id IS NOT NULL
         AND (ts.system_agent_id IS NULL OR c.assigned_system_agent_id = ts.system_agent_id)
       GROUP BY ts.team_id`,
      [workspaceId],
    );
    const out: Record<string, number> = {};
    for (const row of rows as Array<{ team_id?: string | null; active_count?: number }>) {
      if (row.team_id) {
        out[String(row.team_id)] = Number(row.active_count || 0);
      }
    }
    return out;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message : String(error || '');
    if (code === '42P01' || /does not exist/i.test(msg)) return {};
    throw error;
  }
}

function maskDisplayValue(key: string, type: string, value?: string): string | undefined {
  if (!value) return undefined;
  if (type === 'cpf' || /cpf/i.test(key)) {
    const d = value.replace(/\D/g, '');
    if (d.length === 11) return `${d.slice(0, 3)}.***.***-${d.slice(9)}`;
  }
  return value.length > 60 ? `${value.slice(0, 57)}…` : value;
}

export function buildChatTriageState(session: Pick<
  TriageSessionRow,
  'id' | 'status' | 'pinnedPolicy' | 'slotState' | 'updatedAt'
>): ChatTriageState {
  const requiredSlots = session.pinnedPolicy.requiredSlots.filter((s) => s.required);
  const allSlots = session.pinnedPolicy.requiredSlots;
  let collectedCount = 0;
  for (const slot of requiredSlots) {
    const entry = session.slotState[slot.key];
    if (entry?.status === 'valid' || (slot.allowUnavailable && entry?.status === 'unavailable')) {
      collectedCount += 1;
    }
  }

  return chatTriageStateSchema.parse({
    sessionId: session.id,
    status: session.status,
    collectedCount,
    requiredCount: requiredSlots.length,
    terminalAction: session.pinnedPolicy.terminalAction.kind,
    directiveSummary: session.pinnedPolicy.summary,
    slots: allSlots.map((slot) => {
      const entry = session.slotState[slot.key];
      return {
        key: slot.key,
        label: slot.label,
        status: entry?.status ?? 'missing',
        displayValue: entry?.status === 'valid' ? maskDisplayValue(slot.key, slot.type, entry.normalizedValue || entry.value) : undefined,
        source: entry?.source,
      };
    }),
    updatedAt: session.updatedAt,
  });
}

export async function loadChatTriageSummaries(
  workspaceId: string,
  chatIds: string[],
  database: Queryable = db,
): Promise<Map<string, ChatTriageState>> {
  const map = new Map<string, ChatTriageState>();
  if (chatIds.length === 0) return map;
  try {
    const { rows } = await database.query(
      `SELECT DISTINCT ON (ts.chat_id)
         ts.id, ts.chat_id, ts.status, ts.pinned_policy, ts.slot_state, ts.updated_at,
         ts.system_agent_id AS session_system_agent_id,
         c.status AS chat_status,
         c.agent_id AS chat_agent_id,
         c.assigned_system_agent_id AS chat_system_agent_id,
         c.triage_handoff_protocol,
         COALESCE(c.protocol, c.id::text) AS current_protocol_key
       FROM public.inbox_triage_sessions ts
       JOIN public.chats c ON c.id = ts.chat_id AND c.workspace_id = ts.workspace_id
       WHERE ts.workspace_id = $1
         AND ts.chat_id = ANY($2::uuid[])
         AND ts.protocol_key = COALESCE(c.protocol, c.id::text)
       ORDER BY ts.chat_id, ts.updated_at DESC`,
      [workspaceId, chatIds],
    );
    for (const row of rows as Array<Record<string, unknown>>) {
      try {
        const parsedPolicy = triagePolicyIRSchema.safeParse(row.pinned_policy);
        if (!parsedPolicy.success) continue;
        const rawStatus = String(row.status) as TriageSessionStatus;
        let effectiveStatus: TriageSessionStatus = rawStatus;
        if (isActiveTriageSessionStatus(rawStatus)) {
          const stillOwnedByTriage =
            String(row.chat_status || '') === 'atendimentos' &&
            !row.chat_agent_id &&
            Boolean(row.chat_system_agent_id) &&
            (!row.session_system_agent_id || String(row.chat_system_agent_id) === String(row.session_system_agent_id));
          if (!stillOwnedByTriage) {
            if (String(row.chat_status || '') === 'encerrados') {
              effectiveStatus = 'completed_closed';
            } else if (
              Boolean(row.triage_handoff_protocol) &&
              String(row.triage_handoff_protocol) === String(row.current_protocol_key)
            ) {
              effectiveStatus = 'completed_transferred';
            } else {
              effectiveStatus = 'aborted_human';
            }
          }
        }
        const state = buildChatTriageState({
          id: String(row.id),
          status: effectiveStatus,
          pinnedPolicy: parsedPolicy.data,
          slotState: (row.slot_state && typeof row.slot_state === 'object' ? row.slot_state : {}) as TriageSlotStateMap,
          updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
        });
        map.set(String(row.chat_id), state);
      } catch {
        // Ignore malformed historical rows without breaking chat listing.
      }
    }
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const msg = error instanceof Error ? error.message : String(error || '');
    if (code !== '42P01' && !/does not exist/i.test(msg)) {
      console.error('[TRIAGE_SESSIONS] Failed to load chat summaries:', error);
    }
  }
  return map;
}
