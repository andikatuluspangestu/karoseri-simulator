'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import ColorPicker from './ColorPicker';
import PatternSwatch from './PatternSwatch';
import {
  ACCESSORIES, BODIES, BODY_PARTS, CABS, DEFAULT_DESIGN, DEFAULT_WHEELS, POLA, UNITS, WHEELS, accessoryApplies, cloneDesign, partName, shownParts, unitSummary, withDefaults,
  type AccessoryId, type BodyPartId, type Design, type ItemKind, type PartId, type Pos,
} from '@/lib/design';
import { body, display } from '@/lib/fonts';
import { VIEW_NAMES, createStudio, type Studio as StudioScene, type ViewName } from '@/lib/scene';
import { SHEET_RENDER_SIZE, buildSheet, downloadCanvas, sheetFileName } from '@/lib/sheet';
import { LOGO_SAVE_MAX_CHARS, readSaved, writeSaved, type SavedDesign } from '@/lib/storage';

const STEPS = [
  { id: 'unit', nama: 'Unit', judul: 'Unit dan aksesori', bantuan: 'Tentukan jenis kendaraan, body, kabin, jumlah ban, dan aksesori sesuai unit customer.', view: 'serong' },
  { id: 'warna', nama: 'Warna', judul: 'Warna body', bantuan: 'Pilih bagian, lalu pilih warnanya. Bagian juga bisa dipilih dengan mengklik truk.', view: 'serong' },
  { id: 'motif', nama: 'Motif', judul: 'Motif body', bantuan: 'Tambahkan pola dua warna di sisi body bila diminta customer.', view: 'kanan' },
  { id: 'tulisan', nama: 'Tulisan', judul: 'Tulisan dan logo', bantuan: 'Nama usaha dan logo customer tampil di kedua sisi body. Seret keduanya langsung di truk untuk mengatur posisi.', view: 'kanan' },
  { id: 'selesai', nama: 'Selesai', judul: 'Simpan dan unduh', bantuan: 'Isi data pesanan, lalu unduh lembar persetujuan untuk customer.', view: 'serong' },
] as const satisfies ReadonlyArray<{ id: string; nama: string; judul: string; bantuan: string; view: ViewName }>;

const STEP_WARNA = STEPS.findIndex((s) => s.id === 'warna');
const LOGO_MAX_BYTES = 4 * 1024 * 1024;

type StageState = 'memuat' | 'siap' | 'gagal';
type PosKey = 'teksPos' | 'logoPos';

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gambar tidak bisa dibaca.'));
    img.src = src;
  });
}

interface PlacementProps {
  /** Awalan id kolom, juga dipakai sebagai nama benda di label. */
  id: 'teks' | 'logo';
  ukuran: number;
  pos: Pos;
  onUkuran(value: number): void;
  onPos(pos: Pos): void;
}

/** Ukuran dan posisi satu benda di sisi body. Jalur keyboard untuk hal yang juga bisa dilakukan dengan menyeret. */
function Placement({ id, ukuran, pos, onUkuran, onPos }: PlacementProps) {
  return (
    <div className="row-3">
      <div className="field">
        <label htmlFor={`${id}Ukuran`}>Ukuran</label>
        <input id={`${id}Ukuran`} type="range" min={5} max={100} value={ukuran} onChange={(e) => onUkuran(Number(e.target.value))} />
      </div>
      <div className="field">
        <label htmlFor={`${id}X`}>Geser mendatar</label>
        <input id={`${id}X`} type="range" min={2} max={98} value={Math.round(pos.x * 100)} onChange={(e) => onPos({ ...pos, x: Number(e.target.value) / 100 })} />
      </div>
      <div className="field">
        <label htmlFor={`${id}Y`}>Geser tegak</label>
        <input id={`${id}Y`} type="range" min={2} max={98} value={Math.round((1 - pos.y) * 100)} onChange={(e) => onPos({ ...pos, y: 1 - Number(e.target.value) / 100 })} />
      </div>
    </div>
  );
}

