import { withNext } from '@/components/auth/next-path';
import { Registration } from '@/components/auth/registration';
import { Account } from '@/components/landing/conversa/account';
import { Toaster } from '@/components/ui/toaster';

export const metadata = { title: 'Criar conta' };

export default async function RegisterPreview({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; ref?: string | string[] }>;
}) {
  const query = await searchParams;
  const next = Array.isArray(query.next) ? query.next[0] : query.next;
  const referral = Array.isArray(query.ref) ? query.ref[0] : query.ref;
  return (
    <Account screen="register" alternateHref={withNext('/previa/login', next)}>
      <Registration redirectTo={next} referral={referral} />
      <Toaster />
    </Account>
  );
}
