import { buildPageMetadata } from '@/lib/seo/metadata';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { JsonLd, getBreadcrumbSchema } from '@/lib/seo/schema';
import { LegalPage } from '@/components/landing/conversa/legal';
import { Site } from '@/components/landing/conversa/site';

export async function generateMetadata() {
    return buildPageMetadata({ pathname: '/terms' });
}

export default function TermsOfUsePage() {
    const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Termos de Uso', path: '/terms' },
    ]);

    return (
        <Site>
            <JsonLd id="terms-breadcrumb-schema" data={breadcrumbSchema} />
            <StoredSeoJsonLd pathname="/terms" />
            <LegalPage document="terms" />
        </Site>
    );
}
