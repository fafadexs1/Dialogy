'use client';

import { useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { withNext } from '@/components/auth/next-path';
import { Registration } from '@/components/auth/registration';

export default function RegisterPage() {
  const query = useSearchParams();
  const next = query.get('next');
  return (
    <AuthShell mode="register" alternateHref={withNext('/login', next)}>
      <Registration redirectTo={next} referral={query.get('ref')} />
    </AuthShell>
  );
}
