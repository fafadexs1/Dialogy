'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Play, RotateCcw, Send, XCircle } from 'lucide-react';
import { simulateTriageDirectiveAction } from '@/actions/inbox-triage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TriagePolicyIR, TriageSlotStateMap } from '@/lib/inbox-triage';

type SimTurn = {
  id: string;
  role: 'customer' | 'agent';
  text: string;
  badges?: string[];
  terminal?: string | null;
};

export function TriageSandboxSimulator({
  workspaceId,
  policy,
}: {
  workspaceId: string;
  policy: TriagePolicyIR | null;
}) {
  const [turns, setTurns] = useState<SimTurn[]>([]);
  const [slotState, setSlotState] = useState<TriageSlotStateMap>({});
  const [lastAskedSlotKey, setLastAskedSlotKey] = useState<string | null>(null);
  const [humanRequestCount, setHumanRequestCount] = useState(0);
  const [turnCount, setTurnCount] = useState(0);
  const [terminalTriggered, setTerminalTriggered] = useState<string | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [running, setRunning] = useState(false);

  const policySignature = useMemo(() => {
    if (!policy) return '';
    return [
      policy.compiledAt,
      policy.requiredSlots.map((s) => `${s.key}:${s.required}`).join(','),
      policy.openingStage?.instruction ?? '',
      policy.terminalAction.kind,
    ].join('|');
  }, [policy]);

  const reset = useCallback(() => {
    setTurns([]);
    setSlotState({});
    setLastAskedSlotKey(null);
    setHumanRequestCount(0);
    setTurnCount(0);
    setTerminalTriggered(null);
    setMessageInput('');
  }, []);

  useEffect(() => {
    if (policySignature) {
      reset();
    }
  }, [policySignature, reset]);

  if (!policy) return null;

  const sendSample = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || running) return;
    setRunning(true);
    setMessageInput('');
    const historyPayload = turns.map((t) => ({
      role: (t.role === 'customer' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: t.text,
    }));
    setTurns((prev) => [...prev, { id: `c-${Date.now()}`, role: 'customer', text: trimmed }]);

    try {
      const res = await simulateTriageDirectiveAction(workspaceId, {
        compiledPolicy: policy,
        slotState,
        lastAskedSlotKey,
        humanRequestCount,
        turnCount,
        customerMessage: trimmed,
        history: historyPayload,
      });
      if (!res.success) {
        setTurns((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: 'agent', text: res.error || 'Falha na simulação.' },
        ]);
        return;
      }
      setSlotState(res.nextSlotState);
      setLastAskedSlotKey(res.lastAskedSlotKey);
      setHumanRequestCount(res.humanRequestCount);
      setTurnCount(res.turnCount);
      if (res.terminalActionTriggered) setTerminalTriggered(res.terminalActionTriggered);
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'agent',
          text: res.reply,
          badges: res.traceBadges,
          terminal: res.terminalActionTriggered,
        },
      ]);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="inbox-simulator space-y-3 rounded-xl border border-border/80 bg-muted/15 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Play className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <p className="text-xs font-semibold text-foreground">Simular conversa</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={reset}>
          <RotateCcw className="h-3 w-3" />
          Reiniciar
        </Button>
      </div>

      {/* Live Slot Checkmarks & Mode */}
      <div className="flex flex-wrap gap-1.5">
        {policy.openingStage && (
          <Badge variant="outline" className="border-violet-300 text-[11px] text-violet-700 dark:border-violet-500/40 dark:text-violet-300">
            Etapa prévia ativa
          </Badge>
        )}
        {policy.requiredSlots.length === 0 ? (
          <Badge variant="outline" className="text-[11px] text-muted-foreground">
            Modo livre (instruções da IA)
          </Badge>
        ) : (
          policy.requiredSlots.map((slot) => {
            const st = slotState[slot.key]?.status ?? 'missing';
            return (
              <Badge
                key={slot.key}
                variant={st === 'valid' ? 'default' : st === 'invalid_retry' ? 'destructive' : 'outline'}
                className="gap-1 text-[11px]"
              >
                {st === 'valid' ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : st === 'invalid_retry' ? (
                  <XCircle className="h-3 w-3" />
                ) : null}
                {slot.label}
                {st === 'valid' && slotState[slot.key]?.normalizedValue
                  ? `: ${slotState[slot.key]?.normalizedValue}`
                  : ''}
              </Badge>
            );
          })
        )}
        {terminalTriggered && (
          <Badge className="bg-emerald-600 text-white text-[11px]">
            Ação executada: {terminalTriggered === 'closed' ? 'Encerrado' : 'Transferido'}
          </Badge>
        )}
      </div>

      {/* Transcript */}
      <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border border-border/60 bg-background p-2.5 text-xs">
        {turns.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            Teste como a IA responderia. O cliente não recebe essas mensagens.
          </p>
        ) : (
          turns.map((t) => (
            <div key={t.id} className={t.role === 'customer' ? 'text-right' : 'text-left'}>
              <div
                className={
                  t.role === 'customer'
                    ? 'inline-block max-w-[85%] whitespace-pre-line rounded-lg bg-[var(--inbox-sent)] px-2.5 py-1.5 text-[var(--inbox-ink)]'
                    : 'inline-block max-w-[90%] whitespace-pre-line rounded-lg bg-muted px-2.5 py-1.5 text-foreground'
                }
              >
                {t.text}
              </div>
              {t.badges && t.badges.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {t.badges.slice(0, 4).map((b, i) => (
                    <span key={i} className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {b}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Quick test chips */}
      <div className="flex flex-wrap gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-2 text-[11px]"
          disabled={running || Boolean(terminalTriggered)}
          onClick={() => sendSample('Olá, quero falar com um atendente')}
        >
          Pedir atendente
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-2 text-[11px]"
          disabled={running || Boolean(terminalTriggered)}
          onClick={() => sendSample('Maria Silva, CPF 111.111.111-11')}
        >
          CPF inválido
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-2 text-[11px]"
          disabled={running || Boolean(terminalTriggered)}
          onClick={() => sendSample('Maria Silva, CPF 529.982.247-25')}
        >
          Nome + CPF válidos
        </Button>
      </div>

      {/* Custom input */}
      <div className="flex items-center gap-1.5">
        <Input
          value={messageInput}
          aria-label="Mensagem de teste"
          onChange={(e) => setMessageInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void sendSample(messageInput);
            }
          }}
          disabled={running || Boolean(terminalTriggered)}
          placeholder={
            terminalTriggered
              ? 'Fluxo concluído — clique em Reiniciar para testar novamente'
              : 'Mensagem de teste'
          }
          className="h-8 flex-1 text-xs"
        />
        <Button
          type="button"
          size="sm"
          className="h-8 px-2.5"
          aria-label="Enviar mensagem de teste"
          disabled={running || Boolean(terminalTriggered) || !messageInput.trim()}
          onClick={() => void sendSample(messageInput)}
        >
          {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );
}
