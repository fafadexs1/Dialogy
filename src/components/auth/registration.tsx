'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { register } from '@/actions/auth';
import { RegisterForm } from './register-form';
import { safeNextPath } from './next-path';
import { REFERRAL_COOKIE_NAME, normalizeReferralCode } from '@/lib/referrals';

export function Registration({ redirectTo, referral }: {
  redirectTo?: string | null;
  referral?: string | null;
}) {
  const [registerState, registerAction, isRegisterPending] = useActionState(register, {
    success: false,
    message: null,
    user: null,
    requiresEmailConfirmation: false,
  });
  const router = useRouter();
  const redirectPath = safeNextPath(redirectTo);
  const referralCode = normalizeReferralCode(referral);

  useEffect(() => {
    if (registerState.success && !registerState.requiresEmailConfirmation) {
      router.push(redirectPath);
    }
  }, [registerState.success, registerState.requiresEmailConfirmation, router, redirectPath]);

  useEffect(() => {
    if (!referralCode) {
      return;
    }

    document.cookie = `${REFERRAL_COOKIE_NAME}=${referralCode}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
  }, [referralCode]);

  return (
    <>
      {registerState.message && (
        <div role={registerState.success ? 'status' : 'alert'} className={`mb-6 rounded-xl border p-4 text-sm leading-6 ${
          registerState.success
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-red-200 bg-red-50 text-red-700'
        }`}>
          {registerState.message}
        </div>
      )}
      {!registerState.requiresEmailConfirmation && (
        <RegisterForm
          onRegister={registerAction}
          pending={isRegisterPending}
          referralCode={referralCode}
          redirectTo={redirectTo}
        />
      )}
    </>
  );
}
