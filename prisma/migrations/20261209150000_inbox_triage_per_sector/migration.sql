-- Allow independent per-sector triage rules per workspace & per-sector sessions per chat protocol

ALTER TABLE public.inbox_triage_settings
  ADD COLUMN IF NOT EXISTS id uuid DEFAULT gen_random_uuid();

UPDATE public.inbox_triage_settings
SET id = gen_random_uuid()
WHERE id IS NULL;

ALTER TABLE public.inbox_triage_settings
  ALTER COLUMN id SET NOT NULL;

DO $$
DECLARE
  pk_name text;
  pk_cols text[];
BEGIN
  SELECT c.conname,
         ARRAY(
           SELECT att.attname::text
           FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
           JOIN pg_attribute att ON att.attrelid = t.oid AND att.attnum = k.attnum
           ORDER BY k.ord
         )
  INTO pk_name, pk_cols
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'inbox_triage_settings'
    AND c.contype = 'p'
  LIMIT 1;

  IF pk_name IS NOT NULL AND pk_cols IS DISTINCT FROM ARRAY['id'] THEN
    EXECUTE format('ALTER TABLE public.inbox_triage_settings DROP CONSTRAINT %I', pk_name);
    pk_name := NULL;
  END IF;

  IF pk_name IS NULL THEN
    ALTER TABLE public.inbox_triage_settings ADD PRIMARY KEY (id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_triage_settings_workspace_team
  ON public.inbox_triage_settings (workspace_id, team_id)
  WHERE team_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_triage_settings_workspace_legacy
  ON public.inbox_triage_settings (workspace_id)
  WHERE team_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_inbox_triage_settings_active_team
  ON public.inbox_triage_settings (workspace_id, team_id)
  WHERE enabled = true AND team_id IS NOT NULL;

-- Scope session uniqueness by (chat_id, protocol_key, team_id) so multiple sectors can each triage once per protocol
DO $$
DECLARE
  uq_name text;
BEGIN
  SELECT c.conname INTO uq_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'inbox_triage_sessions'
    AND c.contype = 'u'
    AND ARRAY(
      SELECT att.attname::text
      FROM unnest(c.conkey) AS k
      JOIN pg_attribute att ON att.attrelid = t.oid AND att.attnum = k
      ORDER BY att.attname
    ) = ARRAY['chat_id', 'protocol_key']
  LIMIT 1;

  IF uq_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.inbox_triage_sessions DROP CONSTRAINT %I', uq_name);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_triage_sessions_chat_protocol_team
  ON public.inbox_triage_sessions (
    chat_id,
    protocol_key,
    COALESCE(team_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_triage_sessions_one_active_per_chat
  ON public.inbox_triage_sessions (chat_id)
  WHERE status IN ('collecting', 'ready_for_terminal', 'executing_terminal');
