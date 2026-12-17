'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Check,
  Compass,
  Copy,
  CornerDownLeft,
  FileCode2,
  Globe,
  Hash,
  KeyRound,
  Layers,
  Rocket,
  Search,
  Share2,
  Shield,
  Sparkles,
  Webhook,
  Workflow,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import { DocArticleRenderer, DocsNavbar, EndpointCard, MethodBadge, OPEN_ENDPOINT_EVENT } from './docs-ui';
import type { ApiCategoryDoc, DeveloperDocArticle, DeveloperDocsPayload, HttpMethod } from './types';

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');

const ARTICLE_ICONS: Record<string, { icon: LucideIcon; tone: string }> = {
  introducao: { icon: Compass, tone: 'from-emerald-400/25 to-emerald-400/5 text-emerald-300' },
  autenticacao: { icon: Shield, tone: 'from-emerald-400/25 to-emerald-400/5 text-emerald-300' },
  'primeiros-passos': { icon: Rocket, tone: 'from-amber-400/25 to-amber-400/5 text-amber-300' },
  'codigos-de-erro': { icon: Activity, tone: 'from-sky-400/25 to-sky-400/5 text-sky-300' },
  'webhooks-saida': { icon: Share2, tone: 'from-violet-400/25 to-violet-400/5 text-violet-300' },
  'webhooks-entrada': { icon: Workflow, tone: 'from-teal-400/25 to-teal-400/5 text-teal-300' },
  'widget-embed': { icon: Globe, tone: 'from-sky-400/25 to-sky-400/5 text-sky-300' },
};
const articleIcon = (slug: string) => ARTICLE_ICONS[slug] || { icon: Layers, tone: 'from-cyan-400/25 to-cyan-400/5 text-cyan-300' };

type PaletteItem = { id: string; kind: 'Guia' | 'Seção' | 'Endpoint' | 'Guia externo'; title: string; subtitle?: string; method?: HttpMethod; href?: string };

function SectionHeading({ id, eyebrow, title, summary, icon: Icon, tone, extra }: { id: string; eyebrow: string; title: string; summary?: string; icon: LucideIcon; tone: string; extra?: ReactNode }) {
  return (
    <div className="mb-7">
      <div className="flex items-start gap-4">
        <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br', tone)}><Icon className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">{eyebrow}</p>
          <h2 className="group/heading mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
            {title}
            <a href={`#${id}`} aria-label={`Link para ${title}`} className="text-white/20 opacity-0 transition-opacity hover:text-emerald-300 group-hover/heading:opacity-100"><Hash className="h-5 w-5" /></a>
          </h2>
          {extra}
        </div>
      </div>
      {summary && <p className="mt-4 max-w-3xl text-[15px] leading-7 text-white/60">{summary}</p>}
    </div>
  );
}

