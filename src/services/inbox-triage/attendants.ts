// List, configuration writes and execution all use the same workspace-scoped binding.
export const triageAttendantsSql = `SELECT t.workspace_id, t.id AS team_id, t.name AS team_name,
    sa.id AS agent_id, sa.name AS agent_name, ac.id AS config_id
  FROM public.teams t
  JOIN public.system_agents sa ON sa.team_id=t.id AND sa.workspace_id=t.workspace_id
    AND sa.type='intelligent_attendant' AND sa.is_active
  JOIN public.autopilot_configs ac ON ac.id=sa.autopilot_config_id AND ac.workspace_id=t.workspace_id AND ac.is_active`;
