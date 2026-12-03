'use client';

import { SignUp } from '@clerk/nextjs';

export default function ClerkSignUpPage() {
  return <SignUp forceRedirectUrl="/auth/callback" signInUrl="/sign-in" />;
}
