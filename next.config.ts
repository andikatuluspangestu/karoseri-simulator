import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // Lencana pengembang Next.js menutupi tombol sudut pandang di pojok kiri bawah.
  devIndicators: false,
  // Di Netlify (yang mengisi variabel NETLIFY saat build) situs dibangun sebagai ekspor statis
  // ke folder out, sehingga tidak bergantung pada adaptor Next.js milik Netlify.
  // Di komputer sendiri build tetap biasa, jadi `npm run start` masih berfungsi.
  output: process.env.NETLIFY ? 'export' : undefined,
};

export default config;
