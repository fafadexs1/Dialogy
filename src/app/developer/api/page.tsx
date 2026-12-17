import ApiClient from './api-client';
import { catalog } from '@/components/landing/conversa/developer/catalog';
import s from '@/components/landing/conversa/developer/reference.module.css';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { buildPageMetadata } from '@/lib/seo/metadata';

export async function generateMetadata() {
  return buildPageMetadata({ pathname: '/developer/api' });
}

export default function Api() {
  return (
    <div className={`${s.reference} ${s.api}`}>
      <StoredSeoJsonLd pathname="/developer/api" />
      <ApiClient
        baseUrl={catalog.baseUrl}
        categories={catalog.categories}
        outboundWebhookArticle={catalog.articles.find(article => article.slug === 'webhooks-saida') ?? null}
      />
    </div>
  );
}
