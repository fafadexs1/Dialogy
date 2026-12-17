import type { Metadata } from 'next';
import Conversa from '@/components/landing/conversa';

export const metadata: Metadata = {
  title: 'Conversa boa vira venda',
};

export default function LandingPreview() {
  return <Conversa />;
}
