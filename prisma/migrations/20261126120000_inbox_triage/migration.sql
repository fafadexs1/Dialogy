CREATE TABLE public.inbox_triage_settings (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  instruction text NOT NULL DEFAULT '' CHECK (char_length(instruction) <= 3000),
  allow_invoices boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  CHECK (NOT enabled OR length(trim(instruction)) > 0)
);
ALTER TABLE public.inbox_triage_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inbox_triage_settings FROM PUBLIC;
DO $$ DECLARE browser_role text; BEGIN
  FOREACH browser_role IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=browser_role) THEN
      EXECUTE format('REVOKE ALL ON public.inbox_triage_settings FROM %I', browser_role);
    END IF;
  END LOOP;
END $$;

-- A new protocol on a reopened chat starts a new triage session.
ALTER TABLE public.chats ADD COLUMN triage_handoff_protocol text;
