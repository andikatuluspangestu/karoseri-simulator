import type { Pola } from './design';

type Ctx = CanvasRenderingContext2D;

function poly(ctx: Ctx, points: ReadonlyArray<readonly [number, number]>) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`;
}

/**
 * Menggambar motif di atas warna dasar yang sudah diisi. Sisi kanan kanvas adalah arah kabin;
 * pemanggil mencerminkan kanvas untuk sisi kiri truk. Semua ukuran relatif terhadap W dan H,
 * jadi fungsi yang sama dipakai untuk tekstur box dan pratinjau kecil di panel.
 */
export function drawPattern(ctx: Ctx, W: number, H: number, pola: Pola, color: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const band = (y: number, h: number) => ctx.fillRect(0, H * y, W, H * h);

  switch (pola) {
    case 'polos':
      return;
    case 'strip':
      band(0.6, 0.14);
      band(0.77, 0.02);
      return;
    case 'strip-ganda':
      band(0.5, 0.1);
      band(0.66, 0.1);
      return;
    case 'pita-atas':
      band(0, 0.2);
      band(0.235, 0.02);
      return;
    case 'dua':
      band(0.62, 0.38);
      return;
    case 'bingkai': {
      const t = H * 0.07;
      const inset = H * 0.1;
      ctx.lineWidth = t;
      ctx.strokeRect(inset + t / 2, inset + t / 2, W - 2 * inset - t, H - 2 * inset - t);
      return;
    }
    case 'miring':
      poly(ctx, [[W * 0.56, H], [W * 0.8, 0], [W, 0], [W, H]]);
      return;
    case 'garis-miring': {
      const slant = H * 0.36;
      for (let i = 0; i < 5; i++) {
        const x = W * (0.46 + i * 0.105);
        const w = W * (0.07 - i * 0.011);
        poly(ctx, [[x, H], [x + w, H], [x + w + slant, 0], [x + slant, 0]]);
      }
      return;
    }
    case 'panah': {
      const d = H * 0.5;
      const chevron = (x: number, t: number) =>
        poly(ctx, [[x, 0], [x + t, 0], [x + t + d, H / 2], [x + t, H], [x, H], [x + d, H / 2]]);
      chevron(W * 0.54, W * 0.1);
      chevron(W * 0.43, W * 0.045);
      chevron(W * 0.37, W * 0.02);
      return;
    }
    case 'gelombang': {
      const wave = (base: number) => (x: number) => H * base + Math.sin((x / W) * Math.PI * 6) * H * 0.07;
      const lower = wave(0.7);
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i <= 96; i++) ctx.lineTo((W * i) / 96, lower((W * i) / 96));
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      const upper = wave(0.55);
      ctx.lineWidth = H * 0.025;
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const x = (W * i) / 96;
        if (i) ctx.lineTo(x, upper(x));
        else ctx.moveTo(x, upper(x));
      }
      ctx.stroke();
      return;
    }
    case 'sapuan':
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.82);
      ctx.bezierCurveTo(W * 0.4, H * 0.78, W * 0.62, H * 0.2, W, H * 0.06);
      ctx.lineTo(W, H * 0.46);
      ctx.bezierCurveTo(W * 0.68, H * 0.52, W * 0.46, H * 0.96, W * 0.2, H);
      ctx.closePath();
      ctx.fill();
      return;
    case 'zigzag': {
      const periods = 12;
      const amp = H * 0.09;
      const thick = H * 0.13;
      const mid = H * 0.68;
      const top: Array<[number, number]> = [];
      for (let i = 0; i <= periods * 2; i++) top.push([(W * i) / (periods * 2), mid + (i % 2 ? -amp : amp)]);
      const bottom = top.map(([x, y]) => [x, y + thick] as [number, number]).reverse();
      poly(ctx, [...top, ...bottom]);
      return;
    }
    case 'gradasi': {
      const rgb = hexToRgb(color);
      const g = ctx.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, `rgba(${rgb}, 0)`);
      g.addColorStop(0.3, `rgba(${rgb}, 0)`);
      g.addColorStop(0.9, `rgba(${rgb}, 1)`);
      g.addColorStop(1, `rgba(${rgb}, 1)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    case 'catur': {
      const s = H * 0.1;
      const cols = Math.ceil(W / s);
      for (let row = 0; row < 2; row++) {
        for (let col = row % 2; col < cols; col += 2) ctx.fillRect(col * s, H * 0.62 + row * s, s, s);
      }
      return;
    }
  }
}
