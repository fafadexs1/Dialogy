'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronRight,
  Clock3,
  ExternalLink,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { TriageActiveRulesSummary } from '@/lib/inbox-triage';

export function InheritedRulesCard({
  rules,
  loading,
}: {
  rules: TriageActiveRulesSummary | null;
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (loading) {
    return (
      <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
        Carregando regras ativas da IA e do setor…
      </div>
    );
  }

  if (!rules) return null;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl border border-border/80 bg-muted/20">
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/40"
        >
          <div className="flex min-w-0 items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">
                Regras da IA e do setor
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {rules.businessRulesCount} regra(s) · {rules.proceduresCount} procedimento(s) ·{' '}
                {rules.operatingHoursEnabled ? rules.operatingHoursSummary : 'Sem restrição de horário'}
              </p>
            </div>
          </div>
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </button>
      </CollapsibleTrigger>

      <CollapsibleContent className="space-y-3 border-t border-border/60 px-3.5 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={rules.isStudioPublished ? 'secondary' : 'outline'} className="gap-1 text-[11px]">
            <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400" />
            {rules.isStudioPublished
              ? `AI Studio v${rules.studioVersion ?? 1} publicada`
              : 'Sem publicação no AI Studio'}
          </Badge>
          <Badge variant="outline" className="gap-1 text-[11px]">
            <Users className="h-3 w-3" />
            {rules.teamHumanCount} atendente(s) humano(s) no setor
          </Badge>
          {rules.operatingHoursEnabled && (
            <Badge variant="outline" className="gap-1 text-[11px]">
              <Clock3 className="h-3 w-3 text-amber-600" />
              {rules.operatingHoursSummary}
            </Badge>
          )}
        </div>

        {/* Políticas determinísticas */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Lock className="h-3 w-3" />
            Políticas determinísticas
          </div>
          {rules.businessRules.length > 0 ||
          rules.excludedTopics.length > 0 ||
          rules.prohibitedDataLabels.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {rules.businessRules.map((rule) => (
                <Badge key={rule.id} variant="secondary" className="gap-1 text-[11px] font-normal">
                  <Lock className="h-2.5 w-2.5 text-muted-foreground" />
                  {rule.name}
                </Badge>
              ))}
              {rules.excludedTopics.map((topic) => (
                <Badge
                  key={topic}
                  variant="outline"
                  className="border-amber-300/70 bg-amber-50/70 text-[11px] font-normal text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  Proibido: {topic}
                </Badge>
              ))}
              {rules.prohibitedDataLabels.map((label) => (
                <Badge
                  key={label}
                  variant="outline"
                  className="border-red-300/70 bg-red-50/70 text-[11px] font-normal text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  Não solicitar: {label}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">
              Proteções padrão da plataforma ativas (senhas, CVV, OTP e anti-promessa falsa).
            </p>
          )}
        </div>

        {/* Campos iniciais + procedimentos */}
        {(rules.initialFields.length > 0 || rules.procedureNames.length > 0) && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <Wrench className="h-3 w-3" />
              Capacidades e coleta base da IA
            </div>
            <div className="flex flex-wrap gap-1.5">
              {rules.initialFields.map((f) => (
                <Badge key={f.variableKey} variant="outline" className="text-[11px] font-normal">
                  Campo IA: {f.name}
                </Badge>
              ))}
              {rules.procedureNames.map((name) => (
                <Badge key={name} variant="secondary" className="text-[11px] font-normal">
                  Procedimento: {name}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px]">
          <Link
            href="/app/automations/autopilot"
            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Editar regras no AI Studio
            <ExternalLink className="h-3 w-3" />
          </Link>
          <Link
            href="/app/team"
            className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            Ver equipe
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
