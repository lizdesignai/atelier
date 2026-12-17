// src/components/auth/SafeClerkProvider.tsx
'use client';

import React, { createContext, useContext } from 'react';
import { ClerkProvider, useClerk } from '@clerk/nextjs';
import type { ClerkServerReadinessReason } from '@/lib/identity/clerkOriginGuard';

export interface SafeClerkContextValue {
  enabled: boolean;
  expectedDomain: string | null;
  actualHost: string | null;
  disabledReason: ClerkServerReadinessReason | null;
  signOut: () => Promise<void>;
}

const SafeClerkContext = createContext<SafeClerkContextValue>({
  enabled: false,
  expectedDomain: null,
  actualHost: null,
  disabledReason: null,
  signOut: async () => {},
});

export function useSafeClerk(): SafeClerkContextValue {
  return useContext(SafeClerkContext);
}

function ClerkSignOutBridge({
  expectedDomain,
  actualHost,
  disabledReason,
  children,
}: {
  expectedDomain: string | null;
  actualHost: string | null;
  disabledReason: ClerkServerReadinessReason | null;
  children: React.ReactNode;
}) {
  const clerk = useClerk();

  return (
    <SafeClerkContext.Provider
      value={{
        enabled: true,
        expectedDomain,
        actualHost,
        disabledReason,
        signOut: async () => {
          await clerk.signOut();
        },
      }}
    >
      {children}
    </SafeClerkContext.Provider>
  );
}

interface SafeClerkProviderProps {
  enabled: boolean;
  expectedDomain: string | null;
  actualHost: string | null;
  disabledReason?: ClerkServerReadinessReason | null;
  clerkJSUrl?: string;
  children: React.ReactNode;
}

export function SafeClerkProvider({
  enabled,
  expectedDomain,
  actualHost,
  disabledReason = null,
  clerkJSUrl,
  children,
}: SafeClerkProviderProps) {
  if (!enabled) {
    return (
      <SafeClerkContext.Provider
        value={{
          enabled: false,
          expectedDomain,
          actualHost,
          disabledReason,
          signOut: async () => {},
        }}
      >
        {children}
      </SafeClerkContext.Provider>
    );
  }

  return (
    <ClerkProvider
      signInUrl="/login"
      signUpUrl="/login"
      clerkJSUrl={clerkJSUrl}
    >
      <ClerkSignOutBridge
        expectedDomain={expectedDomain}
        actualHost={actualHost}
        disabledReason={disabledReason}
      >
        {children}
      </ClerkSignOutBridge>
    </ClerkProvider>
  );
}
