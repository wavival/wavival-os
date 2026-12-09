import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/app/globals.css';

export const metadata: Metadata = {
  title: 'Wavival OS',
  description: 'Internal operating system for the wavival creator lifecycle.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" data-theme="system">
      <body className="bg-canvas text-fg min-h-dvh">{children}</body>
    </html>
  );
}
