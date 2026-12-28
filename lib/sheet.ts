import { shownParts, unitSummary, type Design } from './design';

export interface SheetInput {
  /** Render truk 1600 x 900 berlatar terang. */
  render: HTMLCanvasElement;
  design: Design;
  customer: string;
  orderNo: string;
  fonts: { display: string; body: string };
}

const W = 1600;
const H = 900;
const BAND = 300;

/** Menyusun lembar persetujuan: gambar truk di atas, data pesanan dan keping warna di bawah. */
export function buildSheet({ render, design, customer, orderNo, fonts }: SheetInput): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = W;
  sheet.height = H + BAND;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('Kanvas 2D tidak tersedia.');

  ctx.drawImage(render, 0, 0, W, H);
  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(0, H, W, BAND);
  ctx.fillStyle = '#1b1c1e';
  ctx.fillRect(0, H, W, 3);

  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 36px ${fonts.display}`;
  ctx.fillText('Lembar persetujuan warna', 40, H + 62);
  ctx.font = `20px ${fonts.body}`;
  const tanggal = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const lines = [
    `Customer: ${customer.trim() || '(belum diisi)'}`,
    `No. pesanan: ${orderNo.trim() || '(belum diisi)'}`,
    `Tanggal: ${tanggal}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 40, H + 104 + i * 32, 540));
  const unit = unitSummary(design);
  ctx.fillText(`Unit: ${unit.jenis.toLowerCase()}, body ${unit.body.toLowerCase()}, kabin ${unit.kabin.toLowerCase()}, ${unit.ban}`, 40, H + 204, W - 80);
  ctx.fillText(`Aksesori: ${unit.aksesori}`, 40, H + 236, W - 80);

  const parts = shownParts(design);
  const chipW = 124;
  const gap = 14;
  let x = W - 40 - parts.length * chipW - (parts.length - 1) * gap;
  for (const part of parts) {
    const hex = design.colors[part.id];
    ctx.fillStyle = hex;
    ctx.fillRect(x, H + 34, chipW, 84);
    ctx.strokeStyle = 'rgba(27,28,30,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, H + 34.5, chipW - 1, 83);
    ctx.fillStyle = '#1b1c1e';
    ctx.font = `600 19px ${fonts.display}`;
    ctx.fillText(part.pendek, x, H + 144, chipW);
    ctx.fillStyle = '#51545a';
    ctx.font = `16px ${fonts.body}`;
    ctx.fillText(hex.toUpperCase(), x, H + 168, chipW);
    x += chipW + gap;
  }

  ctx.fillStyle = '#51545a';
  ctx.font = `15px ${fonts.body}`;
  ctx.fillText('Warna di layar hanya pendekatan. Cocokkan dengan kartu warna cat sebelum produksi.', 40, H + BAND - 22);
  return sheet;
}

export const SHEET_RENDER_SIZE = { width: W, height: H };

export function sheetFileName(customer: string) {
  const slug = customer.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `warna-truk-${slug || 'desain'}.png`;
}

export function downloadCanvas(canvas: HTMLCanvasElement, fileName: string): Promise<boolean> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) return resolve(false);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      resolve(true);
    }, 'image/png');
  });
}
