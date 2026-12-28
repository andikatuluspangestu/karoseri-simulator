'use client';

import { useId, useState } from 'react';
import { PALET, inkOn, normalizeHex } from '@/lib/design';

interface Props {
  /** Nama bagian yang sedang diwarnai, dipakai sebagai judul kelompok. */
  label: string;
  value: string;
  onChange(hex: string): void;
}

/** Keping warna armada, pemilih warna bebas, dan kolom kode hex untuk satu bagian. */
export default function ColorPicker({ label, value, onChange }: Props) {
  const id = useId();
  // Draf hanya ada selama pengguna mengetik; di luar itu kolom mengikuti warna aktif.
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const pick = (hex: string) => {
    setDraft(null);
    setInvalid(false);
    onChange(hex);
  };

  return (
    <div className="picker" role="group" aria-labelledby={`${id}-title`}>
      <p className="sub" id={`${id}-title`}>
        Pilihan warna untuk <strong>{label}</strong>
      </p>
      <div className="palette">
        {PALET.map(([nama, hex]) => {
          const on = hex === value;
          return (
            <button key={hex} type="button" className="chip" aria-pressed={on} onClick={() => pick(hex)}>
              <span className="chip-color" aria-hidden="true" style={{ background: hex, color: inkOn(hex) }}>
                {on ? '✓' : ''}
              </span>
              <span>{nama}</span>
            </button>
          );
        })}
      </div>
      <div className="row-2 custom">
        <div className="field">
          <label htmlFor={`${id}-color`}>Warna lain</label>
          <input id={`${id}-color`} type="color" value={value} onChange={(e) => pick(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-hex`}>Kode hex</label>
          <input
            id={`${id}-hex`}
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={7}
            value={draft ?? value.toUpperCase()}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? `${id}-error` : undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              const hex = normalizeHex(e.target.value);
              if (hex) {
                setInvalid(false);
                onChange(hex);
              }
            }}
            onBlur={() => {
              if (draft === null || normalizeHex(draft)) {
                setDraft(null);
                setInvalid(false);
              } else {
                setInvalid(true);
              }
            }}
          />
        </div>
      </div>
      {invalid && (
        <p className="error" id={`${id}-error`}>
          Kode harus 6 digit, contoh #1F5FAE.
        </p>
      )}
    </div>
  );
}
