export type PartId = 'box' | 'kabin' | 'sasis' | 'lis' | 'velg' | 'motif' | 'teks';
export type BodyPartId = Extract<PartId, 'box' | 'kabin' | 'sasis' | 'lis' | 'velg'>;
export type Pola =
  | 'polos' | 'strip' | 'strip-ganda' | 'pita-atas' | 'dua' | 'bingkai' | 'miring'
  | 'garis-miring' | 'panah' | 'gelombang' | 'sapuan' | 'zigzag' | 'gradasi' | 'catur';
/** Truk sasis tunggal, atau kepala penarik dengan semi trailer. */
export type UnitType = 'truk' | 'trailer';
export type BodyType = 'box' | 'bak' | 'wing';
export type CabType = 'standar' | 'tinggi' | 'moncong';
export type WheelCount = 4 | 6 | 10 | 14 | 18 | 22;
export type AccessoryId =
  | 'deflektor' | 'visor' | 'lampuAtap' | 'klakson' | 'bullbar'
  | 'marker' | 'tangga' | 'toolbox' | 'banSerep';
/** Benda di sisi box yang bisa dipindah dengan diseret. */
export type ItemKind = 'teks' | 'logo';

/** Posisi titik tengah di sisi box, 0 sampai 1. x dari ekor ke kabin, y dari atas ke bawah. */
export interface Pos {
  x: number;
  y: number;
}

export interface Design {
  colors: Record<PartId, string>;
  pola: Pola;
  teks: string;
  teksPos: Pos;
  teksUkuran: number;
  /** Logo sebagai data URL, atau null bila tidak ada. */
  logo: string | null;
  logoNama: string;
  logoPos: Pos;
  logoUkuran: number;
  jenis: UnitType;
  body: BodyType;
  /** Hanya berlaku untuk wing box: sayap samping sedang dibuka. */
  sayapTerbuka: boolean;
  kabin: CabType;
  ban: WheelCount;
  aksesori: AccessoryId[];
}

export interface PartInfo {
  id: PartId;
  nama: string;
  pendek: string;
}

export const PARTS: PartInfo[] = [
  { id: 'box', nama: 'Body', pendek: 'Body' },
  { id: 'kabin', nama: 'Kabin', pendek: 'Kabin' },
  { id: 'sasis', nama: 'Sasis', pendek: 'Sasis' },
  { id: 'lis', nama: 'Lis pelindung samping', pendek: 'Lis samping' },
  { id: 'velg', nama: 'Velg', pendek: 'Velg' },
  { id: 'motif', nama: 'Motif body', pendek: 'Motif' },
  { id: 'teks', nama: 'Tulisan body', pendek: 'Tulisan' },
];

export const BODY_PARTS: BodyPartId[] = ['box', 'kabin', 'sasis', 'lis', 'velg'];

export const partName = (id: PartId) => PARTS.find((p) => p.id === id)?.nama ?? id;

export const PALET: ReadonlyArray<readonly [nama: string, hex: string]> = [
  ['Putih', '#f4f4f1'], ['Perak', '#b9bdc1'], ['Hitam', '#18191b'], ['Merah', '#c1272d'],
  ['Marun', '#7a1f2b'], ['Oranye', '#e8641b'], ['Kuning', '#f2c021'], ['Hijau', '#1f7a4d'],
  ['Tosca', '#1a8f8a'], ['Biru', '#1f5fae'], ['Biru tua', '#16325c'], ['Cokelat', '#6b4a2f'],
];

export const POLA: ReadonlyArray<{ id: Pola; nama: string }> = [
  { id: 'polos', nama: 'Polos' },
  { id: 'strip', nama: 'Strip' },
  { id: 'strip-ganda', nama: 'Strip ganda' },
  { id: 'pita-atas', nama: 'Pita atas' },
  { id: 'dua', nama: 'Dua warna' },
  { id: 'bingkai', nama: 'Bingkai' },
  { id: 'miring', nama: 'Miring' },
  { id: 'garis-miring', nama: 'Garis laju' },
  { id: 'panah', nama: 'Panah' },
  { id: 'gelombang', nama: 'Gelombang' },
  { id: 'sapuan', nama: 'Sapuan' },
  { id: 'zigzag', nama: 'Zigzag' },
  { id: 'gradasi', nama: 'Gradasi' },
  { id: 'catur', nama: 'Catur' },
];

export const UNITS: ReadonlyArray<{ id: UnitType; nama: string; ket: string }> = [
  { id: 'truk', nama: 'Truk', ket: 'Kabin dan body pada satu sasis' },
  { id: 'trailer', nama: 'Trailer', ket: 'Kepala penarik dengan semi trailer' },
];

export const BODIES: ReadonlyArray<{ id: BodyType; nama: string; ket: string }> = [
  { id: 'box', nama: 'Box', ket: 'Box tertutup berdinding gelombang' },
  { id: 'bak', nama: 'Bak', ket: 'Bak terbuka berdinding rendah' },
  { id: 'wing', nama: 'Wing box', ket: 'Dinding samping membuka ke atas' },
];

export const CABS: ReadonlyArray<{ id: CabType; nama: string; ket: string }> = [
  { id: 'standar', nama: 'Standar', ket: 'Kabin pendek di atas mesin' },
  { id: 'tinggi', nama: 'Sleeper', ket: 'Atap tinggi dengan ruang tidur' },
  { id: 'moncong', nama: 'Moncong', ket: 'Kap mesin di depan kabin' },
];

