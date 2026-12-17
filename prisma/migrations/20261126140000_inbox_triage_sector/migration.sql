ALTER TABLE public.inbox_triage_settings
  ADD COLUMN team_id uuid REFERENCES public.teams(id) ON DELETE CASCADE,
  ADD COLUMN system_agent_id uuid REFERENCES public.system_agents(id) ON DELETE SET NULL,
  ADD CONSTRAINT inbox_triage_agent_requires_team CHECK (system_agent_id IS NULL OR team_id IS NOT NULL);
