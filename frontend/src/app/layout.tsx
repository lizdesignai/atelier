// src/app/layout.tsx
import localFont from "next/font/local";
import { ClerkProvider } from '@clerk/nextjs';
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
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
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/login"
          clerkJSUrl={process.env.NEXT_PUBLIC_CLERK_JS_URL || undefined}
        >
          <ClientShell>
            {children}
          </ClientShell>
        </ClerkProvider>
      </body>
    </html>
  );
}
