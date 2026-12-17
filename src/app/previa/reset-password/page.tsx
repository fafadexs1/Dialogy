import { ResetPasswordForm } from '@/components/auth/password-forms';
import { Account } from '@/components/landing/conversa/account';

export const metadata = { title: 'Redefinir senha' };

export default function ResetPasswordPreview() {
  return (
    <Account screen="reset" alternateHref="/previa/login">
      <ResetPasswordForm loginHref="/previa/login" recoveryHref="/previa/forgot-password" />
    </Account>
  );
}
