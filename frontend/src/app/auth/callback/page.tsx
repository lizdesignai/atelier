'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';

export default function ClerkCallbackPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      router.replace('/sign-in');
      return;
    }

    fetch('/api/auth/clerk/session', { method: 'POST', credentials: 'include' })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || 'Não foi possível preparar seu acesso.');
        window.location.replace(body.redirectUrl || '/');
      })
      .catch((cause) => setError(cause.message));
  }, [isLoaded, isSignedIn, router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--color-atelier-creme)] p-6 text-center">
      <div className="max-w-md rounded-3xl bg-white p-8 shadow-xl">
        <h1 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">Preparando seu espaço</h1>
        <p className="mt-3 text-sm text-[var(--color-atelier-grafite)]/70">
          {error || 'Estamos vinculando sua conta com segurança.'}
        </p>
        {error && <a className="mt-6 inline-block text-sm font-bold text-[var(--color-atelier-terracota)]" href="/login">Voltar ao login</a>}
      </div>
    </main>
  );
}
