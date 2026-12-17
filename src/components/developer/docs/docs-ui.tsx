'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Info,
  KeyRound,
  Lightbulb,
  Search,
} from 'lucide-react';

import { DeveloperBrand } from '@/components/developer/developer-brand';

import { AUTH_SCHEME_LABELS } from './auth-labels';
import type { ApiCodeExample, ApiEndpointDoc, DocArticleBlock, HttpMethod } from './types';

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ */
/* Navbar                                                              */
/* ------------------------------------------------------------------ */

type DocsSection = 'docs' | 'api' | 'sdks' | 'hub' | 'community';

export function DocsNavbar({
  active = 'docs',
  onSearch,
  extra,
}: {
  active?: DocsSection;
  onSearch?: () => void;
  extra?: ReactNode;
}) {
  const links: Array<{ id: DocsSection; href: string; label: string }> = [
    { id: 'hub', href: '/developer', label: 'Developer Hub' },
    { id: 'docs', href: '/developer/docs', label: 'Documentação' },
    { id: 'api', href: '/developer/api', label: 'Referência da API' },
    { id: 'sdks', href: '/developer/sdks', label: 'SDKs' },
    { id: 'community', href: '/developer/community', label: 'Comunidade' },
  ];

  return (
    <nav className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#05070b]/75 backdrop-blur-xl supports-[backdrop-filter]:bg-[#05070b]/60">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent" />
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-8">
          <DeveloperBrand />
          <div className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <Link
                key={link.id}
                href={link.href}
                aria-current={active === link.id ? 'page' : undefined}
                className={cx(
                  'relative rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  active === link.id ? 'text-white' : 'text-white/55 hover:text-white'
                )}
              >
                {link.label}
                {active === link.id && <span className="absolute inset-x-3 -bottom-[17px] h-0.5 rounded-full bg-emerald-400" />}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {extra}
          {onSearch && (
            <button
              type="button"
              onClick={onSearch}
              className="group flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-sm text-white/50 transition-colors hover:border-white/20 hover:text-white/80 sm:w-64"
            >
              <Search className="h-4 w-4" />
              <span className="hidden flex-1 truncate whitespace-nowrap text-left sm:inline">Buscar na documentação…</span>
              <kbd className="hidden rounded border border-white/10 bg-white/5 px-1.5 font-mono text-[10px] text-white/45 sm:inline">Ctrl K</kbd>
            </button>
          )}
          <Link
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 text-sm font-semibold text-[#03130d] shadow-[0_0_24px_-6px_rgba(52,211,153,0.7)] transition-all hover:bg-emerald-300"
          >
            Dashboard <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

const METHOD_COLORS: Record<HttpMethod, { badge: string; bar: string }> = {
  GET: { badge: 'border-sky-400/30 bg-sky-400/10 text-sky-300', bar: 'bg-sky-400' },
  POST: { badge: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300', bar: 'bg-emerald-400' },
  PUT: { badge: 'border-amber-400/30 bg-amber-400/10 text-amber-300', bar: 'bg-amber-400' },
  PATCH: { badge: 'border-orange-400/30 bg-orange-400/10 text-orange-300', bar: 'bg-orange-400' },
  DELETE: { badge: 'border-rose-400/30 bg-rose-400/10 text-rose-300', bar: 'bg-rose-400' },
  ANY: { badge: 'border-violet-400/30 bg-violet-400/10 text-violet-300', bar: 'bg-violet-400' },
};

export function MethodBadge({ method, size = 'md' }: { method: HttpMethod; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-md border font-mono font-bold tracking-wide',
        size === 'sm' ? 'min-w-[42px] px-1 py-px text-[9px]' : 'min-w-[58px] px-2 py-0.5 text-[11px]',
        METHOD_COLORS[method].badge
      )}
    >
      {method}
    </span>
  );
}

export function StatusBadge({ status }: { status: number }) {
  const color =
    status >= 200 && status < 300
      ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
      : status >= 400 && status < 500
        ? 'border-amber-400/30 bg-amber-400/10 text-amber-300'
        : 'border-rose-400/30 bg-rose-400/10 text-rose-300';

  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold', color)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

/** Renders an endpoint path with `{param}` / `:param` segments highlighted. */
export function EndpointPath({ path, className }: { path: string; className?: string }) {
  const parts = path.split(/(\{[^}]+\}|:[a-zA-Z_]+)/g);
  return (
    <code className={cx('break-all font-mono', className)}>
      {parts.map((part, i) =>
        /^(\{[^}]+\}|:[a-zA-Z_]+)$/.test(part) ? (
          <span key={i} className="rounded bg-amber-400/10 px-0.5 text-amber-300">{part}</span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </code>
  );
}

/* ------------------------------------------------------------------ */
/* Code                                                                */
/* ------------------------------------------------------------------ */

const TOKEN_RE =
  /((?:^|(?<=\s))(?:\/\/|#)[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|((?<![\w.-])-?\d+(?:\.\d+)?\b)|(\b(?:true|false|null|undefined|const|let|var|await|async|function|return|import|from|export|new|if|else|curl|fetch|require|def|print|class)\b)|((?<![\w-])--?[a-zA-Z][\w-]*)|(\b(?:GET|POST|PUT|PATCH|DELETE)\b)/g;

function highlight(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((match = TOKEN_RE.exec(code))) {
    if (match.index > last) out.push(code.slice(last, match.index));
    const [text, comment, str, num, keyword, flag, method] = match;
    let cls = '';
    if (comment) cls = 'text-white/35 italic';
    else if (str) {
      const after = code.slice(match.index + text.length).match(/^\s*:/);
      cls = after ? 'text-sky-300' : 'text-emerald-300';
    } else if (num) cls = 'text-amber-300';
    else if (keyword) cls = 'text-violet-300';
    else if (flag) cls = 'text-pink-300';
    else if (method) cls = 'text-orange-300 font-semibold';
    out.push(<span key={match.index} className={cls}>{text}</span>);
    last = match.index + text.length;
    if (text.length === 0) TOKEN_RE.lastIndex++;
  }
  if (last < code.length) out.push(code.slice(last));
  return out;
}

function languageOf(label?: string, language?: string) {
  const source = `${language || ''} ${label || ''}`.toLowerCase();
  if (source.includes('json')) return 'json';
  if (source.includes('curl') || source.includes('bash') || source.includes('shell')) return 'bash';
  if (source.includes('python')) return 'python';
  if (source.includes('node') || source.includes('javascript') || source.includes('js') || source.includes('fetch')) return 'js';
  if (source.includes('html')) return 'html';
  return 'code';
}

export function CodeBlock({
  code,
  label,
  tabs,
  compact = false,
}: {
  code?: string;
  label?: string;
  tabs?: ApiCodeExample[];
  compact?: boolean;
}) {
  const [activeTab, setActiveTab] = useState(0);
  const [copied, setCopied] = useState(false);

  const hasTabs = Boolean(tabs && tabs.length > 0);
  const current = hasTabs ? tabs![Math.min(activeTab, tabs!.length - 1)] : undefined;
  const currentCode = (hasTabs ? current?.code : code) ?? '';
  const currentLabel = hasTabs ? current?.label : label;
  const lang = languageOf(currentLabel, current?.language);
  const lines = currentCode.replace(/\n$/, '').split('\n');

  const handleCopy = () => {
    void navigator.clipboard.writeText(currentCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="group/code relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a0d14] shadow-[0_12px_40px_-20px_rgba(0,0,0,0.8)]">
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] bg-white/[0.02] px-3 py-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/10" />
          </span>
          {hasTabs ? (
            <div className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]">
              {tabs!.map((tab, index) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() => setActiveTab(index)}
                  className={cx(
                    'shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                    activeTab === index ? 'bg-white/[0.08] text-white' : 'text-white/45 hover:text-white/80'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="truncate font-mono text-xs text-white/45">{currentLabel || 'code'}</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden rounded bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] uppercase text-white/35 sm:inline">{lang}</span>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copiar código"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            {copied ? <><Check className="h-3.5 w-3.5 text-emerald-400" /><span className="text-emerald-300">Copiado</span></> : <><Copy className="h-3.5 w-3.5" /><span>Copiar</span></>}
          </button>
        </div>
      </div>
      <div className={cx('overflow-auto', compact ? 'max-h-72' : 'max-h-[520px]')}>
        <pre className="py-3.5 font-mono text-[12.5px] leading-[1.7] text-white/80">
          <code className="table w-full">
            {lines.map((line, i) => (
              <span key={i} className="table-row">
                <span className="table-cell w-10 select-none pr-4 text-right text-white/20">{i + 1}</span>
                <span className="table-cell whitespace-pre pr-4">{highlight(line)}{line === '' ? ' ' : ''}</span>
              </span>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Callouts                                                            */
/* ------------------------------------------------------------------ */

export function Callout({ type = 'info', children }: { type?: 'info' | 'warning' | 'tip'; children: ReactNode }) {
  const styles = {
    info: { box: 'border-sky-400/20 bg-sky-400/[0.06]', icon: Info, iconCls: 'text-sky-300', title: 'Observação' },
    warning: { box: 'border-amber-400/25 bg-amber-400/[0.06]', icon: AlertTriangle, iconCls: 'text-amber-300', title: 'Atenção' },
    tip: { box: 'border-emerald-400/20 bg-emerald-400/[0.06]', icon: Lightbulb, iconCls: 'text-emerald-300', title: 'Dica' },
  }[type];
  const Icon = styles.icon;
  return (
    <div className={cx('flex items-start gap-3 rounded-xl border p-4 text-sm', styles.box)}>
      <span className={cx('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/5', styles.iconCls)}><Icon className="h-3.5 w-3.5" /></span>
      <div className="min-w-0">
        <p className={cx('text-xs font-semibold uppercase tracking-wider', styles.iconCls)}>{styles.title}</p>
        <div className="mt-1 leading-relaxed text-white/70">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Endpoint                                                            */
/* ------------------------------------------------------------------ */

export const OPEN_ENDPOINT_EVENT = 'dialogy-docs:open-endpoint';

const PARAM_LOCATION: Record<string, string> = { header: 'Header', path: 'Path', query: 'Query', body: 'Body' };

export function EndpointCard({
  endpoint,
  defaultExpanded = false,
}: {
  endpoint: ApiEndpointDoc;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [responseIndex, setResponseIndex] = useState(0);

  // The search palette asks a specific endpoint to open itself.
  useEffect(() => {
    const onOpen = (event: Event) => {
      if ((event as CustomEvent<string>).detail === endpoint.id) setExpanded(true);
    };
    window.addEventListener(OPEN_ENDPOINT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_ENDPOINT_EVENT, onOpen);
  }, [endpoint.id]);
  const [pathCopied, setPathCopied] = useState(false);
  const authInfo = AUTH_SCHEME_LABELS[endpoint.auth];
  const response = endpoint.responses[Math.min(responseIndex, endpoint.responses.length - 1)];

  const copyPath = (event: React.MouseEvent) => {
    event.stopPropagation();
    void navigator.clipboard.writeText(endpoint.path);
    setPathCopied(true);
    setTimeout(() => setPathCopied(false), 1500);
  };

  return (
    <article
      id={endpoint.id}
      className={cx(
        'group/endpoint relative scroll-mt-28 overflow-hidden rounded-2xl border bg-white/[0.02] transition-all',
        expanded ? 'border-white/[0.12] shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]' : 'border-white/[0.07] hover:border-white/[0.14] hover:bg-white/[0.03]'
      )}
    >
      <span className={cx('absolute inset-y-0 left-0 w-[3px] opacity-70', METHOD_COLORS[endpoint.method].bar)} />
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left sm:px-6"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <MethodBadge method={endpoint.method} />
            <EndpointPath path={endpoint.path} className="text-[13.5px] font-medium text-white" />
            <span
              role="button"
              tabIndex={-1}
              onClick={copyPath}
              className="rounded p-1 text-white/30 opacity-0 transition-opacity hover:bg-white/5 hover:text-white group-hover/endpoint:opacity-100"
              aria-label="Copiar caminho"
            >
              {pathCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            </span>
            {endpoint.deprecated && (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">Obsoleto</span>
            )}
          </div>
          <h3 className="mt-2 text-[15px] font-semibold text-white">{endpoint.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-white/55">{endpoint.summary}</p>
        </div>
        <span className={cx('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/50 transition-transform', expanded && 'rotate-180 text-white')}>
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.06] bg-black/20">
          <div className="grid gap-0 xl:grid-cols-2">
            {/* Left: contract */}
            <div className="space-y-6 p-5 sm:p-6">
              {endpoint.deprecated && <Callout type="warning">{endpoint.deprecatedNote || 'Este endpoint está obsoleto e será descontinuado.'}</Callout>}

              <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-emerald-400/10 text-emerald-300"><KeyRound className="h-3.5 w-3.5" /></span>
                <div className="min-w-0 text-xs">
                  <p className="font-semibold text-white">{authInfo.label}</p>
                  <p className="mt-0.5 break-words text-white/55">{endpoint.authNote || authInfo.description}</p>
                </div>
              </div>

              {endpoint.params && endpoint.params.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">Parâmetros</h4>
                  <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08]">
                    {endpoint.params.map((param) => (
                      <li key={`${param.in}-${param.name}`} className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="font-mono text-[13px] font-semibold text-white">{param.name}</code>
                          <span className="font-mono text-[11px] text-white/40">{param.type}</span>
                          <span className="rounded bg-white/[0.05] px-1.5 py-px text-[10px] font-medium text-white/50">{PARAM_LOCATION[param.in] || param.in}</span>
                          {param.required ? (
                            <span className="rounded bg-rose-400/10 px-1.5 py-px text-[10px] font-semibold text-rose-300">obrigatório</span>
                          ) : (
                            <span className="text-[10px] text-white/30">opcional</span>
                          )}
                        </div>
                        <p className="mt-1 text-[13px] leading-relaxed text-white/55">{param.description}</p>
                        {param.example && <p className="mt-1 font-mono text-[11px] text-white/35">Ex.: {param.example}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {endpoint.notes && endpoint.notes.length > 0 && (
                <div className="space-y-2.5">
                  {endpoint.notes.map((note, idx) => <Callout key={idx} type={note.type}>{note.text}</Callout>)}
                </div>
              )}
            </div>

            {/* Right: code */}
            <div className="space-y-5 border-t border-white/[0.06] p-5 sm:p-6 xl:border-l xl:border-t-0">
              {endpoint.examples.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/40">Requisição</h4>
                  <CodeBlock tabs={endpoint.examples} compact />
                </div>
              )}
              {endpoint.responses.length > 0 && response && (
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-white/40">Resposta</h4>
                    <div className="flex flex-wrap gap-1">
                      {endpoint.responses.map((res, idx) => (
                        <button
                          key={`${res.status}-${res.label}`}
                          type="button"
                          onClick={() => setResponseIndex(idx)}
                          className={cx('rounded-md px-1 py-0.5 transition-opacity', idx === responseIndex ? 'opacity-100 ring-1 ring-white/15' : 'opacity-50 hover:opacity-90')}
                          title={res.label}
                        >
                          <StatusBadge status={res.status} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mb-2 text-xs text-white/55"><span className="font-medium text-white/80">{response.label}</span> · {response.description}</p>
                  {response.body ? <CodeBlock label="application/json" code={response.body} compact /> : <p className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-xs text-white/40">Sem corpo de resposta.</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Articles                                                            */
/* ------------------------------------------------------------------ */

export function DocArticleRenderer({ blocks }: { blocks: DocArticleBlock[] }) {
  return (
    <div className="space-y-6">
      {blocks.map((block, index) => {
        if (block.type === 'paragraph') {
          return <p key={index} className="text-[15px] leading-7 text-white/65">{block.text}</p>;
        }

        if (block.type === 'code') {
          return <CodeBlock key={index} label={block.label} code={block.code} />;
        }

        if (block.type === 'cards') {
          return (
            <div key={index} className="grid gap-4 md:grid-cols-2">
              {block.items.map((item) => {
                const body = (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="flex items-center justify-between gap-2 font-semibold text-white">
                        {item.title}
                        {item.href && <ArrowRight className="h-4 w-4 shrink-0 text-white/30 transition-all group-hover/card:translate-x-0.5 group-hover/card:text-emerald-300" />}
                      </h3>
                      <p className="text-sm leading-relaxed text-white/55">{item.description}</p>
                    </div>
                    {item.code && <CodeBlock label={item.codeLabel} code={item.code} compact />}
                    {item.href && <span className="text-xs font-medium text-emerald-300">{item.linkLabel || 'Acessar'}</span>}
                  </>
                );
                const className = 'group/card relative flex flex-col justify-between gap-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 transition-all';
                return item.href ? (
                  <a key={item.title} href={item.href} className={cx(className, 'hover:-translate-y-0.5 hover:border-emerald-400/30 hover:bg-white/[0.04]')}>{body}</a>
                ) : (
                  <div key={item.title} className={className}>{body}</div>
                );
              })}
            </div>
          );
        }

        if (block.type === 'steps') {
          return (
            <ol key={index} className="relative space-y-0">
              {block.items.map((item, i) => (
                <li key={item.step} className="relative flex gap-5 pb-8 last:pb-0">
                  {i < block.items.length - 1 && <span className="absolute left-[17px] top-10 h-[calc(100%-32px)] w-px bg-gradient-to-b from-emerald-400/40 to-white/[0.06]" />}
                  <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-400/40 bg-[#05070b] font-mono text-xs font-bold text-emerald-300 shadow-[0_0_20px_-6px_rgba(52,211,153,0.6)]">
                    {String(item.step).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 pt-1.5">
                    <h3 className="font-semibold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-white/55">{item.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'table') {
          return (
            <div key={index} className="overflow-x-auto rounded-2xl border border-white/[0.08]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-xs uppercase tracking-wider text-white/45">
                  <tr>{block.columns.map((col) => <th key={col} className="px-4 py-3 font-semibold">{col}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-white/60">
                  {block.rows.map((row, rowIdx) => (
                    <tr key={rowIdx} className="transition-colors hover:bg-white/[0.02]">
                      {row.map((cell, cellIdx) => {
                        if (cellIdx === 0 && block.highlightFirstColumn === 'status') {
                          const match = cell.match(/^(\d{3})\s*(.*)$/);
                          if (match) {
                            return (
                              <td key={cellIdx} className="whitespace-nowrap px-4 py-3">
                                <StatusBadge status={Number(match[1])} />
                                <span className="ml-2 font-medium text-white">{match[2]}</span>
                              </td>
                            );
                          }
                        }
                        if (cellIdx === 1 && block.highlightFirstColumn === 'mono') {
                          return <td key={cellIdx} className="px-4 py-3 font-mono text-xs text-sky-300">{cell}</td>;
                        }
                        return <td key={cellIdx} className={cx('px-4 py-3 leading-relaxed', cellIdx === 0 && 'font-medium text-white')}>{cell}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'list') {
          return (
            <div key={index} className="overflow-hidden rounded-2xl border border-white/[0.08]">
              <p className="border-b border-white/[0.06] bg-white/[0.03] px-4 py-3 text-sm font-semibold text-white">{block.title}</p>
              <ul className="divide-y divide-white/[0.06]">
                {block.items.map((item) => (
                  <li key={item.label} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:gap-4">
                    <code className="shrink-0 font-mono text-[13px] text-emerald-300 sm:w-56">{item.label}</code>
                    <span className="leading-relaxed text-white/55">{item.description}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }

        if (block.type === 'guide_links') {
          return (
            <div key={index} className="grid gap-4 sm:grid-cols-2">
              {block.items.map((guide) => (
                <Link
                  key={guide.href}
                  href={guide.href}
                  className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.04] to-transparent p-5 transition-all hover:-translate-y-0.5 hover:border-emerald-400/30"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-400/10 opacity-0 blur-2xl transition-opacity group-hover:opacity-100" />
                  <div className="relative mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-white">{guide.title}</h3>
                    <ArrowRight className="h-4 w-4 text-emerald-300 transition-transform group-hover:translate-x-1" />
                  </div>
                  <p className="relative text-sm leading-relaxed text-white/55">{guide.description}</p>
                </Link>
              ))}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
