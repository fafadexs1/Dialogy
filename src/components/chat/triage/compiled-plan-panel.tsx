'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Info,
  Plus,
  ShieldAlert,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import type {
  TriagePolicyIR,
  TriageSlotSpec,
  TriageSlotType,
} from '@/lib/inbox-triage';
import { cn } from '@/lib/utils';

const SLOT_TYPE_LABELS: Record<TriageSlotType, string> = {
  name: 'Nome',
  cpf: 'CPF (11d mod-11)',
  cnpj: 'CNPJ (14d)',
  cpf_cnpj: 'CPF ou CNPJ',
  email: 'E-mail',
  phone: 'Telefone',
  cep: 'CEP',
  date: 'Data',
  number: 'Número',
  boolean: 'Sim / Não',
  single_select: 'Escolha única',
  free_text: 'Texto livre',
};

const TERMINAL_ACTION_LABELS: Record<TriagePolicyIR['terminalAction']['kind'], string> = {
  transfer_attendant: 'Transferir para atendente humano',
  transfer_sector: 'Encaminhar para setor',
  close_chat: 'Encerrar atendimento automaticamente',
  resolve_or_transfer: 'Resolver (ex.: 2ª via) ou transferir',
};

export function CompiledPlanPanel({
  policy,
  editable,
  onChangePolicy,
}: {
  policy: TriagePolicyIR | null;
  editable: boolean;
  onChangePolicy: (next: TriagePolicyIR) => void;
}) {
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<TriageSlotType>('free_text');

  if (!policy) {
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/10 p-6 text-center">
        <p className="text-sm font-medium text-foreground">Plano de Execução Compilado</p>
        <p className="mt-1 max-w-xs text-xs text-muted-foreground">
          Escolha o setor e o agente e preencha a aba Instruções para gerar o plano.
        </p>
      </div>
    );
  }

  const updateSlot = (key: string, patch: Partial<TriageSlotSpec>) => {
    onChangePolicy({
      ...policy,
      requiredSlots: policy.requiredSlots.map((slot) =>
        slot.key === key ? { ...slot, ...patch } : slot,
      ),
    });
  };

  const removeSlot = (key: string) => {
    const nextSlots = policy.requiredSlots.filter((slot) => slot.key !== key);
    const filteredConflicts = policy.conflicts.filter(
      (c) => c.code !== 'default_synthesized_slots' && c.fieldKey !== key,
    );
    const nextConflicts =
      nextSlots.length === 0
        ? [
            ...filteredConflicts.filter((c) => c.code !== 'free_guided_mode'),
            {
              id: 'free-guided-mode',
              severity: 'info' as const,
              code: 'free_guided_mode',
              title: 'Modo livre pelas instruções da IA',
              description:
                'Sem campos fixos obrigatórios: a IA seguirá as regras ativas, os procedimentos do AI Studio e o seu direcionamento, decidindo quando transferir ou encerrar.',
            },
          ]
        : filteredConflicts;

    onChangePolicy({
      ...policy,
      requiredSlots: nextSlots,
      conflicts: nextConflicts,
    });
  };

  const addCustomSlot = () => {
    const label = newLabel.trim();
    if (!label) return;
    const key = label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || `campo_${Date.now()}`;
    if (policy.requiredSlots.some((s) => s.key === key)) return;

    const persistTarget =
      newType === 'name'
        ? ({ kind: 'contact_profile', profileField: 'contact.name' } as const)
        : newType === 'email'
          ? ({ kind: 'contact_profile', profileField: 'contact.email' } as const)
          : newType === 'phone'
            ? ({ kind: 'contact_profile', profileField: 'contact.phone' } as const)
            : ({ kind: 'note_only' } as const);

    const nextConflicts = policy.conflicts.filter((c) => c.code !== 'free_guided_mode');
    onChangePolicy({
      ...policy,
      requiredSlots: [
        ...policy.requiredSlots,
        {
          key,
          label,
          type: newType,
          required: true,
          reuseFromCrm: policy.guardrails.reuseFromCrmByDefault,
          persistTarget,
          maxAttempts: policy.guardrails.maxSlotRetries,
          allowUnavailable: false,
          source: 'directive',
        },
      ],
      conflicts: nextConflicts,
    });
    setNewLabel('');
  };

  return (
    <div className="space-y-4">
      {/* 1. Fluxo & Etapas */}
      <div className="space-y-2.5 rounded-xl border border-border/80 bg-background p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          1. Fluxo compilado
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge variant="outline" className="bg-muted/40">
            Receber + Regras ativas
          </Badge>
          {policy.openingStage && (
            <>
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              <Badge
                variant="secondary"
                className="bg-violet-500/12 text-violet-700 dark:text-violet-300"
                title={policy.openingStage.instruction}
              >
                Etapa prévia
              </Badge>
            </>
          )}
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          <Badge variant="secondary">
            {policy.requiredSlots.filter((s) => s.required).length > 0
              ? `Coletar ${policy.requiredSlots.filter((s) => s.required).length} campo(s)`
              : 'Instruções livres da IA'}
          </Badge>
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          <Badge
            className={cn(
              policy.terminalAction.kind === 'close_chat'
                ? 'bg-emerald-600 text-white hover:bg-emerald-600'
                : 'bg-blue-600 text-white hover:bg-blue-600',
            )}
          >
            {TERMINAL_ACTION_LABELS[policy.terminalAction.kind]}
          </Badge>
        </div>

        {policy.openingStage && (
          <div className="rounded-lg border border-violet-200/80 bg-violet-50/60 p-2.5 text-xs dark:border-violet-500/30 dark:bg-violet-500/10">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  Etapa inicial prioritária
                </p>
                <p className="text-[11px] text-violet-800/90 dark:text-violet-200/90">
                  {policy.openingStage.instruction}
                </p>
                {policy.openingStage.matchedProcedureNames.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {policy.openingStage.matchedProcedureNames.map((proc) => (
                      <Badge
                        key={proc}
                        variant="outline"
                        className="border-violet-300/80 bg-background/80 text-[10px] text-violet-800 dark:border-violet-500/40 dark:text-violet-200"
                      >
                        Procedimento: {proc}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              {editable && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label="Remover etapa inicial prioritária"
                  onClick={() => onChangePolicy({ ...policy, openingStage: null })}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Campos a coletar */}
      <div className="space-y-2.5 rounded-xl border border-border/80 bg-background p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            2. Campos a coletar e validar
          </p>
          <span className="text-[11px] text-muted-foreground">
            {policy.requiredSlots.length} campo(s)
          </span>
        </div>

        {policy.requiredSlots.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Sem campos fixos: a IA seguirá livremente suas instruções reais, os procedimentos do AI Studio e seu direcionamento, decidindo o momento certo de transferir ou encerrar.
          </p>
        ) : (
          <div className="space-y-2">
            {policy.requiredSlots.map((slot) => (
              <div
                key={slot.key}
                className="flex flex-col gap-2 rounded-lg border border-border/70 bg-muted/20 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-foreground">{slot.label}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {SLOT_TYPE_LABELS[slot.type]}
                    </Badge>
                    <Badge variant="secondary" className="gap-1 text-[10px]">
                      <Database className="h-2.5 w-2.5" />
                      {slot.persistTarget.kind === 'contact_profile'
                        ? 'Perfil do contato'
                        : slot.persistTarget.kind === 'custom_field'
                          ? `CRM: ${slot.persistTarget.customFieldLabel || 'Campo'}`
                          : 'Resumo interno'}
                    </Badge>
                  </div>
                  {editable && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={`Remover campo ${slot.label}`}
                      onClick={() => removeSlot(slot.key)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                  <label className="flex items-center gap-1.5">
                    <Switch
                      checked={slot.required}
                      disabled={!editable}
                      onCheckedChange={(checked) => updateSlot(slot.key, { required: checked })}
                    />
                    <span>Obrigatório</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <Switch
                      checked={slot.reuseFromCrm}
                      disabled={!editable}
                      onCheckedChange={(checked) => updateSlot(slot.key, { reuseFromCrm: checked })}
                    />
                    <span>Reaproveitar do CRM</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        {editable && (
          <div className="space-y-1 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSlot();
                  }
                }}
                placeholder="Adicionar campo (ex.: Cidade)"
                className="h-8 min-w-[140px] flex-1 text-xs"
              />
              <select
                aria-label="Tipo do novo campo"
                value={newType}
                onChange={(e) => setNewType(e.target.value as TriageSlotType)}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                {(Object.keys(SLOT_TYPE_LABELS) as TriageSlotType[]).map((t) => (
                  <option key={t} value={t}>
                    {SLOT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              <Button type="button" size="sm" variant="secondary" className="h-8 gap-1 text-xs" onClick={addCustomSlot}>
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </Button>
            </div>
            {newLabel.trim().length > 0 && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                Pressione Enter ou clique em &quot;+ Adicionar&quot; para incluir &quot;{newLabel.trim()}&quot; no plano.
              </p>
            )}
          </div>
        )}
      </div>

      {/* 3. Ação terminal garantida */}
      <div className="rounded-xl border border-border/80 bg-background p-3.5 text-xs">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          3. Ação terminal garantida
        </p>
        <div className="mt-2 flex items-start gap-2.5">
          {policy.terminalAction.kind === 'close_chat' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-semibold text-foreground">
                {TERMINAL_ACTION_LABELS[policy.terminalAction.kind]}
                {policy.terminalAction.kind !== 'close_chat' && policy.terminalAction.targetTeamName
                  ? ` · ${policy.terminalAction.targetTeamName}`
                  : ''}
              </p>
              {policy.terminalAction.kind !== 'close_chat' &&
                policy.guardrails.transferToSameTeamOnly && (
                  <Badge
                    variant="secondary"
                    className="bg-emerald-500/12 text-[10px] text-emerald-700 dark:text-emerald-300"
                  >
                    Mesma equipe · Fila automática ao entrar
                  </Badge>
                )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {policy.terminalAction.kind === 'close_chat'
                ? 'Após validar e salvar os dados obrigatórios, o sistema envia a despedida e encerra deterministicamente.'
                : policy.guardrails.transferToSameTeamOnly
                  ? 'Encaminha exclusivamente para um atendente humano desta equipe. Se não houver ninguém disponível no momento, o atendimento aguarda na fila do setor e é enviado automaticamente assim que um atendente entrar.'
                  : 'Após validar os dados obrigatórios, o sistema grava o resumo interno e encaminha (ou coloca na fila com aviso se fora do expediente/ocupado).'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Detector de Conflitos e Guardrails */}
      {policy.conflicts.length > 0 && (
        <div className="space-y-2">
          {policy.conflicts.map((conflict) => {
            const Icon =
              conflict.severity === 'blocking'
                ? ShieldAlert
                : conflict.severity === 'warning'
                  ? AlertTriangle
                  : Info;
            return (
              <div
                key={conflict.id}
                className={cn(
                  'flex items-start gap-2.5 rounded-xl border p-3 text-xs',
                  conflict.severity === 'blocking'
                    ? 'border-red-300 bg-red-50/80 text-red-900 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200'
                    : conflict.severity === 'warning'
                      ? 'border-amber-300 bg-amber-50/80 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200'
                      : 'border-blue-200 bg-blue-50/70 text-blue-900 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200',
                )}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-semibold">{conflict.title}</p>
                  <p className="text-[11px] opacity-90">{conflict.description}</p>
                </div>
                {conflict.severity === 'blocking' && <XCircle className="h-4 w-4 shrink-0" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