export const WHEELS: ReadonlyArray<{ id: WheelCount; jenis: UnitType; nama: string; ket: string }> = [
  { id: 4, jenis: 'truk', nama: '4 ban', ket: 'Roda belakang tunggal' },
  { id: 6, jenis: 'truk', nama: '6 ban', ket: 'Roda belakang ganda' },
  { id: 10, jenis: 'truk', nama: '10 ban', ket: 'Dua gandar belakang, roda ganda' },
  { id: 14, jenis: 'trailer', nama: '14 ban', ket: 'Penarik 1 gandar belakang, trailer 2 gandar' },
  { id: 18, jenis: 'trailer', nama: '18 ban', ket: 'Penarik 2 gandar belakang, trailer 2 gandar' },
  { id: 22, jenis: 'trailer', nama: '22 ban', ket: 'Penarik 2 gandar belakang, trailer 3 gandar' },
];

/** Jumlah ban bawaan saat jenis kendaraan diganti. */
export const DEFAULT_WHEELS: Record<UnitType, WheelCount> = { truk: 6, trailer: 18 };

export const ACCESSORIES: ReadonlyArray<{ id: AccessoryId; nama: string }> = [
  { id: 'deflektor', nama: 'Deflektor angin' },
  { id: 'visor', nama: 'Visor kaca depan' },
  { id: 'lampuAtap', nama: 'Lampu sorot atap' },
  { id: 'klakson', nama: 'Klakson angin' },
  { id: 'bullbar', nama: 'Bullbar depan' },
  { id: 'marker', nama: 'Lampu marker' },
  { id: 'tangga', nama: 'Tangga belakang' },
  { id: 'toolbox', nama: 'Kotak perkakas' },
  { id: 'banSerep', nama: 'Ban serep' },
];

/** Aksesori yang hanya masuk akal pada body tertutup tidak dipasang di bak. */
const NOT_FOR_BAK: ReadonlyArray<AccessoryId> = ['deflektor', 'marker', 'tangga'];
export const accessoryApplies = (id: AccessoryId, body: BodyType) => body !== 'bak' || !NOT_FOR_BAK.includes(id);

export const DEFAULT_DESIGN: Design = {
  colors: {
    box: '#f4f4f1', kabin: '#f4f4f1', sasis: '#18191b', lis: '#1f8fd6',
    velg: '#1e1f21', motif: '#c1272d', teks: '#16325c',
  },
  pola: 'polos',
  teks: '',
  teksPos: { x: 0.56, y: 0.42 },
  teksUkuran: 45,
  logo: null,
  logoNama: '',
  logoPos: { x: 0.16, y: 0.42 },
  logoUkuran: 35,
  jenis: 'truk',
  body: 'box',
  sayapTerbuka: false,
  kabin: 'standar',
  ban: 6,
  aksesori: ['deflektor'],
};

export const cloneDesign = (d: Design): Design => ({
  ...d,
  colors: { ...d.colors },
  teksPos: { ...d.teksPos },
  logoPos: { ...d.logoPos },
  aksesori: [...d.aksesori],
});

/** Melengkapi desain lama (versi sebelum ada kabin, ban, aksesori) dengan nilai awal. */
export function withDefaults(saved: Partial<Design>): Design {
  const base = cloneDesign(DEFAULT_DESIGN);
  const jenis: UnitType = saved.jenis === 'trailer' ? 'trailer' : 'truk';
  return {
    ...base,
    ...saved,
    colors: { ...base.colors, ...saved.colors },
    teksPos: { ...base.teksPos, ...saved.teksPos },
    logoPos: { ...base.logoPos, ...saved.logoPos },
    pola: POLA.some((p) => p.id === saved.pola) ? (saved.pola as Pola) : base.pola,
    jenis,
    body: BODIES.some((b) => b.id === saved.body) ? (saved.body as BodyType) : base.body,
    sayapTerbuka: saved.sayapTerbuka === true,
    kabin: CABS.some((c) => c.id === saved.kabin) ? (saved.kabin as CabType) : base.kabin,
    ban: WHEELS.some((w) => w.id === saved.ban && w.jenis === jenis) ? (saved.ban as WheelCount) : DEFAULT_WHEELS[jenis],
    aksesori: Array.isArray(saved.aksesori)
      ? saved.aksesori.filter((id) => ACCESSORIES.some((a) => a.id === id))
      : base.aksesori,
  };
}

export function normalizeHex(value: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return m ? `#${m[1].toLowerCase()}` : null;
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Warna tanda centang yang terbaca di atas keping warna. */
export const inkOn = (hex: string) => (luminance(hex) > 0.4 ? '#1b1c1e' : '#ffffff');

/** Bagian yang layak dicantumkan di ringkasan dan lembar persetujuan. */
export function shownParts(design: Design): PartInfo[] {
  return PARTS.filter(
    (p) => (p.id !== 'motif' || design.pola !== 'polos') && (p.id !== 'teks' || design.teks.trim() !== ''),
  );
}

/** Ringkasan unit satu baris untuk langkah Selesai dan lembar persetujuan. */
export function unitSummary(design: Design): { jenis: string; body: string; kabin: string; ban: string; aksesori: string } {
  const names = ACCESSORIES
    .filter((a) => design.aksesori.includes(a.id) && accessoryApplies(a.id, design.body))
    .map((a) => a.nama);
  return {
    jenis: UNITS.find((u) => u.id === design.jenis)?.nama ?? design.jenis,
    body: BODIES.find((b) => b.id === design.body)?.nama ?? design.body,
    kabin: CABS.find((c) => c.id === design.kabin)?.nama ?? design.kabin,
    ban: WHEELS.find((w) => w.id === design.ban)?.nama ?? `${design.ban} ban`,
    aksesori: names.length ? names.join(', ') : 'Tanpa aksesori',
  };
}
