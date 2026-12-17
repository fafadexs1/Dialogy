import { buildPageMetadata } from '@/lib/seo/metadata';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { JsonLd, getBreadcrumbSchema } from '@/lib/seo/schema';
import { LegalText } from '@/components/landing/legal-text';

export async function generateMetadata() {
    return buildPageMetadata({ pathname: '/terms' });
}

export default function TermsOfUsePage() {
    const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Termos de Uso', path: '/terms' },
    ]);

    return (
        <div className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
            <JsonLd id="terms-breadcrumb-schema" data={breadcrumbSchema} />
            <StoredSeoJsonLd pathname="/terms" />
            <div className="mx-auto max-w-4xl rounded-lg border border-border bg-card p-8 shadow-sm">
                <h1 className="mb-8 text-3xl font-bold text-foreground">Termos de Uso</h1>

                <LegalText document="terms" />
            </div>
        </div>
    );
}
