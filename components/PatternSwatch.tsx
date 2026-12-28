'use client';

import { useEffect, useRef } from 'react';
import type { Pola } from '@/lib/design';
import { drawPattern } from '@/lib/patterns';

interface Props {
  pola: Pola;
  /** Warna box sebagai latar pratinjau. */
  base: string;
  color: string;
}

/** Pratinjau kecil satu pola, digambar dengan fungsi yang sama seperti tekstur sisi box. */
export default function PatternSwatch({ pola, base, color }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawPattern(ctx, canvas.width, canvas.height, pola, color);
  }, [pola, base, color]);

  return <canvas ref={ref} className="swatch" width={164} height={60} aria-hidden="true" />;
}
