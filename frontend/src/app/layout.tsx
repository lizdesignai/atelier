// src/app/layout.tsx
import { headers } from "next/headers";
import localFont from "next/font/local";
import {
  checkClerkServerReadiness,
  logAuthEnvMisconfigurationOnce,
} from "@/lib/identity/clerkOriginGuard";
import { SafeClerkProvider } from "@/components/auth/SafeClerkProvider";
import "./globals.css";
import ClientShell from "./ClientShell";

const roboto = localFont({
  src: [
    { path: "../../public/fonts/Roboto-Light.ttf", weight: "300", style: "normal" },
    { path: "../../public/fonts/Roboto-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../public/fonts/Roboto-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../public/fonts/Roboto-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: '--font-roboto',
  display: 'swap',
});

export const metadata = {
  title: "Atelier — Studio Veronna",
  description: "Studio de Construção & Gestão de Marcas",
  icons: {
    icon: [
      { url: "/images/Ativo 5.svg", type: "image/svg+xml" },
      { url: "/images/Ativo 5.svg", media: "(prefers-color-scheme: light)", type: "image/svg+xml" },
      { url: "/images/Ativo 2.svg", media: "(prefers-color-scheme: dark)", type: "image/svg+xml" }
    ],
    shortcut: "/images/Ativo 5.svg",
    apple: "/images/Ativo 5.svg",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const reqHeaders = await headers();
  const hostHeader = reqHeaders.get("x-forwarded-host") || reqHeaders.get("host");
  const clerkCompat = checkClerkServerReadiness({
    publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY,
    hostHeader,
  });
  if (
    !clerkCompat.enabled &&
    (clerkCompat.reason === "missing_secret_key" ||
      clerkCompat.reason === "invalid_secret_key" ||
      clerkCompat.reason === "key_mode_mismatch")
  ) {
    logAuthEnvMisconfigurationOnce("layout", {
      reason: clerkCompat.reason,
      publishableMode: clerkCompat.publishableMode,
      secretMode: clerkCompat.secretMode,
      actualHost: clerkCompat.actualHost,
    });
  }

  return (
    <html lang="pt-BR" className={`${roboto.variable} light`} data-theme="light" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1, user-scalable=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <link id="dynamic-favicon" rel="icon" href="/images/Ativo 5.svg" type="image/svg+xml" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('veronna_theme');
                  if (t !== 'dark' && t !== 'veronna') {
                    t = 'light';
                  }
                  document.documentElement.setAttribute('data-theme', t);
                  document.documentElement.classList.remove('light', 'dark', 'theme-veronna');
                  if (t === 'veronna') {
                    document.documentElement.classList.add('theme-veronna');
                  } else if (t === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.add('light');
                  }
                  var favicon = document.getElementById('dynamic-favicon');
                  if (favicon) {
                    favicon.href = (t === 'light') ? '/images/Ativo 5.svg' : '/images/Ativo 2.svg';
                  }
                } catch(e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="bg-[var(--color-atelier-creme)] text-[var(--color-atelier-grafite)] font-roboto h-[100dvh] w-screen overflow-hidden flex relative selection:bg-[var(--color-veronna-navy)] selection:text-[var(--color-veronna-pedra)] transition-colors duration-500">
        <SafeClerkProvider
          enabled={clerkCompat.enabled}
          expectedDomain={clerkCompat.expectedDomain}
          actualHost={clerkCompat.actualHost}
          disabledReason={clerkCompat.enabled ? null : clerkCompat.reason}
          clerkJSUrl={process.env.NEXT_PUBLIC_CLERK_JS_URL || undefined}
        >
          <ClientShell>
            {children}
          </ClientShell>
        </SafeClerkProvider>
      </body>
    </html>
  );
}
