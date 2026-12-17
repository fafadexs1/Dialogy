'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, Expand, Loader2, Minimize, Palette, X } from 'lucide-react';
import { generateChatSummaryAction } from '@/actions/ai';
import { useTheme } from '@/providers/theme-provider';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Mascot } from '@/components/landing/conversa/mascot';

const VisualContext = createContext<{
  black: boolean;
  setBlack: (value: boolean) => void;
} | null>(null);

export function InboxDesign({ userId, enabled = true, children, initialBlack }: {
  userId: string;
  enabled?: boolean;
  children: ReactNode;
  initialBlack?: boolean;
}) {
  // Both dark palettes use the application's dark mode, including menus and dialogs.
  const paletteKey = `dialogy.inbox.darkPalette.${userId}`;
  const [black, setBlackState] = useState(() => {
    if (initialBlack !== undefined) return initialBlack;
    if (!enabled || typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(paletteKey) === 'black';
    } catch {
      return false;
    }
  });
  function setBlack(value: boolean) {
    setBlackState(value);
    try {
      localStorage.setItem(paletteKey, value ? 'black' : 'dark');
    } catch {
      // Keep the in-memory selection when browser storage is unavailable.
    }
  }
  useEffect(() => {
    function syncPalette(event: StorageEvent) {
      if (event.key === paletteKey) setBlackState(event.newValue === 'black');
    }
    window.addEventListener('storage', syncPalette);
    return () => window.removeEventListener('storage', syncPalette);
  }, [paletteKey]);
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.setAttribute('data-dialogy-inbox', black ? 'black' : '');
    return () => root.removeAttribute('data-dialogy-inbox');
  }, [enabled, black]);
  return <VisualContext.Provider value={enabled ? { black, setBlack } : null}>{children}</VisualContext.Provider>;
}

const palettes = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'black', label: 'Preto clássico' },
];

export function InboxThemePicker() {
  const design = useContext(VisualContext);
  const { resolvedTheme, theme, setTheme } = useTheme();
  if (!design) return null;
  const active = resolvedTheme === 'light' ? 'light' : design.black ? 'black' : 'dark';

  const select = (id: string) => {
    const nextTheme = id === 'light' ? 'light' : 'dark';
    if (nextTheme === 'dark') design.setBlack(id === 'black');
    if (theme !== nextTheme) setTheme(nextTheme);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="inbox-theme-picker" aria-label="Tema do inbox" title="Tema do inbox">
          <Palette size={15} /><span>Tema</span><ChevronDown size={12} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="inbox-palette">
        <DropdownMenuLabel>Tema do inbox</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={active} onValueChange={select}>
          {palettes.map(({ id, label }) => (
            <DropdownMenuRadioItem value={id} key={id}>
              {label}<span aria-hidden="true" data-swatch={id} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function WelcomeMascot() {
  if (!useContext(VisualContext)) return null;
  return <div className="inbox-welcome-mascot" aria-hidden="true"><Mascot /></div>;
}

export function InboxTools({ chatId }: { chatId: string }) {
  if (!useContext(VisualContext)) return null;
  return <ConversationTools key={chatId} chatId={chatId} />;
}

function ConversationTools({ chatId }: { chatId: string }) {
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!focused) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role="dialog"], [role="menu"]')) {
        setFocused(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focused]);

  async function summarize() {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const result = await generateChatSummaryAction(chatId);
      if (!result.success || !result.summary) {
        setError('Não foi possível resumir esta conversa.');
        return;
      }
      setSummary(result.summary);
    } catch {
      setError('Não foi possível resumir esta conversa.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inbox-tools">
      <button type="button" className="inbox-focus" aria-pressed={focused} onClick={() => setFocused(!focused)}
        title={focused ? 'Sair do modo foco (Esc)' : 'Ampliar conversa'}>
        {focused ? <Minimize size={15} /> : <Expand size={15} />}{focused ? 'Sair do foco' : 'Foco'}
      </button>
      <Popover open={open} onOpenChange={next => {
        setOpen(next);
        if (next && !summary) void summarize();
      }}>
        <PopoverTrigger asChild>
          <button type="button" className="inbox-summary" aria-label="Resumo IA" title="Resumir a conversa com IA">
            <span aria-hidden="true" className="inbox-friend"><Mascot /></span>
            <span>Resumo IA</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="inbox-summary-panel" align="end" sideOffset={9} aria-label="Resumo da conversa">
          <div className="flex items-center justify-between">
            <strong>Resumo da conversa</strong>
            <button type="button" aria-label="Fechar resumo" onClick={() => setOpen(false)}><X size={17} /></button>
          </div>
          <div role="status">
            {loading ? <span className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" />Resumindo…</span> : error || summary}
          </div>
          <div className="flex items-center justify-between">
            <small>Visível só para você</small>
            <button type="button" disabled={loading} onClick={summarize}>{error ? 'Tentar novamente' : 'Atualizar resumo'}</button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
