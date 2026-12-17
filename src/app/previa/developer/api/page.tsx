import ApiClient from '@/components/landing/conversa/developer/api-client';
import { catalog } from '@/components/landing/conversa/developer/catalog';
import s from '@/components/landing/conversa/developer/reference.module.css';

export const metadata = { title: 'Referência da API' };

export default function Api() {
  return (
    <div className={`${s.reference} ${s.api}`}>
      <ApiClient
        baseUrl={catalog.baseUrl}
        categories={catalog.categories}
        outboundWebhookArticle={catalog.articles.find(article => article.slug === 'webhooks-saida') ?? null}
      />
    </div>
  );
}
