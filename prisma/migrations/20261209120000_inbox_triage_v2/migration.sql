-- Upgrade inbox_triage_settings: fix cascade delete on team_id and persist compiled policy snapshot
DO $$
DECLARE
  fk_name text;
BEGIN
  SELECT c.conname INTO fk_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
  WHERE n.nspname = 'public'
    AND t.relname = 'inbox_triage_settings'
    AND c.contype = 'f'
    AND a.attname = 'team_id'
  LIMIT 1;

  IF fk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.inbox_triage_settings DROP CONSTRAINT %I', fk_name);
  END IF;
END $$;

ALTER TABLE public.inbox_triage_settings
  ADD CONSTRAINT inbox_triage_settings_team_id_fkey
    FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS compiled_policy jsonb,
  ADD COLUMN IF NOT EXISTS compiled_policy_hash text,
  ADD COLUMN IF NOT EXISTS compiled_at timestamptz,
  ADD COLUMN IF NOT EXISTS active_rules_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Protocol-scoped deterministic triage sessions with pinned policy snapshot & CAS versioning
CREATE TABLE IF NOT EXISTS public.inbox_triage_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  chat_id uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  protocol_key text NOT NULL,
  settings_revision uuid NOT NULL,
  system_agent_id uuid REFERENCES public.system_agents(id) ON DELETE SET NULL,
  autopilot_config_id uuid REFERENCES public.autopilot_configs(id) ON DELETE SET NULL,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'collecting' CHECK (
    status IN (
      'collecting',
      'ready_for_terminal',
      'executing_terminal',
      'completed_transferred',
      'completed_closed',
      'escalated',
      'aborted_human',
      'aborted_paused'
    )
  ),
  pinned_policy jsonb NOT NULL,
  slot_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_asked_slot_key text,
  human_request_count integer NOT NULL DEFAULT 0,
  turn_count integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  terminal_outcome jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chat_id, protocol_key)
);

CREATE INDEX IF NOT EXISTS idx_inbox_triage_sessions_active
  ON public.inbox_triage_sessions (workspace_id, chat_id)
  WHERE status IN ('collecting', 'ready_for_terminal', 'executing_terminal');

CREATE INDEX IF NOT EXISTS idx_inbox_triage_sessions_workspace_status
  ON public.inbox_triage_sessions (workspace_id, status, updated_at DESC);

ALTER TABLE public.inbox_triage_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inbox_triage_sessions FROM PUBLIC;
DO $$ DECLARE browser_role text; BEGIN
  FOREACH browser_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
      EXECUTE format('REVOKE ALL ON public.inbox_triage_sessions FROM %I', browser_role);
    END IF;
  END LOOP;
END $$;