export default function Studio() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<StudioScene | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<StageState>('memuat');
  const [step, setStep] = useState(0);
  const [design, setDesign] = useState<Design>(() => cloneDesign(DEFAULT_DESIGN));
  const [activePart, setActivePart] = useState<BodyPartId>('box');
  const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
  const [logoError, setLogoError] = useState('');
  const [fontReady, setFontReady] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [customer, setCustomer] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [status, setStatus] = useState<{ text: string; error: boolean }>({ text: '', error: false });
  const [saved, setSaved] = useState<SavedDesign[]>([]);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [hostBadge, setHostBadge] = useState(false);

  const say = (text: string, error = false) => setStatus({ text, error });
  const fontFamily = display.style.fontFamily;
  const current = STEPS[step];

  // Klik pada truk memilih bagian dan membawa pengguna ke langkah warna.
  const onPick = useCallback((part: BodyPartId) => {
    setActivePart(part);
    setStep(STEP_WARNA);
    setStatus({ text: `Bagian dipilih: ${partName(part)}.`, error: false });
  }, []);
  const onMoveItem = useCallback((kind: ItemKind, x: number, y: number) => {
    const key: PosKey = kind === 'teks' ? 'teksPos' : 'logoPos';
    setDesign((d) => ({ ...d, [key]: { x, y } }));
  }, []);
  const handlers = useRef({ onPick, onMoveItem });
  handlers.current = { onPick, onMoveItem };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: StudioScene;
    try {
      scene = createStudio(canvas, {
        font: fontFamily,
        onPick: (part) => handlers.current.onPick(part),
        onMoveItem: (kind, x, y) => handlers.current.onMoveItem(kind, x, y),
      });
    } catch (error) {
      console.error(error);
      setStage('gagal');
      return;
    }
    sceneRef.current = scene;
    setStage('siap');
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [fontFamily]);

  // Tulisan di body digambar ke kanvas, jadi huruf harus selesai dimuat sebelum digambar ulang.
  useEffect(() => {
    let alive = true;
    document.fonts.load(`700 48px ${fontFamily}`).then(() => alive && setFontReady(true), () => undefined);
    return () => {
      alive = false;
    };
  }, [fontFamily]);

  useEffect(() => {
    if (stage === 'siap') sceneRef.current?.apply(design, logoImage);
  }, [design, logoImage, stage, fontReady]);

  // Menyeret tulisan dan logo hanya aktif di langkahnya, supaya di langkah lain seretan tetap memutar truk.
  useEffect(() => {
    if (stage === 'siap') sceneRef.current?.setItemDrag(current.id === 'tulisan');
  }, [current.id, stage]);

  // Sebagian hosting (misalnya Netlify) menempelkan lencana di pojok kanan bawah layar.
  // Bila lencana itu ada, footer diberi ruang supaya catatan dan nama developer tidak tertutup.
  useEffect(() => {
    const check = () => {
      const found = document.getElementById('nl-badge-frame') !== null;
      if (found) setHostBadge(true);
      return found;
    };
    if (check()) return;
    const observer = new MutationObserver(() => {
      if (check()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true });
    const timer = window.setTimeout(() => observer.disconnect(), 15000);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const { list, error } = readSaved();
    setSaved(list);
    setSavedError(error);
  }, []);

  const goToStep = (next: number, focusHeading = false) => {
    if (next < 0 || next >= STEPS.length || next === step) return;
    setStep(next);
    sceneRef.current?.showView(STEPS[next].view);
    if (focusHeading) requestAnimationFrame(() => headingRef.current?.focus());
  };

  const patch = (changes: Partial<Design>) => setDesign((d) => ({ ...d, ...changes }));
  const setColor = (part: PartId, hex: string) => setDesign((d) => ({ ...d, colors: { ...d.colors, [part]: hex } }));
  const toggleAccessory = (id: AccessoryId) =>
    setDesign((d) => ({ ...d, aksesori: d.aksesori.includes(id) ? d.aksesori.filter((a) => a !== id) : [...d.aksesori, id] }));

  const toggleAutoRotate = () => {
    const on = !autoRotate;
    setAutoRotate(on);
    sceneRef.current?.setAutoRotate(on);
  };

  /* ---------- Logo ---------- */

  const applyLogo = async (dataUrl: string | null, nama: string) => {
    if (!dataUrl) {
      setLogoImage(null);
      patch({ logo: null, logoNama: '' });
      setLogoError('');
      return;
    }
    try {
      const img = await loadImage(dataUrl);
      setLogoImage(img);
      patch({ logo: dataUrl, logoNama: nama });
      setLogoError('');
    } catch {
      setLogoImage(null);
      patch({ logo: null, logoNama: '' });
      setLogoError('Berkas itu tidak bisa dibaca sebagai gambar. Coba PNG, JPG, atau SVG lain.');
    }
  };

  const onLogoPicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoError('Berkas harus berupa gambar (PNG, JPG, atau SVG).');
      e.target.value = '';
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      setLogoError('Ukuran berkas lebih dari 4 MB. Perkecil dulu gambarnya.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => void applyLogo(String(reader.result), file.name);
    reader.onerror = () => setLogoError('Berkas gagal dibaca. Coba pilih ulang.');
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    if (logoInputRef.current) logoInputRef.current.value = '';
    void applyLogo(null, '');
    logoInputRef.current?.focus();
  };

  /* ---------- Simpan, buka, hapus ---------- */

  const saveDesign = () => {
    const nama = [customer.trim() || 'Tanpa nama', orderNo.trim()].filter(Boolean).join(' · ');
    const copy = cloneDesign(design);
    const logoDropped = Boolean(copy.logo && copy.logo.length > LOGO_SAVE_MAX_CHARS);
    if (logoDropped) {
      copy.logo = null;
      copy.logoNama = '';
    }
    const list = [
      { id: Date.now().toString(36), nama, waktu: Date.now(), customer: customer.trim(), orderNo: orderNo.trim(), design: copy },
      ...saved,
    ];
    if (!writeSaved(list)) {
      say('Desain gagal disimpan. Penyimpanan browser penuh atau diblokir.', true);
      return;
    }
    setSaved(list);
    say(logoDropped
      ? `Desain "${nama}" tersimpan tanpa logo, karena berkas logonya terlalu besar untuk disimpan di browser.`
      : `Desain "${nama}" tersimpan.`);
  };

  const openSaved = async (item: SavedDesign) => {
    const next = withDefaults(item.design);
    setDesign(next);
    setCustomer(item.customer ?? '');
    setOrderNo(item.orderNo ?? '');
    if (logoInputRef.current) logoInputRef.current.value = '';
    await applyLogo(next.logo, next.logoNama);
    say(`Desain "${item.nama}" dibuka.`);
  };

  const deleteSaved = (item: SavedDesign) => {
    if (!window.confirm(`Hapus desain "${item.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    const list = saved.filter((d) => d.id !== item.id);
    if (!writeSaved(list)) {
      say('Desain gagal dihapus. Penyimpanan browser diblokir.', true);
      return;
    }
    setSaved(list);
    say(`Desain "${item.nama}" dihapus.`);
  };

  const resetDesign = () => {
    if (!window.confirm('Kembalikan unit, warna, motif, tulisan, dan logo ke awal? Perubahan yang belum disimpan akan hilang.')) return;
    setDesign(cloneDesign(DEFAULT_DESIGN));
    setLogoImage(null);
    setLogoError('');
    if (logoInputRef.current) logoInputRef.current.value = '';
    say('Desain dikembalikan ke awal.');
  };

  const downloadSheet = async () => {
    const scene = sceneRef.current;
    if (!scene) return;
    try {
      const render = scene.snapshot(SHEET_RENDER_SIZE.width, SHEET_RENDER_SIZE.height);
      const sheet = buildSheet({
        render, design, customer, orderNo,
        fonts: { display: fontFamily, body: body.style.fontFamily },
      });
      const fileName = sheetFileName(customer);
      const ok = await downloadCanvas(sheet, fileName);
      say(ok ? `Lembar diunduh sebagai ${fileName}.` : 'Lembar gagal dibuat. Coba lagi.', !ok);
    } catch (error) {
      console.error(error);
      say('Lembar gagal dibuat. Coba lagi.', true);
    }
  };

  const ready = stage === 'siap';
  const hasText = design.teks.trim() !== '';
  const unit = unitSummary(design);

  return (
    <div className={`shell${hostBadge ? ' has-badge' : ''}`}>
      <header className="brand">
        <h1>Studio Warna Truk</h1>
      </header>

      <main className="main">
        <section className="stage" aria-label="Pratinjau 3D">
          <div className="stage-view">
            <canvas
              ref={canvasRef}
              tabIndex={0}
              aria-label="Pratinjau 3D truk. Tombol panah memutar tampilan, plus dan minus mengatur jarak."
            />
            <p className="stage-hint">
              {current.id === 'tulisan'
                ? 'Seret tulisan atau logo di sisi body untuk memindahkannya. Seret di luar itu untuk memutar.'
                : 'Seret untuk memutar. Klik bagian truk untuk memilih warnanya.'}
            </p>
            {stage !== 'siap' && (
              <p className={`stage-status${stage === 'gagal' ? ' is-error' : ''}`} role="status">
                {stage === 'memuat'
                  ? 'Menyiapkan model 3D…'
                  : 'Pratinjau 3D tidak bisa dijalankan di browser ini. Coba Chrome atau Edge versi terbaru dengan akselerasi grafis aktif.'}
              </p>
            )}
          </div>
          <div className="views" role="group" aria-label="Sudut pandang">
            {VIEW_NAMES.map((view) => (
              <button key={view.id} type="button" className="btn btn-small" disabled={!ready} onClick={() => sceneRef.current?.showView(view.id)}>
                {view.nama}
              </button>
            ))}
            <button type="button" className="btn btn-small" disabled={!ready} aria-pressed={autoRotate} onClick={toggleAutoRotate}>
              Putar otomatis
            </button>
          </div>
        </section>

        <div className="panel">
          <nav aria-label="Langkah studio">
            <ol className="steps">
              {STEPS.map((s, i) => (
                <li key={s.id}>
                  <button type="button" className="step-tab" aria-current={i === step ? 'step' : undefined} onClick={() => goToStep(i)}>
                    <span className="step-no" aria-hidden="true">{i + 1}</span>
                    <span>{s.nama}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <form className="panel-body" noValidate onSubmit={(e) => e.preventDefault()}>
            <div className="step" key={current.id}>
              <h2 ref={headingRef} tabIndex={-1}>{current.judul}</h2>
              <p className="lead">{current.bantuan}</p>

              {current.id === 'unit' && (
                <>
                  <fieldset className="options">
                    <legend>Jenis kendaraan</legend>
                    {UNITS.map((unitType) => (
                      <label className="option" key={unitType.id}>
                        <input
                          type="radio"
                          name="jenis"
                          value={unitType.id}
                          checked={design.jenis === unitType.id}
                          onChange={() => patch({ jenis: unitType.id, ban: DEFAULT_WHEELS[unitType.id] })}
                        />
                        <span className="option-text">
                          <span className="option-name">{unitType.nama}</span>
                          <small>{unitType.ket}</small>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  <fieldset className="options">
                    <legend>Jenis body</legend>
                    {BODIES.map((bodyType) => (
                      <label className="option" key={bodyType.id}>
                        <input type="radio" name="body" value={bodyType.id} checked={design.body === bodyType.id} onChange={() => patch({ body: bodyType.id })} />
                        <span className="option-text">
                          <span className="option-name">{bodyType.nama}</span>
                          <small>{bodyType.ket}</small>
                        </span>
                      </label>
                    ))}
                    {design.body === 'wing' && (
                      <label className="check">
                        <input type="checkbox" checked={design.sayapTerbuka} onChange={() => patch({ sayapTerbuka: !design.sayapTerbuka })} />
                        Buka sayap samping
                      </label>
                    )}
                  </fieldset>
                  <fieldset className="options">
                    <legend>Jenis kabin</legend>
                    {CABS.map((cab) => (
                      <label className="option" key={cab.id}>
                        <input type="radio" name="kabin" value={cab.id} checked={design.kabin === cab.id} onChange={() => patch({ kabin: cab.id })} />
                        <span className="option-text">
                          <span className="option-name">{cab.nama}</span>
                          <small>{cab.ket}</small>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  <fieldset className="options">
                    <legend>Jumlah ban</legend>
                    {WHEELS.filter((wheel) => wheel.jenis === design.jenis).map((wheel) => (
                      <label className="option" key={wheel.id}>
                        <input type="radio" name="ban" value={wheel.id} checked={design.ban === wheel.id} onChange={() => patch({ ban: wheel.id })} />
                        <span className="option-text">
                          <span className="option-name">{wheel.nama}</span>
                          <small>{wheel.ket}</small>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  <fieldset className="checks">
                    <legend>Aksesori</legend>
                    {ACCESSORIES.map((acc) => {
                      const applies = accessoryApplies(acc.id, design.body);
                      return (
                        <label className={`check${applies ? '' : ' is-disabled'}`} key={acc.id}>
                          <input type="checkbox" disabled={!applies} checked={applies && design.aksesori.includes(acc.id)} onChange={() => toggleAccessory(acc.id)} />
                          <span>
                            {acc.nama}
                            {!applies && <small>Tidak untuk bak</small>}
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>
                </>
              )}

              {current.id === 'warna' && (
                <>
                  <fieldset className="parts">
                    <legend>Bagian yang diwarnai</legend>
                    {BODY_PARTS.map((part) => (
                      <label className="part" key={part}>
                        <input type="radio" name="part" value={part} checked={activePart === part} onChange={() => setActivePart(part)} />
                        <span className="part-chip" aria-hidden="true" style={{ background: design.colors[part] }} />
                        <span className="part-name">{partName(part)}</span>
                        <span className="part-hex">{design.colors[part].toUpperCase()}</span>
                      </label>
                    ))}
                  </fieldset>
                  <ColorPicker key={activePart} label={partName(activePart)} value={design.colors[activePart]} onChange={(hex) => setColor(activePart, hex)} />
                </>
              )}

              {current.id === 'motif' && (
                <>
                  <fieldset className="patterns">
                    <legend>Pola</legend>
                    {POLA.map((pola) => (
                      <label className="pattern" key={pola.id}>
                        <input type="radio" name="pola" value={pola.id} checked={design.pola === pola.id} onChange={() => patch({ pola: pola.id })} />
                        <PatternSwatch pola={pola.id} base={design.colors.box} color={design.colors.motif} />
                        <span>{pola.nama}</span>
                      </label>
                    ))}
                  </fieldset>
                  {design.pola === 'polos' ? (
                    <p className="note">Pilih pola selain Polos untuk mengatur warna motif.</p>
                  ) : (
                    <ColorPicker label="Motif body" value={design.colors.motif} onChange={(hex) => setColor('motif', hex)} />
                  )}
                </>
              )}

              {current.id === 'tulisan' && (
                <>
                  <h3>Tulisan</h3>
                  <div className="field">
                    <label htmlFor="teks">Tulisan di sisi body</label>
                    <input id="teks" type="text" autoComplete="off" maxLength={40} value={design.teks} onChange={(e) => patch({ teks: e.target.value })} />
                  </div>
                  {hasText ? (
                    <>
                      <Placement id="teks" ukuran={design.teksUkuran} pos={design.teksPos} onUkuran={(teksUkuran) => patch({ teksUkuran })} onPos={(teksPos) => patch({ teksPos })} />
                      <ColorPicker label="Tulisan body" value={design.colors.teks} onChange={(hex) => setColor('teks', hex)} />
                    </>
                  ) : (
                    <p className="note">Isi tulisan untuk mengatur ukuran, posisi, dan warnanya.</p>
                  )}

                  <h3>Logo</h3>
                  <div className="field">
                    <label htmlFor="logoFile">Logo customer (PNG, JPG, atau SVG)</label>
                    <input
                      id="logoFile"
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      aria-invalid={logoError ? true : undefined}
                      aria-describedby={logoError ? 'logoError' : undefined}
                      onChange={onLogoPicked}
                    />
                  </div>
                  {logoError && <p className="error" id="logoError">{logoError}</p>}
                  {design.logo && (
                    <>
                      <p className="logo-info">
                        <span>Logo terpasang: {design.logoNama}</span>
                        <button type="button" className="btn btn-small" onClick={removeLogo}>Lepas logo</button>
                      </p>
                      <Placement id="logo" ukuran={design.logoUkuran} pos={design.logoPos} onUkuran={(logoUkuran) => patch({ logoUkuran })} onPos={(logoPos) => patch({ logoPos })} />
                    </>
                  )}
                </>
              )}

              {current.id === 'selesai' && (
                <>
                  <div className="row-2">
                    <div className="field">
                      <label htmlFor="customer">Nama customer</label>
                      <input id="customer" type="text" autoComplete="off" maxLength={60} value={customer} onChange={(e) => setCustomer(e.target.value)} />
                    </div>
                    <div className="field">
                      <label htmlFor="orderNo">No. pesanan</label>
                      <input id="orderNo" type="text" autoComplete="off" maxLength={30} value={orderNo} onChange={(e) => setOrderNo(e.target.value)} />
                    </div>
                  </div>

                  <h3>Ringkasan unit</h3>
                  <dl className="unit">
                    <div><dt>Kendaraan</dt><dd>{unit.jenis}</dd></div>
                    <div><dt>Body</dt><dd>{unit.body}</dd></div>
                    <div><dt>Kabin</dt><dd>{unit.kabin}</dd></div>
                    <div><dt>Ban</dt><dd>{unit.ban}</dd></div>
                    <div><dt>Aksesori</dt><dd>{unit.aksesori}</dd></div>
                  </dl>

                  <h3>Ringkasan warna</h3>
                  <ul className="summary">
                    {shownParts(design).map((part) => (
                      <li key={part.id}>
                        <span className="part-chip" aria-hidden="true" style={{ background: design.colors[part.id] }} />
                        <span className="part-name">{part.nama}</span>
                        <span className="part-hex">{design.colors[part.id].toUpperCase()}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="actions">
                    <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => void downloadSheet()}>Unduh lembar PNG</button>
                    <button type="button" className="btn" onClick={saveDesign}>Simpan desain</button>
                    <button type="button" className="btn" onClick={resetDesign}>Kembalikan ke awal</button>
                  </div>

                  <h3>Desain tersimpan</h3>
                  {savedError && <p className="error">{savedError}</p>}
                  {!savedError && saved.length === 0 && (
                    <p className="note">Belum ada desain tersimpan. Tekan &quot;Simpan desain&quot; supaya bisa dibuka lagi di komputer ini.</p>
                  )}
                  <ul className="saved">
                    {saved.map((item) => (
                      <li key={item.id}>
                        <span className="saved-chips" aria-hidden="true">
                          {BODY_PARTS.slice(0, 4).map((part) => (
                            <span key={part} style={{ background: item.design.colors[part] }} />
                          ))}
                        </span>
                        <span className="saved-name">
                          {item.nama}
                          <small>{new Date(item.waktu).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</small>
                        </span>
                        <button type="button" className="btn btn-small" aria-label={`Buka desain ${item.nama}`} onClick={() => void openSaved(item)}>Buka</button>
                        <button type="button" className="btn btn-small" aria-label={`Hapus desain ${item.nama}`} onClick={() => deleteSaved(item)}>Hapus</button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </form>

          <div className="panel-foot">
            <p className={`status${status.error ? ' is-error' : ''}`} role="status">{status.text}</p>
            <div className="pager">
              <button type="button" className="btn" disabled={step === 0} onClick={() => goToStep(step - 1, true)}>Kembali</button>
              {step < STEPS.length - 1 && (
                <button type="button" className="btn btn-primary" onClick={() => goToStep(step + 1, true)}>
                  Lanjut: {STEPS[step + 1].nama}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="colophon">
        <p>Warna di layar hanya pendekatan. Cocokkan dengan kartu warna cat sebelum produksi.</p>
        <p className="credit">Dikembangkan oleh Andika Tulus Pangestu</p>
      </footer>
    </div>
  );
}
