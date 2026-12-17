'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useI18n } from '@/i18n/i18n-provider';
import { StarsBackground } from '@/components/landing/ui/StarsBackground';
import { ShootingStars } from '@/components/landing/ui/ShootingStars';
import Particles from '@/components/landing/ui/Particles';
import { ForgotPasswordForm } from '@/components/auth/password-forms';

export default function ForgotPasswordPage() {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#050507] text-gray-100 font-body selection:bg-brand-green/30 selection:text-white flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background Effects */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <StarsBackground />
        <ShootingStars />
        <Particles
          className="absolute inset-0"
          quantity={80}
          ease={80}
          color="#20E401"
          refresh
        />
      </div>

      <div className="w-full max-w-md relative z-10 px-6 py-12">
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-[#20E401]/20 via-brand-blue/20 to-brand-purple/20 rounded-2xl blur-lg opacity-50 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-[#0B0B10]/95 border border-white/10 rounded-2xl p-8 backdrop-blur-3xl shadow-2xl space-y-8">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.back()}
                className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all group/back"
                aria-label={t("Voltar")}
              >
                <ArrowLeft className="h-5 w-5 transition-transform group-hover/back:-translate-x-0.5" />
              </button>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-500 mb-1">{t("Recuperar acesso")}</p>
                <h1 className="text-xl font-bold text-white">{t("Esqueci minha senha")}</h1>
              </div>
            </div>

            <p className="text-sm text-gray-400 leading-relaxed">
              {t("Informe o e-mail da sua conta. Vamos enviar um link seguro para voce redefinir a senha.")}
            </p>

            <ForgotPasswordForm />

            <div className="text-center pt-2">
              <Link href="/login" className="text-sm text-gray-500 hover:text-brand-green transition-colors flex items-center justify-center gap-2 group/login">
                {t("Voltar para o login")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
