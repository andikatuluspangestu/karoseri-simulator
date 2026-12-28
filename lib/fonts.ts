import { Barlow, Barlow_Semi_Condensed } from 'next/font/google';

// Barlow diturunkan dari huruf pelat nomor dan rambu jalan, cocok untuk alat karoseri,
// dan tampil sama di Windows, Android, maupun iPhone customer.
export const body = Barlow({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-body',
  display: 'swap',
});

export const display = Barlow_Semi_Condensed({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
  display: 'swap',
});
