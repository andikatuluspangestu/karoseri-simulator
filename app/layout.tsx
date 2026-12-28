import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { body, display } from '@/lib/fonts';
import './globals.css';

export const metadata: Metadata = {
  title: 'Studio Warna Truk',
  description: 'Coba warna body truk box sesuai pesanan customer, lalu unduh lembar persetujuannya.',
  icons: { icon: 'data:,' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
