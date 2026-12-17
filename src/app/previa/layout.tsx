import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Site } from '@/components/landing/conversa/site';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  return <Site>{children}</Site>;
}
