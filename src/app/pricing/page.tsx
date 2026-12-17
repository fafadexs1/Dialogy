import { connection } from 'next/server';
import { readBillingCatalog } from '@/services/billing/catalog';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { JsonLd, getBreadcrumbSchema, getFaqSchema, getSoftwareApplicationSchema } from '@/lib/seo/schema';

import Pricing, { pricingFaqs } from '@/components/landing/conversa/pricing';
import { Site } from '@/components/landing/conversa/site';

export async function generateMetadata() {
    return buildPageMetadata({ pathname: '/pricing' });
}

export default async function PricingPage() {
    await connection();
    const [softwareSchema, plans] = await Promise.all([
        getSoftwareApplicationSchema({
            path: '/pricing',
            description: 'Compare os planos da Dialogy para CRM conversacional e atendimento omnichannel com usuários ilimitados, limite por chats e teste grátis.',
        }),
        readBillingCatalog().catch((error: unknown) => {
            console.error('[Pricing] Falha ao consultar o catálogo de planos.', error);
            return null;
        }),
    ]);
    const faqSchema = getFaqSchema(pricingFaqs);
    const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Preços', path: '/pricing' },
    ]);

    return (
        <>
            <JsonLd id="pricing-software-application-schema" data={softwareSchema} />
            <JsonLd id="pricing-faq-schema" data={faqSchema} />
            <JsonLd id="pricing-breadcrumb-schema" data={breadcrumbSchema} />
            <StoredSeoJsonLd pathname="/pricing" />
            <Site>
                <Pricing plans={plans} />
            </Site>
        </>
    );
}
