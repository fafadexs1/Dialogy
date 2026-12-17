'use client';

import { useMemo } from 'react';
import { CornerDownLeft, Inbox, MessagesSquare, UserCheck } from 'lucide-react';

import { useInboxStore } from '@/hooks/use-inbox-store';
import { cn } from '@/lib/utils';
import { WelcomeMascot } from './inbox-design';

function greetingFor(timezone: string): string {
  let hour = new Date().getHours();
  try {
    hour = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: timezone }).format(new Date()));
  } catch {
    // Fuso inválido: usa o horário local.
  }
  if (hour < 5) return 'Boa noite';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md border border-slate-200 bg-white px-1.5 font-sans text-[11px] font-medium text-slate-600 shadow-[0_1px_0_rgba(15,23,42,0.08)] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:shadow-none">
      {children}
    </kbd>
  );
}

const SHORTCUTS: Array<{ label: string; keys: React.ReactNode[] }> = [
  { label: 'Buscar e executar comandos', keys: ['Ctrl', 'K'] },
  { label: 'Próxima / anterior conversa', keys: ['Ctrl', '↓', '↑'] },
  { label: 'Respostas rápidas no campo de texto', keys: ['/'] },
  { label: 'Enviar · quebrar linha', keys: [<CornerDownLeft key="enter" className="h-3 w-3" />, 'Shift', <CornerDownLeft key="shift-enter" className="h-3 w-3" />] },
];

export function InboxWelcome({ userName, timezone }: { userName?: string | null; timezone: string }) {
  const inboxCounts = useInboxStore((state) => state.inboxCounts);
  const chats = useInboxStore((state) => state.chats);
  const unread = useMemo(
    () => chats.reduce((total, chat) => total + (chat.status !== 'encerrados' && (chat.unreadCount ?? 0) > 0 ? 1 : 0), 0),
    [chats],
  );
  const firstName = (userName || '').trim().split(/\s+/)[0];
  const greeting = greetingFor(timezone);

  const stats = [
    { label: 'Na fila', value: inboxCounts?.gerais ?? 0, icon: Inbox, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-300' },
    { label: 'Em atendimento', value: inboxCounts?.atendimentos ?? 0, icon: UserCheck, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300' },
    { label: 'Não lidas', value: unread, icon: MessagesSquare, tone: 'text-blue-600 bg-blue-50 dark:bg-blue-500/10 dark:text-blue-300' },
  ];

  return (
    <div className="inbox-welcome relative flex min-w-0 flex-1 flex-col items-center justify-center overflow-y-auto bg-[#f7f8fa] px-6 py-10 dark:bg-[#0d0d11]">
      <div className="pointer-events-none absolute inset-0 inbox-welcome-grid" aria-hidden="true" />
      <div className="relative w-full max-w-[460px]">
        <WelcomeMascot />
        <div className="text-center">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-slate-900 dark:text-white">
            {greeting}{firstName && <>, <span>{firstName}</span></>}
          </h2>
          <p className="mx-auto mt-1.5 max-w-[340px] text-[14px] leading-5 text-slate-500 dark:text-zinc-400">
            Escolha uma conversa na lista para começar. Aqui está o pulso do seu atendimento agora.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2.5">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border border-slate-200/80 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.07] dark:bg-white/[0.03]">
              <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', stat.tone)}>
                <stat.icon className="h-3.5 w-3.5" />
              </span>
              <p className="mt-2.5 text-[22px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-slate-900 dark:text-white">
                {stat.value.toLocaleString('pt-BR')}
              </p>
              <p className="mt-1 text-[12px] text-slate-500 dark:text-zinc-400">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/[0.07] dark:bg-white/[0.03]">
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400 dark:text-zinc-500">Atalhos</p>
          <ul>
            {SHORTCUTS.map((shortcut) => (
              <li key={shortcut.label} className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-[13px] text-slate-600 dark:text-zinc-300">
                <span className="truncate">{shortcut.label}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {shortcut.keys.map((key, index) => <Kbd key={index}>{key}</Kbd>)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
