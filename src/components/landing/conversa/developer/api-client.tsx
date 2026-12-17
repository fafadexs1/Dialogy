'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';

import {
  DocArticleRenderer,
  EndpointCard,
} from '@/components/developer/docs/docs-ui';
import type { ApiCategoryDoc, DeveloperDocArticle } from '@/components/developer/docs/types';

export default function ApiClient({
  baseUrl,
  categories,
  outboundWebhookArticle,
}: {
  baseUrl: string;
  categories: ApiCategoryDoc[];
  outboundWebhookArticle: DeveloperDocArticle | null;
}) {
  const docs = '/previa/developer/docs';
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const normalizedQuery = query.trim().toLowerCase();

  const visibleCategories = useMemo(() => {
    return categories
      .filter((cat) => selectedCategory === 'all' || cat.id === selectedCategory)
      .map((cat) => {
        if (!normalizedQuery) return cat;
        const matched = cat.endpoints.filter(
          (ep) =>
            ep.title.toLowerCase().includes(normalizedQuery) ||
            ep.path.toLowerCase().includes(normalizedQuery) ||
            ep.summary.toLowerCase().includes(normalizedQuery) ||
            ep.method.toLowerCase().includes(normalizedQuery) ||
            (ep.tags || []).some((tag) => tag.toLowerCase().includes(normalizedQuery))
        );
        return { ...cat, endpoints: matched };
      })
      .filter((cat) => cat.endpoints.length > 0);
  }, [categories, normalizedQuery, selectedCategory]);

  const totalCount = useMemo(
    () => categories.reduce((sum, cat) => sum + cat.endpoints.length, 0),
    [categories]
  );

  return (
    <div>
      <div className="mx-auto flex max-w-7xl flex-col gap-12 px-6 py-12 md:flex-row">
        <aside className="h-fit w-full shrink-0 space-y-6 md:sticky md:top-24 md:w-64">
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/40">
              Recursos ({totalCount})
            </h3>
            <select aria-label="Filtrar por recurso" className="md:hidden"
                value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)}>
                <option value="all">Todos os recursos</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>{category.title} ({category.endpoints.length})</option>
                ))}
            </select>
            <div className="hidden space-y-1 md:block">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-emerald-600/15 font-medium text-emerald-300'
                    : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span>Todos os recursos</span>
                <span className="font-mono text-xs">{totalCount}</span>
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setSelectedCategory(category.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    selectedCategory === category.id
                      ? 'bg-emerald-600/15 font-medium text-emerald-300'
                      : 'text-white/60 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="truncate">{category.title}</span>
                  <span className="ml-2 font-mono text-xs">{category.endpoints.length}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-5 text-sm">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/40">
              Links Rápidos
            </h3>
            <a
              href="#webhooks"
              className="block rounded-lg px-3 py-1.5 text-white/60 transition-colors hover:bg-white/5 hover:text-white"
            >
              Payload de Webhooks
            </a>
            <Link
              href={`${docs}#autenticacao`}
              className="block rounded-lg px-3 py-1.5 text-white/60 transition-colors hover:bg-white/5 hover:text-white"
            >
              Guia de Autenticação
            </Link>
            <Link
              href={`${docs}#codigos-de-erro`}
              className="block rounded-lg px-3 py-1.5 text-white/60 transition-colors hover:bg-white/5 hover:text-white"
            >
              Códigos HTTP & Limites
            </Link>
          </div>
        </aside>

        <main id="conteudo" className="min-w-0 flex-1 space-y-12">
          <div>
            <h1 className="mb-4 text-4xl font-bold">Referência da <em>API.</em></h1>
            <p className="mb-6 text-lg leading-relaxed text-white/60">
              Referência REST completa da plataforma Dialogy. Todas as respostas utilizam JSON e
              códigos HTTP padrão.
            </p>

            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
                <strong>Base URL:</strong>{' '}
                <code className="font-mono text-white">{baseUrl}</code>
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar endpoint ou rota..."
                  aria-label="Filtrar endpoint ou rota"
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-9 pr-8 text-sm text-white placeholder:text-white/35 focus:border-emerald-500/50 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Limpar filtro"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {visibleCategories.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center text-white/60">
              Nenhum endpoint corresponde ao filtro aplicado.
            </div>
          ) : (
            visibleCategories.map((category) => (
              <section key={category.id} id={category.id} className="scroll-mt-24 space-y-4">
                <div className="border-b border-white/10 pb-3">
                  <div className="mb-1 flex items-center gap-3">
                    <h2 className="text-2xl font-bold">{category.title}</h2>
                    <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-white/60">
                      {category.badge}
                    </span>
                  </div>
                  <p className="text-sm text-white/60">{category.description}</p>
                </div>

                <div className="space-y-4">
                  {category.endpoints.map((endpoint, idx) => (
                    <EndpointCard
                      key={endpoint.id}
                      endpoint={endpoint}
                      defaultExpanded={Boolean(normalizedQuery) || idx === 0}
                    />
                  ))}
                </div>
              </section>
            ))
          )}

          {outboundWebhookArticle && (
            <section id="webhooks" className="scroll-mt-24 space-y-4 border-t border-white/10 pt-10">
              <h2 className="text-2xl font-bold">{outboundWebhookArticle.title}</h2>
              {outboundWebhookArticle.summary && (
                <p className="text-sm leading-relaxed text-white/60">
                  {outboundWebhookArticle.summary}{' '}
                  <Link href={`${docs}#webhooks-entrada`} className="text-emerald-400 hover:underline">
                    Ver webhooks de entrada
                  </Link>
                  .
                </p>
              )}
              <DocArticleRenderer blocks={outboundWebhookArticle.content} />
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
