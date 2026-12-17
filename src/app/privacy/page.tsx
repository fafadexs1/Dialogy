import { buildPageMetadata } from '@/lib/seo/metadata';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { JsonLd, getBreadcrumbSchema } from '@/lib/seo/schema';
import { LegalPage } from '@/components/landing/conversa/legal';
import { Site } from '@/components/landing/conversa/site';

export async function generateMetadata() {
    return buildPageMetadata({ pathname: '/privacy' });
}

export default function PrivacyPolicyPage() {
    const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Política de Privacidade', path: '/privacy' },
    ]);

    return (
        <Site>
            <JsonLd id="privacy-breadcrumb-schema" data={breadcrumbSchema} />
            <StoredSeoJsonLd pathname="/privacy" />
            <LegalPage document="privacy" />
        </Site>
    );
}