function CopyInline({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => { void navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white"
      aria-label="Copiar"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  );
}

function SearchPalette({ open, onClose, items }: { open: boolean; onClose: () => void; items: PaletteItem[] }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((item) => `${item.title} ${item.subtitle || ''} ${item.method || ''}`.toLowerCase().includes(q))
      : items.filter((item) => item.kind !== 'Endpoint');
    return list.slice(0, 40);
  }, [items, query]);

  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (item: PaletteItem) => {
    onClose();
    if (item.href) { window.location.href = item.href; return; }
    if (item.kind === 'Endpoint') window.dispatchEvent(new CustomEvent(OPEN_ENDPOINT_EVENT, { detail: item.id }));
    requestAnimationFrame(() => {
      document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      history.replaceState(null, '', `#${item.id}`);
    });
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Buscar na documentação"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e15] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] ring-1 ring-emerald-400/10"
      >
        <div className="flex items-center gap-3 border-b border-white/[0.07] px-4">
          <Search className="h-5 w-5 text-white/40" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, results.length - 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
              if (e.key === 'Enter' && results[active]) { e.preventDefault(); go(results[active]); }
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Buscar endpoint, guia, webhook…"
            className="h-14 flex-1 bg-transparent text-[15px] text-white outline-none placeholder:text-white/35"
          />
          <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-white/45">Esc</kbd>
        </div>
        <ul ref={listRef} className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-4 py-10 text-center text-sm text-white/45">Nada encontrado para “{query}”.</li>}
          {results.map((item, index) => (
            <li key={`${item.kind}-${item.id}`} data-index={index}>
              <button
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => go(item)}
                className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', index === active ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]')}
              >
                {item.method ? <MethodBadge method={item.method} size="sm" /> : (
                  <span className="flex h-6 w-[42px] shrink-0 items-center justify-center rounded-md bg-white/[0.05] text-white/50">
                    {item.kind === 'Guia externo' ? <ArrowUpRight className="h-3.5 w-3.5" /> : item.kind === 'Seção' ? <Boxes className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-white">{item.title}</span>
                  {item.subtitle && <span className="block truncate font-mono text-[11px] text-white/40">{item.subtitle}</span>}
                </span>
                <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-white/30">{item.kind}</span>
                {index === active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-white/40" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-4 border-t border-white/[0.07] px-4 py-2.5 text-[11px] text-white/35">
          <span><kbd className="font-mono">↑↓</kbd> navegar</span>
          <span><kbd className="font-mono">Enter</kbd> abrir</span>
          <span className="ml-auto">{items.filter((i) => i.kind === 'Endpoint').length} endpoints indexados</span>
        </div>
      </div>
    </div>
  );
}

export default function DocsPortalClient({ baseUrl, categories, articles, preview = false }: DeveloperDocsPayload & { preview?: boolean }) {
  const portal = preview ? '/previa/developer' : '/developer';
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>('introducao');

  const gettingStarted = useMemo(() => articles.filter((a) => a.sectionGroup === 'getting_started'), [articles]);
  const webhooksWidget = useMemo(() => articles.filter((a) => a.sectionGroup === 'webhooks_widget'), [articles]);
  const guides = useMemo(() => articles.filter((a) => a.sectionGroup === 'guides'), [articles]);
  const guideLinks = useMemo(() => {
    for (const art of guides) for (const block of art.content) if (block.type === 'guide_links') return block.items;
    return [];
  }, [guides]);

  const intro = gettingStarted.find((a) => a.slug === 'introducao');
  const otherGettingStarted = gettingStarted.filter((a) => a.slug !== 'introducao');
  const totalEndpoints = categories.reduce((acc, cat) => acc + cat.endpoints.length, 0);

  const heroSnippet = useMemo(() => {
    const quick = gettingStarted.find((a) => a.slug === 'primeiros-passos') || gettingStarted[0];
    const block = quick?.content.find((b) => b.type === 'code');
    return block && block.type === 'code' ? block.code : null;
  }, [gettingStarted]);

  const tocSections = useMemo(() => {
    const list: Array<{ id: string; label: string; depth?: number }> = [];
    list.push({ id: intro?.slug || 'introducao', label: 'Introdução' });
    otherGettingStarted.forEach((a) => list.push({ id: a.slug, label: a.title }));
    categories.forEach((c) => list.push({ id: c.id, label: c.title }));
    webhooksWidget.forEach((a) => list.push({ id: a.slug, label: a.title }));
    guides.forEach((a) => list.push({ id: a.slug, label: a.title }));
    return list;
  }, [intro, otherGettingStarted, categories, webhooksWidget, guides]);

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [];
    [...gettingStarted, ...webhooksWidget].forEach((a: DeveloperDocArticle) => items.push({ id: a.slug, kind: 'Guia', title: a.title, subtitle: a.summary }));
    categories.forEach((c: ApiCategoryDoc) => {
      items.push({ id: c.id, kind: 'Seção', title: c.title, subtitle: `${c.endpoints.length} endpoints` });
      c.endpoints.forEach((ep) => items.push({ id: ep.id, kind: 'Endpoint', title: ep.title, subtitle: ep.path, method: ep.method }));
    });
    guideLinks.forEach((g) => items.push({ id: g.href, kind: 'Guia externo', title: g.title, subtitle: g.description, href: g.href }));
    return items;
  }, [gettingStarted, webhooksWidget, categories, guideLinks]);

  const openPalette = useCallback(() => setPaletteOpen(true), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen((v) => !v); }
      if (event.key === '/' && !(event.target as HTMLElement)?.closest('input,textarea')) { event.preventDefault(); setPaletteOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Scroll-spy: highlight the section currently in view.
  useEffect(() => {
    const elements = tocSections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [tocSections]);

  const navLink = (id: string, label: ReactNode, trailing?: ReactNode) => (
    <a
      key={id}
      href={`#${id}`}
      className={cx(
        'group relative flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-[13.5px] transition-colors',
        activeId === id ? 'bg-emerald-400/[0.08] font-medium text-white' : 'text-white/55 hover:bg-white/[0.04] hover:text-white'
      )}
    >
      {activeId === id && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-emerald-400" />}
      <span className="truncate">{label}</span>
      {trailing}
    </a>
  );

  const activeCategory = categories.find((c) => c.id === activeId || c.endpoints.some((e) => e.id === activeId));

  return (
    <div className={preview ? undefined : 'relative min-h-screen bg-[#05070b] text-white selection:bg-emerald-400/30'}>
      {/* Ambient background */}
      {!preview && <div className="pointer-events-none absolute inset-x-0 top-0 h-[720px] overflow-hidden">
        <div className="absolute -top-64 left-1/2 h-[640px] w-[1100px] -translate-x-1/2 rounded-full bg-emerald-500/[0.12] blur-[140px]" />
        <div className="absolute -right-40 top-20 h-[420px] w-[520px] rounded-full bg-sky-500/[0.08] blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      </div>}

      {!preview && <DocsNavbar active="docs" onSearch={openPalette} />}
      <SearchPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} />

      <div className="relative mx-auto grid max-w-[1440px] gap-10 px-4 pb-24 pt-10 sm:px-6 lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_200px]">
        {/* Left navigation */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-10 pr-2 [scrollbar-width:thin]">
            <button type="button" onClick={openPalette} className="mb-6 flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/45 transition-colors hover:border-white/20 hover:text-white/80">
              <Search className="h-4 w-4" /><span className="flex-1 text-left">Buscar…</span><kbd className="font-mono text-[10px]">/</kbd>
            </button>
            <nav aria-label="Navegação da documentação" className="space-y-7">
              <div>
                <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35"><Rocket className="h-3.5 w-3.5" />Começando</p>
                <div className="space-y-0.5">{gettingStarted.map((a) => navLink(a.slug, a.title))}</div>
              </div>
              <div>
                <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35"><FileCode2 className="h-3.5 w-3.5" />Referência da API</p>
                <div className="space-y-0.5">
                  {categories.map((c) => (
                    <div key={c.id}>
                      {navLink(c.id, c.title, <span className="rounded bg-white/[0.05] px-1.5 font-mono text-[10px] text-white/40">{c.endpoints.length}</span>)}
                      {activeCategory?.id === c.id && (
                        <div className="my-1 ml-3 space-y-0.5 border-l border-white/[0.08] pl-2">
                          {c.endpoints.map((ep) => (
                            <a key={ep.id} href={`#${ep.id}`} onClick={() => window.dispatchEvent(new CustomEvent(OPEN_ENDPOINT_EVENT, { detail: ep.id }))} className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-white/50 transition-colors hover:bg-white/[0.04] hover:text-white">
                              <MethodBadge method={ep.method} size="sm" /><span className="truncate">{ep.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              {webhooksWidget.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35"><Webhook className="h-3.5 w-3.5" />Webhooks & Widget</p>
                  <div className="space-y-0.5">{webhooksWidget.map((a) => navLink(a.slug, a.title))}</div>
                </div>
              )}
              {guideLinks.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35"><BookOpen className="h-3.5 w-3.5" />Guias especializados</p>
                  <div className="space-y-0.5">
                    {guideLinks.map((g) => (
                      <Link key={g.href} href={g.href} className="flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-[13.5px] text-white/55 transition-colors hover:bg-white/[0.04] hover:text-white">
                        <span className="truncate">{g.title}</span><ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-50" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </nav>
          </div>
        </aside>

        {/* Content */}
        <main id={preview ? 'conteudo' : undefined} className="min-w-0">
          {preview && (
            <button type="button" onClick={openPalette} className="mb-6 flex w-full items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm lg:hidden">
              <Search size={17} /> Buscar na documentação
            </button>
          )}
          {/* Hero */}
          <section id={intro?.slug || 'introducao'} className="scroll-mt-28">
            <div className="grid items-center gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] px-3 py-1 text-xs font-medium text-emerald-200">
                  <Sparkles className="h-3.5 w-3.5" />Plataforma & API · documentação oficial
                </span>
                <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl 2xl:text-[56px]">
                  {preview ? <>Integre a <em>Dialogy.</em></> : (
                    <>Construa em cima do{' '}
                    <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent">Dialogy</span></>
                  )}
                </h1>
                {intro?.summary && <p className="mt-5 max-w-2xl text-lg leading-8 text-white/60">{intro.summary}</p>}
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a href="#primeiros-passos" className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-400 px-5 text-sm font-semibold text-[#03130d] shadow-[0_0_40px_-8px_rgba(52,211,153,0.8)] transition-all hover:bg-emerald-300">
                    <Zap className="h-4 w-4" />Primeira requisição em 5 min
                  </a>
                  <Link href={`${portal}/api`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.08]">
                    Referência interativa<ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <dl className="mt-10 grid max-w-xl grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-white/[0.02]">
                  {[
                    { label: 'Endpoints', value: totalEndpoints },
                    { label: 'Domínios da API', value: categories.length },
                    { label: 'Guias', value: articles.length },
                  ].map((stat) => (
                    <div key={stat.label} className="px-5 py-4">
                      <dt className="text-xs text-white/45">{stat.label}</dt>
                      <dd className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {heroSnippet && (
                <div className="relative hidden min-w-0 xl:block">
                  <div className="absolute -inset-6 rounded-[32px] bg-gradient-to-br from-emerald-400/20 via-transparent to-sky-400/20 blur-2xl" />
                  <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0a0d14]/95 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)]">
                    <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
                      <span className="h-3 w-3 rounded-full bg-[#ff5f57]/80" /><span className="h-3 w-3 rounded-full bg-[#febc2e]/80" /><span className="h-3 w-3 rounded-full bg-[#28c840]/80" />
                      <span className="ml-3 font-mono text-xs text-white/40">enviar-mensagem.sh</span>
                    </div>
                    <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-[1.75] text-white/75"><code>{heroSnippet}</code></pre>
                    <div className="flex items-center gap-2 border-t border-white/[0.06] bg-emerald-400/[0.05] px-4 py-2.5 font-mono text-[11.5px] text-emerald-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />Troque o token e cole no terminal
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-10 flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-gradient-to-r from-white/[0.04] to-transparent p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/10 text-emerald-300"><Globe className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="text-xs text-white/45">Base URL de produção</p>
                  <code className="block truncate font-mono text-sm text-white">{baseUrl}</code>
                </div>
              </div>
              <div className="flex items-center gap-2"><CopyInline value={baseUrl} /><span className="hidden items-center gap-1.5 rounded-md border border-white/10 px-2 py-1 text-xs text-white/50 sm:inline-flex"><KeyRound className="h-3.5 w-3.5" />Bearer Token</span></div>
            </div>

            {intro && <div className="mt-10"><DocArticleRenderer blocks={intro.content} /></div>}
          </section>

          <div className="mt-20 space-y-20">
            {otherGettingStarted.map((article) => {
              const meta = articleIcon(article.slug);
              return (
                <section key={article.slug} id={article.slug} className="scroll-mt-28">
                  <SectionHeading id={article.slug} eyebrow="Começando" title={article.title} summary={article.summary} icon={meta.icon} tone={meta.tone} />
                  <DocArticleRenderer blocks={article.content} />
                </section>
              );
            })}

            <div className="relative">
              <div className="mb-10 flex items-center gap-4">
                <span className="h-px flex-1 bg-gradient-to-r from-transparent to-white/10" />
                <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white/50"><FileCode2 className="h-3.5 w-3.5 text-emerald-300" />Referência da API · {totalEndpoints} endpoints</span>
                <span className="h-px flex-1 bg-gradient-to-l from-transparent to-white/10" />
              </div>
              <div className="space-y-20">
                {categories.map((category) => (
                  <section key={category.id} id={category.id} className="scroll-mt-28">
                    <SectionHeading
                      id={category.id}
                      eyebrow="Referência da API"
                      title={category.title}
                      summary={category.description}
                      icon={FileCode2}
                      tone="from-sky-400/25 to-sky-400/5 text-sky-300"
                      extra={<div className="mt-2 flex flex-wrap items-center gap-2"><span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs text-white/60">{category.badge}</span><span className="text-xs text-white/40">{category.endpoints.length} endpoints</span></div>}
                    />
                    <div className="space-y-3">
                      {category.endpoints.map((endpoint, idx) => <EndpointCard key={endpoint.id} endpoint={endpoint} defaultExpanded={idx === 0} />)}
                    </div>
                  </section>
                ))}
              </div>
            </div>

            {webhooksWidget.map((article) => {
              const meta = articleIcon(article.slug);
              return (
                <section key={article.slug} id={article.slug} className="scroll-mt-28">
                  <SectionHeading id={article.slug} eyebrow="Webhooks & Widget" title={article.title} summary={article.summary} icon={meta.icon} tone={meta.tone} />
                  <DocArticleRenderer blocks={article.content} />
                </section>
              );
            })}

            {guides.map((article) => (
              <section key={article.slug} id={article.slug} className="scroll-mt-28">
                <SectionHeading id={article.slug} eyebrow="Guias" title={article.title} summary={article.summary} icon={BookOpen} tone="from-violet-400/25 to-violet-400/5 text-violet-300" />
                <DocArticleRenderer blocks={article.content} />
              </section>
            ))}

            {/* Closing CTA */}
            <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-400/[0.12] via-white/[0.02] to-sky-400/[0.08] p-8 sm:p-10">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
              <div className="relative flex flex-wrap items-center justify-between gap-6">
                <div className="max-w-xl">
                  <h2 className="text-2xl font-semibold tracking-tight">Pronto para integrar?</h2>
                  <p className="mt-2 text-white/60">Teste os endpoints na referência interativa ou comece com um SDK pronto para sua linguagem.</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link href={`${portal}/api`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#05070b] transition-colors hover:bg-white/90">Abrir referência<ArrowRight className="h-4 w-4" /></Link>
                  <Link href={`${portal}/sdks`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10">Ver SDKs</Link>
                </div>
              </div>
            </section>

            {preview ? (
              <Link href="/support" className="inline-flex items-center gap-2 font-semibold">Falar com o suporte <ArrowUpRight size={18} /></Link>
            ) : <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-8 text-sm text-white/40">
              <p>© {new Date().getFullYear()} Dialogy · Documentação para desenvolvedores</p>
              <div className="flex gap-5">
                <Link href="/developer" className="hover:text-white">Developer Hub</Link>
                <Link href="/developer/community" className="hover:text-white">Comunidade</Link>
                <Link href="/support" className="hover:text-white">Suporte</Link>
              </div>
            </footer>}
          </div>
        </main>

        {/* On this page */}
        <aside className="hidden xl:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-10 [scrollbar-width:none]">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/35">Nesta página</p>
            <ul className="space-y-0.5 border-l border-white/[0.07]">
              {tocSections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={cx('-ml-px block border-l py-1 pl-3 text-[12.5px] leading-snug transition-colors', activeId === s.id || activeCategory?.id === s.id ? 'border-emerald-400 font-medium text-white' : 'border-transparent text-white/45 hover:text-white/80')}
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => document.getElementById(intro?.slug || 'introducao')?.scrollIntoView({ behavior: 'smooth' })} className="mt-6 flex items-center gap-1.5 text-xs text-white/40 hover:text-white">
              <ArrowRight className="h-3 w-3 -rotate-90" />Voltar ao topo
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
