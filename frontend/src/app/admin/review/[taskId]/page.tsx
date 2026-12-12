// src/app/admin/review/[taskId]/page.tsx
'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function ReviewTaskRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const taskId = String(params?.taskId || '');

  useEffect(() => {
    if (taskId) {
      router.replace(`/admin/jtbd?task=${encodeURIComponent(taskId)}`);
    } else {
      router.replace('/admin/jtbd');
    }
  }, [taskId, router]);

  return (
    <div className="flex h-[calc(100vh-80px)] items-center justify-center gap-3">
      <Loader2 className="w-6 h-6 animate-spin text-[var(--color-veronna-navy)]" />
      <span className="text-xs font-medium text-[var(--color-veronna-grafite)]/70">
        Abrindo demanda no Focus unificado...
      </span>
    </div>
  );
}
