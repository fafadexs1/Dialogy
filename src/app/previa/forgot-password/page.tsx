import { ForgotPasswordForm } from '@/components/auth/password-forms';
import { Account } from '@/components/landing/conversa/account';

export const metadata = { title: 'Recuperar acesso' };

export default function ForgotPasswordPreview() {
  return (
    <Account screen="forgot" alternateHref="/previa/login">
      <ForgotPasswordForm resetHref="/previa/reset-password" submitLabel="Enviar link de redefinição" />
    </Account>
  );
}
