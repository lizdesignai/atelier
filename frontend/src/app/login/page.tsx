'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { LoginLogoMosaic } from '@/components/auth/LoginLogoMosaic';
import { ClerkErrorBoundary } from '@/components/auth/ClerkErrorBoundary';
import { ClerkLoginCard } from '@/components/auth/ClerkLoginCard';
import { LegacyEmailLoginCard } from '@/components/auth/LegacyEmailLoginCard';
import { useSafeClerk } from '@/components/auth/SafeClerkProvider';

export default function LoginPage() {
  const safeClerk = useSafeClerk();
  const [isSuccessState, setIsSuccessState] = useState(false);

  const handleSuccess = (destination: string) => {
    setIsSuccessState(true);
    setTimeout(() => {
      window.location.href = destination || '/agenda';
    }, 950);
  };

  return (
    <div className="relative w-full min-h-[100dvh] h-[100dvh] overflow-y-auto overscroll-contain bg-[var(--color-atelier-creme)] flex flex-col items-center justify-center py-8 px-0 font-roboto">
      <LoginLogoMosaic isSuccess={isSuccessState} />

      <AnimatePresence>
        {!isSuccessState && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -32, scale: 0.97, filter: 'blur(12px)' }}
            transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 my-auto w-full max-w-[440px] px-4 sm:px-5"
          >
            {safeClerk.enabled ? (
              <ClerkErrorBoundary>
                <ClerkLoginCard onSuccess={handleSuccess} />
              </ClerkErrorBoundary>
            ) : (
              <LegacyEmailLoginCard
                onSuccess={handleSuccess}
                expectedDomain={safeClerk.expectedDomain}
                actualHost={safeClerk.actualHost}
              />
            )}

            <div className="mt-6 flex justify-center items-center gap-2 text-[10px] font-roboto uppercase tracking-[0.22em] font-bold text-[var(--color-atelier-grafite)]/40">
              <ShieldCheck size={13} />
              Acesso Seguro · Studio Veronna
            </div>
            <div className="mt-2.5 flex justify-center items-center gap-3 text-[11px] font-roboto text-[var(--color-atelier-grafite)]/50">
              <Link href="/termos" className="hover:text-[var(--color-atelier-terracota)] underline underline-offset-4 transition-colors">
                Termos de Uso
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/privacidade" className="hover:text-[var(--color-atelier-terracota)] underline underline-offset-4 transition-colors">
                Política de Privacidade
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
