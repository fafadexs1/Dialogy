import { AuthShell } from '@/components/auth/auth-shell';
import { LoginContent, type LoginParams } from '@/components/auth/login-content';
import { withNext } from '@/components/auth/next-path';

export default async function LoginPage({ searchParams }: { searchParams: Promise<LoginParams> }) {
  const query = await searchParams;
  return (
    <AuthShell mode="login" alternateHref={withNext('/register', query.next)}>
      <LoginContent query={query} />
    </AuthShell>
  );
}
