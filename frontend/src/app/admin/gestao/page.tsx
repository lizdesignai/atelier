// src/app/admin/gestao/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldAlert } from 'lucide-react';

/**
 * Ponto de entrada canônico de Gestão do Atelier.
 * Redireciona com segurança para os módulos modernos do Tessera:
 * - Direção (admin / gestor) -> /tessera/productivity (Inteligência & Economia Real)
 * - Equipe operacional (colaborador) -> /tessera/focus (Meu Focus Unificado)
 */
export default function GestaoPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/auth/me', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (cancelled) return;
        if (!data?.authenticated || !data?.user) {
          router.replace('/login');
          return;
        }

        const role = data.user.role;
        if (role === 'admin' || role === 'gestor') {
          router.replace('/tessera/productivity');
        } else if (role === 'colaborador') {
          router.replace('/tessera/focus');
        } else {
          router.replace('/');
        }
      })
      .catch(err => {
        if (!cancelled) {
          console.error('[GestaoPage] Erro de autenticação:', err);
          setError('Não foi possível autenticar o acesso.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (error) {
    return (
      <div className="flex h-screen flex-col items-center justify-center text-center gap-4 font-roboto">
        <ShieldAlert size={48} className="text-red-500" />
        <h2 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">Acesso Negado</h2>
        <p className="text-gray-500 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen items-center justify-center font-roboto">
      <div className="flex flex-col items-center gap-3">
        <Loader2 size={36} className="animate-spin text-[var(--color-atelier-terracota)]" />
        <span className="text-xs text-[var(--color-atelier-grafite)]/70 tracking-wider uppercase">
          Carregando Gestão &amp; Tessera...
        </span>
      </div>
    </div>
  );
}
