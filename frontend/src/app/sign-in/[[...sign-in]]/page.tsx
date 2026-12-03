'use client';

import { SignIn } from '@clerk/nextjs';

export default function ClerkSignInPage() {
  return <SignIn forceRedirectUrl="/auth/callback" signUpUrl="/sign-up" />;
}
