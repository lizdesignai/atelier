// src/components/auth/SafeClerkProvider.tsx
'use client';

import React, { createContext, useContext } from 'react';
import { ClerkProvider, useClerk } from '@clerk/nextjs';

export interface SafeClerkContextValue {
  enabled: boolean;
  expectedDomain: string | null;
  actualHost: string | null;
  signOut: () => Promise<void>;
}

const SafeClerkContext = createContext<SafeClerkContextValue>({
  enabled: false,
  expectedDomain: null,
  actualHost: null,
  signOut: async () => {},
});

export function useSafeClerk(): SafeClerkContextValue {
  return useContext(SafeClerkContext);
}

function ClerkSignOutBridge({
  expectedDomain,
  actualHost,
  children,
}: {
  expectedDomain: string | null;
  actualHost: string | null;
  children: React.ReactNode;
}) {
  const clerk = useClerk();

  return (
    <SafeClerkContext.Provider
      value={{
        enabled: true,
        expectedDomain,
        actualHost,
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
  clerkJSUrl?: string;
  children: React.ReactNode;
}

export function SafeClerkProvider({
  enabled,
  expectedDomain,
  actualHost,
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
      <ClerkSignOutBridge expectedDomain={expectedDomain} actualHost={actualHost}>
        {children}
      </ClerkSignOutBridge>
    </ClerkProvider>
  );
}
