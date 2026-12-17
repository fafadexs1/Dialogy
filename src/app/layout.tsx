import './globals.css';

import type { Metadata, Viewport } from 'next';

import { getServerLocale } from '@/i18n/server';
import { I18nProvider } from '@/i18n/i18n-provider';
import { buildRootMetadata } from '@/lib/seo/metadata';
import { JsonLd, getOrganizationSchema, getWebSiteSchema } from '@/lib/seo/schema';
import { PwaInstallPrompt } from '@/components/pwa/install-prompt';
import { ServiceWorkerRegistration } from '@/components/pwa/service-worker-registration';

// The local design preview can run without the production SEO database.
const previewOnly = process.env.NODE_ENV === 'development' && process.env.DIALOGY_PREVIEW === '1';

export async function generateMetadata(): Promise<Metadata> {
  if (previewOnly) return {
    title: { default: 'Dialogy', template: '%s | Dialogy' },
    robots: { index: false, follow: false },
  };
  return buildRootMetadata();
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();
  const [organizationSchema, websiteSchema] = previewOnly ? [] : await Promise.all([
    getOrganizationSchema(),
    getWebSiteSchema(),
  ]);

  return (
    <html lang={locale} className="h-full" data-scroll-behavior={previewOnly ? 'smooth' : undefined} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Source+Code+Pro&display=swap" rel="stylesheet" />
      </head>
      <body className="h-full font-body antialiased" suppressHydrationWarning>
        <ServiceWorkerRegistration />
        <PwaInstallPrompt />
        {organizationSchema && <JsonLd id="dialogy-organization-schema" data={organizationSchema} />}
        {websiteSchema && <JsonLd id="dialogy-website-schema" data={websiteSchema} />}
        <I18nProvider initialLocale={locale}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
