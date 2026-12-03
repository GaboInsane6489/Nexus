import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Playfair_Display, JetBrains_Mono } from 'next/font/google';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getInstitutionSettings();
  return {
    title: `${settings.institutionName} — ${settings.institutionTagline}`,
    description: `${settings.institutionName}: ${settings.institutionTagline}. Gestión académica, inscripciones, seguimiento de notas y certificados verificables.`,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getInstitutionSettings();
  const themeVariables = {
    '--nexus-bg': settings.bgColor,
    '--nexus-surface': settings.surfaceColor,
    '--nexus-ink': settings.inkColor,
    '--nexus-accent': settings.accentColor,
  } as React.CSSProperties;

  return (
    <html
      lang="es"
      style={themeVariables}
      className={`${plusJakarta.variable} ${playfair.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('unhandledrejection', function(event) {
                if (event && event.reason && (event.reason instanceof Event || Object.prototype.toString.call(event.reason) === '[object Event]')) {
                  event.preventDefault();
                  event.stopImmediatePropagation();
                }
              }, true);
            `,
          }}
        />
      </head>
      <body
        className={`min-h-dvh bg-[var(--nexus-bg)] bg-style-${settings.backgroundStyle} text-[var(--nexus-ink)] antialiased selection:bg-[var(--nexus-ink)] selection:text-[var(--nexus-surface)]`}
      >
        {children}
      </body>
    </html>
  );
}
