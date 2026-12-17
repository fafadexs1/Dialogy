'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bot,
  ChevronDown,
  Check,
  Pause,
  Play,
  RotateCw,
  Loader2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  compileTriageDirectiveAction,
  getInboxTriageSettings,
  getTriageAgentRulesAction,
  saveInboxTriageSettings,
} from '@/actions/inbox-triage';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogClose,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import {
  defaultTriageGuardrails,
  defaultTriageSettings,
  TRIAGE_INSTRUCTION_LIMIT,
  TRIAGE_PRESETS,
  type TriageActiveRulesSummary,
  type TriageGuardrails,
  type TriagePolicyIR,
  type TriageSettings,
} from '@/lib/inbox-triage';
import { cn } from '@/lib/utils';
import { CompiledPlanPanel } from './triage/compiled-plan-panel';
import { InheritedRulesCard } from './triage/inherited-rules-card';
import { TriageSandboxSimulator } from './triage/triage-sandbox-simulator';

export type TriageHeaderStatus = {
  enabled: boolean;
  teamName?: string | null;
  agentName?: string | null;
  summary?: string | null;
  activeSessionCount: number;
  activeSectorCount: number;
  activeSectorNames: string[];
};

export function InboxTriageDialog({
  workspaceId,
  onStatusChange,
  onFilterActiveTriage,
  openExternalTrigger,
}: {
  workspaceId: string;
  onStatusChange?: (status: TriageHeaderStatus) => void;
  onFilterActiveTriage?: () => void;
  openExternalTrigger?: number;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<Awaited<ReturnType<typeof getInboxTriageSettings>> | null>(null);
  const [draft, setDraft] = useState<TriageSettings>(defaultTriageSettings);
  const [selectedRevision, setSelectedRevision] = useState<string | null>(null);
  const [guardrails, setGuardrails] = useState<TriageGuardrails>(defaultTriageGuardrails);
  const [activeRules, setActiveRules] = useState<TriageActiveRulesSummary | null>(null);
  const [compiledPolicy, setCompiledPolicy] = useState<TriagePolicyIR | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingRules, setLoadingRules] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState('config');
  const [planOpen, setPlanOpen] = useState(false);

  const compileSeqRef = useRef(0);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  const preferredTeamIdRef = useRef<string | null>(null);

  const resetPanel = useCallback(() => {
    setTab('config');
    setPlanOpen(false);
    setReload(value => value + 1);
  }, []);

  // A response for an earlier sector or draft must never replace the visible plan.
  const cancelCompile = useCallback(() => {
    compileSeqRef.current++;
    setCompiling(false);
  }, []);

  function invalidatePlan() {
    cancelCompile();
    setCompiledPolicy(null);
    setError('');
  }

  const syncHeaderStatus = useCallback(
    (data: Awaited<ReturnType<typeof getInboxTriageSettings>>) => {
      const sectors = data.activeSectors ?? [];
      const firstSector = sectors[0];
      const att = data.attendants.find(
        (a) => a.teamId === data.settings.teamId && a.agentId === data.settings.systemAgentId,
      );
      onStatusChangeRef.current?.({
        enabled: sectors.length > 0 || data.settings.enabled,
        teamName: firstSector?.teamName ?? att?.teamName ?? data.activeRulesSnapshot?.teamName ?? null,
        agentName: firstSector?.agentName ?? att?.agentName ?? data.activeRulesSnapshot?.agentName ?? null,
        summary: firstSector?.summary ?? data.compiledPolicy?.summary ?? (data.settings.instruction || null),
        activeSessionCount: data.totalActiveSessionCount ?? data.activeSessionCount,
        activeSectorCount: sectors.length,
        activeSectorNames: sectors.map((s) => s.teamName),
      });
    },
    [],
  );

  const applySelectedTeamState = useCallback(
    (data: Awaited<ReturnType<typeof getInboxTriageSettings>>, teamId: string | null) => {
      cancelCompile();
      const sectorRule = teamId ? data.sectorRules?.find((r) => r.teamId === teamId) : undefined;
      if (sectorRule) {
        setDraft(sectorRule.settings);
        setSelectedRevision(sectorRule.revision);
        setActiveRules(sectorRule.activeRulesSnapshot);
        setCompiledPolicy(sectorRule.compiledPolicy);
        if (sectorRule.compiledPolicy?.guardrails) {
          setGuardrails(sectorRule.compiledPolicy.guardrails);
        } else {
          setGuardrails({
            ...defaultTriageGuardrails,
            allowInvoices: sectorRule.settings.allowInvoices,
          });
        }
        return;
      }

      if (!teamId) {
        setDraft(data.settings);
        setSelectedRevision(data.revision);
        setActiveRules(data.activeRulesSnapshot);
        setCompiledPolicy(data.compiledPolicy);
        setGuardrails(
          data.compiledPolicy?.guardrails ?? {
            ...defaultTriageGuardrails,
            allowInvoices: data.settings.allowInvoices,
          },
        );
        return;
      }

      const agentsForTeam = data.attendants.filter((agent) => agent.teamId === teamId);
      setDraft({
        ...defaultTriageSettings,
        teamId,
        systemAgentId: agentsForTeam.length === 1 ? agentsForTeam[0].agentId : null,
      });
      setSelectedRevision(null);
      setActiveRules(null);
      setCompiledPolicy(null);
      setGuardrails(defaultTriageGuardrails);
    },
    [cancelCompile],
  );

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError('');
    getInboxTriageSettings(workspaceId, preferredTeamIdRef.current)
      .then((result) => {
        if (!current) return;
        setSnapshot(result);
        const initialTeamId = preferredTeamIdRef.current ?? result.settings.teamId;
        applySelectedTeamState(result, initialTeamId);
        syncHeaderStatus(result);
      })
      .catch(() => {
        if (current) {
          setSnapshot(null);
          setError('Não foi possível carregar a regra deste workspace.');
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [workspaceId, reload, syncHeaderStatus, applySelectedTeamState]);

  useEffect(() => {
    if (openExternalTrigger && openExternalTrigger > 0) {
      resetPanel();
      setOpen(true);
    }
  }, [openExternalTrigger, resetPanel]);

  // Realtime sync across open tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (event: Event) => {
      const detail = (event as CustomEvent)?.detail as { workspace_id?: string } | undefined;
      if (!detail?.workspace_id || detail.workspace_id === workspaceId) {
        setReload((v) => v + 1);
      }
    };
    window.addEventListener('dialogy:triage-settings-updated', handler);
    return () => window.removeEventListener('dialogy:triage-settings-updated', handler);
  }, [workspaceId]);

  const attendants = useMemo(() => snapshot?.attendants ?? [], [snapshot]);
  const teams = useMemo(
    () => new Map(attendants.map((agent) => [agent.teamId, agent.teamName])),
    [attendants],
  );
  const choices = useMemo(
    () => attendants.filter((agent) => agent.teamId === draft.teamId),
    [attendants, draft.teamId],
  );
  const selected = useMemo(
    () => choices.find((agent) => agent.agentId === draft.systemAgentId),
    [choices, draft.systemAgentId],
  );

  // Load inherited active rules whenever team + systemAgentId selection changes
  useEffect(() => {
    if (!open || !draft.teamId || !draft.systemAgentId) {
      if (!draft.teamId || !draft.systemAgentId) setActiveRules(null);
      return;
    }
    let current = true;
    setLoadingRules(true);
    getTriageAgentRulesAction(workspaceId, draft.teamId, draft.systemAgentId)
      .then((res) => {
        if (current && res.success) {
          setActiveRules(res.activeRulesSummary);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (current) setLoadingRules(false);
      });
    return () => {
      current = false;
    };
  }, [open, workspaceId, draft.teamId, draft.systemAgentId]);

  const runCompile = useCallback(
    async (override?: {
      instruction?: string;
      teamId?: string | null;
      systemAgentId?: string | null;
      allowInvoices?: boolean;
      guardrailsOverride?: TriageGuardrails;
    }) => {
      const teamId = override?.teamId ?? draft.teamId;
      const systemAgentId = override?.systemAgentId ?? draft.systemAgentId;
      const instruction = (override?.instruction ?? draft.instruction).trim();
      const allowInvoices = override?.allowInvoices ?? draft.allowInvoices;
      const nextGuardrails = override?.guardrailsOverride ?? guardrails;
      if (!teamId || !systemAgentId || !instruction) return null;

      const seq = ++compileSeqRef.current;
      setCompiling(true);
      try {
        const res = await compileTriageDirectiveAction(workspaceId, {
          instruction,
          teamId,
          systemAgentId,
          allowInvoices,
          guardrailsOverride: { ...nextGuardrails, allowInvoices },
        });
        if (seq !== compileSeqRef.current) return null;
        if (res.success) {
          setCompiledPolicy(res.compiledPolicy);
          setError('');
          return res.compiledPolicy;
        }
        setError(res.error);
        return null;
      } catch {
        if (seq === compileSeqRef.current) setError('Não foi possível gerar o plano. Tente novamente.');
        return null;
      } finally {
        if (seq === compileSeqRef.current) setCompiling(false);
      }
    },
    [draft.allowInvoices, draft.instruction, draft.systemAgentId, draft.teamId, guardrails, workspaceId],
  );

  // Debounced auto-compile when user edits directive, agent or guardrails while modal is open
  useEffect(() => {
    if (!open || loading || saving || !snapshot?.canEdit || !draft.teamId || !draft.systemAgentId || !draft.instruction.trim()) {
      return;
    }
    if (
      compiledPolicy &&
      compiledPolicy.directiveText === draft.instruction.trim() &&
      compiledPolicy.inheritedRuleSummary.teamId === draft.teamId &&
      compiledPolicy.guardrails.allowInvoices === draft.allowInvoices &&
      compiledPolicy.guardrails.transferToSameTeamOnly === guardrails.transferToSameTeamOnly &&
      compiledPolicy.guardrails.runOutsideOperatingHours === guardrails.runOutsideOperatingHours &&
      compiledPolicy.guardrails.reuseFromCrmByDefault === guardrails.reuseFromCrmByDefault &&
      compiledPolicy.guardrails.maxTurns === guardrails.maxTurns &&
      compiledPolicy.guardrails.maxSlotRetries === guardrails.maxSlotRetries &&
      compiledPolicy.guardrails.escapePolicy === guardrails.escapePolicy
    ) {
      return;
    }

    const timer = setTimeout(() => {
      void runCompile();
    }, 550);
    return () => clearTimeout(timer);
  }, [
    open,
    loading,
    saving,
    snapshot?.canEdit,
    draft.teamId,
    draft.systemAgentId,
    draft.instruction,
    draft.allowInvoices,
    guardrails,
    compiledPolicy,
    runCompile,
  ]);

  const selectedSectorRule = useMemo(
    () => (draft.teamId ? snapshot?.sectorRules?.find((r) => r.teamId === draft.teamId) : undefined),
    [snapshot?.sectorRules, draft.teamId],
  );
  const selectedTeamName = draft.teamId ? (teams.get(draft.teamId) ?? null) : null;
  const activeSectorCount = snapshot?.activeSectors?.length ?? (snapshot?.settings.enabled ? 1 : 0);
  const anyTriageActive = activeSectorCount > 0;
  const active = selectedSectorRule ? selectedSectorRule.settings.enabled : false;
  const activeSessionCount = selectedSectorRule?.activeSessionCount ?? 0;
  const pauseBlockedByActiveSessions = active && activeSessionCount > 0;
  const editable = !!snapshot?.canEdit && !loading && !saving;
  const blockingConflict = compiledPolicy?.conflicts.find(c => c.severity === 'blocking');
  const hasBlockingConflict = Boolean(blockingConflict);

  const selectSector = useCallback(
    (nextTeamId: string) => {
      if (!snapshot) return;
      preferredTeamIdRef.current = nextTeamId;
      setError('');
      setPlanOpen(false);
      applySelectedTeamState(snapshot, nextTeamId);
    },
    [snapshot, applySelectedTeamState],
  );

  async function save(enable: boolean) {
    if (!snapshot || !editable) return;
    if (!draft.teamId) {
      setError('Selecione o setor de atendimento para configurar a triagem.');
      return;
    }
    if (!enable && activeSessionCount > 0) {
      setError(
        `Não é possível pausar a triagem de ${selectedTeamName || 'este setor'} com ${activeSessionCount} conversa(s) em andamento.`,
      );
      return;
    }

    setSaving(true);
    let policyToSave = compiledPolicy;
    if (enable && (!policyToSave || policyToSave.directiveText !== draft.instruction.trim())) {
      policyToSave = await runCompile();
      if (!policyToSave) {
        setSaving(false);
        return;
      }
    }

    if (enable && policyToSave?.conflicts.some((c) => c.severity === 'blocking')) {
      setSaving(false);
      setTab('plan');
      setPlanOpen(true);
      return;
    }

    const baseSectorSettings = selectedSectorRule?.settings ?? draft;
    const settings = enable
      ? { ...draft, enabled: true }
      : { ...baseSectorSettings, teamId: draft.teamId, enabled: false };
    setError('');
    try {
      const result = await saveInboxTriageSettings(
        workspaceId,
        settings,
        selectedRevision,
        enable ? policyToSave : null,
      );
      if (!result.success) {
        setError(result.error);
        if ('activeSessionCount' in result && typeof result.activeSessionCount === 'number' && draft.teamId) {
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  sectorRules: prev.sectorRules?.map((r) =>
                    r.teamId === draft.teamId ? { ...r, activeSessionCount: result.activeSessionCount! } : r,
                  ),
                }
              : prev,
          );
        }
        return;
      }
      preferredTeamIdRef.current = draft.teamId;
      const refreshed = await getInboxTriageSettings(workspaceId, draft.teamId).catch(() => null);
      if (refreshed) {
        setSnapshot(refreshed);
        applySelectedTeamState(refreshed, draft.teamId);
        syncHeaderStatus(refreshed);
      } else {
        setSelectedRevision(result.revision);
      }
      setOpen(false);
      toast({
        title: enable
          ? `Triagem ativada · ${selectedTeamName || 'Setor'}`
          : `Triagem pausada · ${selectedTeamName || 'Setor'}`,
      });
    } catch {
      setError('Não foi possível salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  function applyPreset(preset: typeof TRIAGE_PRESETS[number]) {
    const { allowInvoices, instruction } = preset;
    invalidatePlan();
    setGuardrails({ ...guardrails, ...preset.defaultGuardrails, allowInvoices });
    setDraft({ ...draft, allowInvoices, instruction });
  }

  function changeGuardrails(patch: Partial<TriageGuardrails>) {
    invalidatePlan();
    setGuardrails({ ...guardrails, ...patch });
  }

  const canConfigure = Boolean(snapshot && teams.size && !loading);
  const readyForPlan = Boolean(selected && draft.instruction.trim());

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        if (next) resetPanel();
        else cancelCompile();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title={anyTriageActive ? `Modo Triagem ativo (${activeSectorCount} setor(es))` : 'Configurar Modo Triagem por Setor'}
          aria-label={anyTriageActive ? 'Configurar triagem por setor ativa' : 'Configurar modo triagem'}
          className={cn(
            'relative h-7 w-7 shrink-0 rounded-lg text-muted-foreground',
            anyTriageActive && 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
          )}
        >
          <Bot className="h-4 w-4" />
          {anyTriageActive && (
            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="inbox-dialog inbox-triage"
        onOpenAutoFocus={event => {
          event.preventDefault();
          heading.current?.focus();
        }}>
        <DialogHeader className="inbox-dialog-heading">
          <DialogTitle tabIndex={-1} ref={heading}>
            <span className="inbox-dialog-icon"><Bot aria-hidden /></span>
            Triagem por setor
            {canConfigure && selectedTeamName && (
              <span className="inbox-status" data-active={active}>{active ? 'Ativa' : 'Inativa'}</span>
            )}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure como a IA recebe novos atendimentos do setor escolhido.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="inbox-dialog-body inbox-hint" role="status">
            <Loader2 size={16} className="animate-spin" />Carregando triagem…
          </p>
        ) : snapshot && !teams.size ? (
          <div className="inbox-dialog-body">
            <p>Para começar, vincule um agente de IA ativo a um setor de atendimento.</p>
            <Link className="inbox-link" href="/automations/robots">Ver agentes do sistema →</Link>
          </div>
        ) : snapshot && (
          <Tabs value={tab} onValueChange={setTab} className="inbox-triage-tabs">
            <TabsList aria-label="Triagem por setor">
              <TabsTrigger value="config">Instruções</TabsTrigger>
              <TabsTrigger value="rules">Regras</TabsTrigger>
              <TabsTrigger value="plan">
                <Play size={13} />Simular
                {hasBlockingConflict && <AlertCircle size={13} aria-label="Conflito no plano" />}
              </TabsTrigger>
            </TabsList>

            <div className="inbox-dialog-body">
              <div className="inbox-triage-pair">
                <div className="inbox-field">
                  <Label htmlFor={id + '-team'}>Setor</Label>
                  <div className="inbox-pick">
                    <select id={id + '-team'} className="inbox-control" disabled={saving}
                      value={selectedTeamName ? draft.teamId ?? '' : ''}
                      onChange={event => selectSector(event.target.value)}>
                      <option value="" disabled>Escolha o setor</option>
                      {Array.from(teams, ([teamId, name]) => {
                        const rule = snapshot.sectorRules?.find(item => item.teamId === teamId);
                        return (
                          <option key={teamId} value={teamId}>
                            {name}{teamId !== draft.teamId && rule?.settings.enabled ? ' · Ativa' : ''}
                            {teamId !== draft.teamId && rule?.activeSessionCount ? ' (' + rule.activeSessionCount + ')' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown size={15} />
                  </div>
                </div>
                <div className="inbox-field">
                  <Label htmlFor={id + '-agent'}>Agente de IA</Label>
                  <div className="inbox-pick">
                    <select id={id + '-agent'} className="inbox-control"
                      disabled={!editable || !choices.length || (choices.length === 1 && !!selected)}
                      value={selected?.agentId ?? ''}
                      onChange={event => {
                        invalidatePlan();
                        setActiveRules(null);
                        setDraft({ ...draft, systemAgentId: event.target.value });
                      }}>
                      <option value="" disabled>Escolha a IA</option>
                      {choices.map(agent => <option key={agent.agentId} value={agent.agentId}>{agent.agentName}</option>)}
                    </select>
                    {choices.length === 1 && selected ? <Bot size={16} /> : <ChevronDown size={15} />}
                  </div>
                </div>
              </div>

              <TabsContent value="config">
                <div className="inbox-field">
                  <div className="inbox-row">
                    <Label htmlFor={id}>O que a IA deve fazer?</Label>
                    {editable && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" className="inbox-link">
                            <Sparkles size={14} /> Modelos <ChevronDown size={13} />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="inbox-dialog-menu" align="end" collisionPadding={12}>
                          {TRIAGE_PRESETS.map(preset => (
                            <DropdownMenuItem key={preset.id} title={preset.description} onSelect={() => applyPreset(preset)}>
                              {preset.label}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <Textarea id={id} className="inbox-control" rows={4} maxLength={TRIAGE_INSTRUCTION_LIMIT}
                    placeholder="Peça o nome e o motivo do contato. Depois, encaminhe para um atendente."
                    value={draft.instruction} disabled={!editable} onChange={event => {
                      invalidatePlan();
                      setDraft({ ...draft, instruction: event.target.value });
                    }} />
                  {draft.instruction.length > TRIAGE_INSTRUCTION_LIMIT * .85 && (
                    <small className="self-end">{draft.instruction.length} / {TRIAGE_INSTRUCTION_LIMIT}</small>
                  )}
                </div>
                <div className="inbox-row inbox-permission">
                  <Label htmlFor={id + '-invoice'}>Permitir envio de 2ª via pelo SGP</Label>
                  <Switch id={id + '-invoice'} checked={draft.allowInvoices} disabled={!editable}
                    onCheckedChange={allowInvoices => {
                      setDraft({ ...draft, allowInvoices });
                      changeGuardrails({ allowInvoices });
                    }} />
                </div>
              </TabsContent>

              <TabsContent value="rules">
                <div className="inbox-rule-list">
                  <div className="inbox-row">
                    <Label htmlFor={id + '-same-team'}>
                      Transferir só para o mesmo setor
                      <small>Se ninguém estiver disponível, o cliente fica na fila.</small>
                    </Label>
                    <Switch id={id + '-same-team'} disabled={!editable} checked={guardrails.transferToSameTeamOnly}
                      onCheckedChange={transferToSameTeamOnly => changeGuardrails({ transferToSameTeamOnly })} />
                  </div>
                  <div className="inbox-row">
                    <Label htmlFor={id + '-crm'}>Usar dados já validados no CRM</Label>
                    <Switch id={id + '-crm'} disabled={!editable} checked={guardrails.reuseFromCrmByDefault}
                      onCheckedChange={reuseFromCrmByDefault => changeGuardrails({ reuseFromCrmByDefault })} />
                  </div>
                  <div className="inbox-row">
                    <Label htmlFor={id + '-hours'}>Fazer triagem fora do expediente</Label>
                    <Switch id={id + '-hours'} disabled={!editable} checked={guardrails.runOutsideOperatingHours}
                      onCheckedChange={runOutsideOperatingHours => changeGuardrails({ runOutsideOperatingHours })} />
                  </div>
                </div>
                <Collapsible className="inbox-more">
                  <CollapsibleTrigger>
                    <SlidersHorizontal size={16} /> Transferência e tentativas <ChevronDown size={15} />
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="inbox-field">
                      <Label htmlFor={id + '-escape'}>Quando o cliente pedir um atendente</Label>
                      <select id={id + '-escape'} className="inbox-control" disabled={!editable} value={guardrails.escapePolicy}
                        onChange={event => changeGuardrails({ escapePolicy: event.target.value as TriageGuardrails['escapePolicy'] })}>
                        <option value="after_refusal_or_insistence">Tentar a coleta e transferir se insistir</option>
                        <option value="immediate">Transferir no primeiro pedido</option>
                        <option value="strict_until_max_retries">Coletar até o limite de tentativas</option>
                      </select>
                    </div>
                    <div className="inbox-triage-pair">
                      <div className="inbox-field">
                        <Label htmlFor={id + '-turns'}>Máx. de turnos</Label>
                        <input id={id + '-turns'} className="inbox-control" type="number" min={2} max={15}
                          value={guardrails.maxTurns} disabled={!editable}
                          onChange={event => changeGuardrails({ maxTurns: Math.min(15, Math.max(2, Number(event.target.value) || 6)) })} />
                      </div>
                      <div className="inbox-field">
                        <Label htmlFor={id + '-tries'}>Tentativas por dado</Label>
                        <input id={id + '-tries'} className="inbox-control" type="number" min={1} max={5}
                          value={guardrails.maxSlotRetries} disabled={!editable}
                          onChange={event => changeGuardrails({ maxSlotRetries: Math.min(5, Math.max(1, Number(event.target.value) || 2)) })} />
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
                <InheritedRulesCard rules={activeRules} loading={loadingRules} />
              </TabsContent>

              <TabsContent value="plan" forceMount>
                {!readyForPlan ? (
                  <div className="inbox-hint">
                    Escolha o setor e o agente e escreva as instruções para simular.
                    <button className="inbox-link" onClick={() => setTab('config')}>Voltar às instruções</button>
                  </div>
                ) : !compiledPolicy ? (
                  <div className="inbox-hint" role="status">
                    {compiling ? <><Loader2 className="animate-spin" size={16} />Preparando a simulação…</>
                      : editable ? <button className="inbox-link" onClick={() => void runCompile()}>Gerar plano</button>
                      : 'Ainda não há um plano para simular.'}
                  </div>
                ) : (
                  <>
                    {!hasBlockingConflict && <TriageSandboxSimulator workspaceId={workspaceId} policy={compiledPolicy} />}
                    <Collapsible open={planOpen || hasBlockingConflict} onOpenChange={setPlanOpen} className="inbox-more">
                      <CollapsibleTrigger disabled={hasBlockingConflict}>
                        <SlidersHorizontal size={16} /> Plano de triagem <ChevronDown size={15} />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        {editable && (
                          <button className="inbox-link" disabled={compiling} onClick={() => void runCompile()}>
                            <RotateCw className={compiling ? 'animate-spin' : ''} size={14} />Gerar plano de novo
                          </button>
                        )}
                        <CompiledPlanPanel policy={compiledPolicy} editable={editable && !compiling} onChangePolicy={setCompiledPolicy} />
                      </CollapsibleContent>
                    </Collapsible>
                  </>
                )}
              </TabsContent>
            </div>
          </Tabs>
        )}

        {hasBlockingConflict && canConfigure && (
          <div role="alert" className="inbox-notice">
            <AlertCircle size={16} /> <span>{blockingConflict?.title}. Revise o plano antes de ativar.</span>
            {tab !== 'plan' && <button className="inbox-link" onClick={() => setTab('plan')}>Ver plano</button>}
          </div>
        )}
        {pauseBlockedByActiveSessions && !loading && (
          <div className="inbox-notice">
            <AlertCircle size={16} />
            <span>{activeSessionCount === 1 ? 'Conclua ou assuma a conversa em andamento para pausar.'
              : 'Conclua ou assuma as ' + activeSessionCount + ' conversas em andamento para pausar.'}</span>
            {onFilterActiveTriage && (
              <button className="inbox-link" onClick={() => {
                setOpen(false);
                onFilterActiveTriage();
              }}>Ver em triagem</button>
            )}
          </div>
        )}
        {error && (
          <div role="alert" className="inbox-notice">
            <AlertCircle size={16} /> <span>{error}</span>
            <button className="inbox-link" onClick={resetPanel}>Recarregar</button>
          </div>
        )}
        {canConfigure && (
          <div className="inbox-dialog-foot">
            {!snapshot?.canEdit ? (
              <>
                <small>Somente quem gerencia automações pode editar.</small>
                <DialogClose asChild><Button variant="ghost">Fechar</Button></DialogClose>
              </>
            ) : (
              <>
                {active ? (
                  <Button variant="ghost" disabled={!editable || pauseBlockedByActiveSessions}
                    onClick={() => void save(false)}><Pause />Pausar</Button>
                ) : (
                  <DialogClose asChild><Button variant="ghost" disabled={saving}>Cancelar</Button></DialogClose>
                )}
                <Button className="inbox-submit" disabled={!editable || !readyForPlan || compiling || hasBlockingConflict}
                  onClick={() => void save(true)}>
                  {saving || compiling ? <Loader2 className="animate-spin" /> : active ? <Check /> : <Play />}
                  {saving ? 'Salvando…' : active ? 'Salvar alterações' : 'Ativar triagem'}
                </Button>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
