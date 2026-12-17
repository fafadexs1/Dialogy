'use client';

import { Lock } from 'lucide-react';
import { useI18n } from '@/i18n/i18n-provider';
import { ResetPasswordForm } from '@/components/auth/password-forms';

export default function ResetPasswordPage() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl shadow-lg p-6 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Definir nova senha")}</p>
            <h1 className="text-xl font-semibold">{t("Crie uma senha forte")}</h1>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          {t("Escolha uma nova senha para continuar usando sua conta.")}
        </p>

        <ResetPasswordForm />
      </div>
    </div>
  );
}
