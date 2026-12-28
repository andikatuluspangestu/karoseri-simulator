import type { Design } from './design';

const STORAGE_KEY = 'studio-warna-truk:desain';
/** Logo lebih besar dari ini tidak ikut disimpan supaya kuota browser tidak habis. */
export const LOGO_SAVE_MAX_CHARS = 500_000;

export interface SavedDesign {
  id: string;
  nama: string;
  waktu: number;
  customer: string;
  orderNo: string;
  design: Design;
}

export function readSaved(): { list: SavedDesign[]; error: string | null } {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return { list: Array.isArray(list) ? (list as SavedDesign[]) : [], error: null };
  } catch {
    return { list: [], error: 'Daftar desain tersimpan tidak bisa dibaca di browser ini.' };
  }
}

export function writeSaved(list: SavedDesign[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
