import { buildPageMetadata } from '@/lib/seo/metadata';
import { StoredSeoJsonLd } from '@/components/seo/stored-json-ld';
import { JsonLd, getBreadcrumbSchema } from '@/lib/seo/schema';
import { LegalText } from '@/components/landing/legal-text';

export async function generateMetadata() {
    return buildPageMetadata({ pathname: '/privacy' });
}

export default function PrivacyPolicyPage() {
    const breadcrumbSchema = getBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Política de Privacidade', path: '/privacy' },
    ]);

    return (
        <div className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
            <JsonLd id="privacy-breadcrumb-schema" data={breadcrumbSchema} />
            <StoredSeoJsonLd pathname="/privacy" />
            <div className="mx-auto max-w-4xl rounded-lg border border-border bg-card p-8 shadow-sm">
                <h1 className="mb-8 text-3xl font-bold text-foreground">Política de Privacidade</h1>

                <LegalText document="privacy" />
            </div>
        </div>
    );
}
