import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTruck } from './truck.js';

const PARTS = [
  { id: 'box', nama: 'Box', pendek: 'Box' },
  { id: 'kabin', nama: 'Kabin', pendek: 'Kabin' },
  { id: 'sasis', nama: 'Sasis', pendek: 'Sasis' },
  { id: 'lis', nama: 'Lis pelindung samping', pendek: 'Lis samping' },
  { id: 'velg', nama: 'Velg', pendek: 'Velg' },
  { id: 'motif', nama: 'Motif box', pendek: 'Motif' },
  { id: 'teks', nama: 'Tulisan box', pendek: 'Tulisan' },
];

const PALET = [
  ['Putih', '#f4f4f1'], ['Perak', '#b9bdc1'], ['Hitam', '#18191b'], ['Merah', '#c1272d'],
  ['Marun', '#7a1f2b'], ['Oranye', '#e8641b'], ['Kuning', '#f2c021'], ['Hijau', '#1f7a4d'],
  ['Tosca', '#1a8f8a'], ['Biru', '#1f5fae'], ['Biru tua', '#16325c'], ['Cokelat', '#6b4a2f'],
];

const DEFAULT_DESIGN = {
  colors: { box: '#f4f4f1', kabin: '#f4f4f1', sasis: '#18191b', lis: '#1f8fd6', velg: '#1e1f21', motif: '#c1272d', teks: '#16325c' },
  pola: 'polos',
  teks: '',
  ukuran: 45,
  posisi: 55,
  logo: null, // data URL
  logoNama: '',
};

const STORAGE_KEY = 'studio-warna-truk:desain';
const LOGO_MAX_BYTES = 4 * 1024 * 1024;
const LOGO_SAVE_MAX_CHARS = 500000;
const STAGE_COLOR = '#d8d5ce';

const $ = (id) => document.getElementById(id);
const el = {
  canvas: $('view'), stageStatus: $('stageStatus'), autoRotate: $('autoRotate'),
  customer: $('customer'), orderNo: $('orderNo'),
  partList: $('partList'), palette: $('palette'), activePartName: $('activePartName'),
  customColor: $('customColor'), hex: $('hex'), hexError: $('hexError'),
  teks: $('teks'), logoFile: $('logoFile'), logoError: $('logoError'), logoInfo: $('logoInfo'),
  logoName: $('logoName'), logoRemove: $('logoRemove'), ukuran: $('ukuran'), posisi: $('posisi'),
  download: $('download'), save: $('save'), reset: $('reset'), formStatus: $('formStatus'),
  savedList: $('savedList'), savedEmpty: $('savedEmpty'), savedError: $('savedError'),
};

let design = structuredClone(DEFAULT_DESIGN);
let activePart = 'box';
let logoImage = null;
let studio = null;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Utilitas ---------- */

function normalizeHex(value) {
  const m = /^#?([0-9a-f]{6})$/i.exec(value.trim());
  return m ? `#${m[1].toLowerCase()}` : null;
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

const inkOn = (hex) => (luminance(hex) > 0.4 ? '#1b1c1e' : '#ffffff');

function setStatus(message, isError = false) {
  el.formStatus.textContent = message;
  el.formStatus.classList.toggle('is-error', isError);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gambar tidak bisa dibaca.'));
    img.src = src;
  });
}

/* ---------- Adegan 3D ---------- */

function createStudio() {
  const renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STAGE_COLOR);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xa39d90, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1);
  sun.position.set(7, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  // Cahaya pengisi dari arah berlawanan supaya sisi yang membelakangi lampu utama tetap terbaca warnanya.
  const fill = new THREE.DirectionalLight(0xffffff, 2);
  fill.position.set(-6, 2.5, -5);
  scene.add(fill);

  // Lantai hanya menampung bayangan, warnanya menyatu dengan latar panggung.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Marka petak parkir bengkel: memberi skala dan pijakan pada truk.
  const lineMat = new THREE.MeshBasicMaterial({ color: '#efece6', toneMapped: false });
  for (const [w, d, x, z] of [[10.4, 0.07, 0, 2.1], [10.4, 0.07, 0, -2.1], [0.07, 4.27, 5.2, 0], [0.07, 4.27, -5.2, 0]]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.003, z);
    scene.add(line);
  }

  const truck = buildTruck();
  scene.add(truck.group);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
  const target = new THREE.Vector3(0, 1.45, 0);
  const controls = new OrbitControls(camera, el.canvas);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 5;
  controls.maxDistance = 45;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.autoRotateSpeed = 1.5;

  const VIEWS = {
    serong: [0.62, 0.24, 0.74], kanan: [0, 0.06, 1], depan: [1, 0.08, 0.02],
    kiri: [0, 0.06, -1], belakang: [-1, 0.1, 0.02],
  };

  // Jarak kamera supaya seluruh truk muat untuk arah pandang dan rasio layar tertentu.
  function fitPosition(direction, aspect = camera.aspect) {
    const d = direction.clone().normalize();
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * aspect);
    const halfW = Math.abs(d.z) * 3.8 + Math.abs(d.x) * 1.2;
    const halfH = 1.7 + Math.abs(d.y) * 3;
    const depth = Math.abs(d.x) * 3.8 + Math.abs(d.z) * 1.2;
    const dist = Math.max(halfW / Math.tan(hf), halfH / Math.tan(vf)) * 1.12 + depth;
    return target.clone().addScaledVector(d, dist);
  }
  const viewPosition = (name) => fitPosition(new THREE.Vector3(...VIEWS[name]));

  let tween = null;
  function goTo(position, animate = true) {
    if (!animate || reducedMotion.matches) {
      tween = null;
      camera.position.copy(position);
      controls.update();
      return;
    }
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    const to = new THREE.Spherical().setFromVector3(position.clone().sub(target));
    let dTheta = to.theta - from.theta;
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    tween = { from, to, dTheta, start: performance.now(), duration: 520 };
  }
  controls.addEventListener('start', () => { tween = null; });

  function orbitBy(dTheta, dPhi, zoom = 1) {
    tween = null;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    s.theta += dTheta;
    s.phi = THREE.MathUtils.clamp(s.phi + dPhi, 0.25, controls.maxPolarAngle);
    s.radius = THREE.MathUtils.clamp(s.radius * zoom, controls.minDistance, controls.maxDistance);
    const direction = new THREE.Vector3().setFromSpherical(s);
    // Saat diputar lewat keyboard, mundurkan kamera bila truk tidak lagi muat di layar.
    if (zoom === 1) s.radius = Math.max(s.radius, fitPosition(direction).distanceTo(target));
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(s));
    controls.update();
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = el.canvas.parentElement;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(el.canvas.parentElement);
  resize();
  camera.position.copy(viewPosition('serong'));
  controls.update();

  let lastFrame = performance.now();
  renderer.setAnimationLoop((now) => {
    // Putar otomatis dihitung dari waktu, bukan jumlah bingkai, supaya lajunya sama di semua layar.
    const delta = Math.min(0.5, (now - lastFrame) / 1000);
    lastFrame = now;
    if (tween) {
      const t = Math.min(1, (now - tween.start) / tween.duration);
      const k = t * t * (3 - 2 * t);
      const s = new THREE.Spherical(
        THREE.MathUtils.lerp(tween.from.radius, tween.to.radius, k),
        THREE.MathUtils.lerp(tween.from.phi, tween.to.phi, k),
        tween.from.theta + tween.dTheta * k,
      );
      camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(s));
      if (t >= 1) tween = null;
    }
    controls.update(delta);
    renderer.render(scene, camera);
  });

  // Klik (bukan seret) pada truk memilih bagian yang diwarnai.
  const raycaster = new THREE.Raycaster();
  let down = null;
  el.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  el.canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const rect = el.canvas.getBoundingClientRect();
    const point = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(point, camera);
    const hit = raycaster.intersectObject(truck.group, true)[0];
    if (hit && hit.object.userData.part) selectPart(hit.object.userData.part, true);
  });

  el.canvas.addEventListener('keydown', (e) => {
    const step = Math.PI / 18;
    const moves = {
      ArrowLeft: [-step, 0, 1], ArrowRight: [step, 0, 1], ArrowUp: [0, -step / 2, 1], ArrowDown: [0, step / 2, 1],
      '+': [0, 0, 0.9], '=': [0, 0, 0.9], '-': [0, 0, 1.1],
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    orbitBy(...moves[e.key]);
  });

  // Render satu bingkai 16:9 untuk lembar unduhan, lalu kembalikan ukuran layar.
  function snapshot(width, height) {
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Rapatkan kamera ke truk untuk bingkai lembar, tanpa mengubah sudut yang dipilih.
    const screenPosition = camera.position.clone();
    camera.position.copy(fitPosition(screenPosition.clone().sub(target), width / height));
    camera.lookAt(target);
    renderer.render(scene, camera);
    camera.position.copy(screenPosition);
    camera.lookAt(target);
    const copy = document.createElement('canvas');
    copy.width = width;
    copy.height = height;
    copy.getContext('2d').drawImage(renderer.domElement, 0, 0);
    renderer.setPixelRatio(ratio);
    resize();
    renderer.render(scene, camera);
    return copy;
  }

  return {
    truck, controls, snapshot,
    showView: (name) => goTo(viewPosition(name)),
  };
}

/* ---------- Terapkan desain ---------- */

function applyDesign() {
  if (!studio) return;
  for (const part of ['box', 'kabin', 'sasis', 'lis', 'velg']) studio.truck.setPartColor(part, design.colors[part]);
  studio.truck.drawSides(design, logoImage);
}

function setColor(part, hex) {
  design.colors[part] = hex;
  applyDesign();
  syncColorUI();
}

/* ---------- Panel: warna ---------- */

function buildPartList() {
  el.partList.innerHTML = '';
  for (const part of PARTS) {
    const label = document.createElement('label');
    label.className = 'part';
    label.innerHTML = `<input type="radio" name="part" value="${part.id}">
      <span class="part-chip" aria-hidden="true"></span>
      <span class="part-name">${part.nama}</span>
      <span class="part-hex"></span>`;
    label.querySelector('input').addEventListener('change', () => selectPart(part.id));
    el.partList.append(label);
  }
}

function buildPalette() {
  el.palette.innerHTML = '';
  for (const [nama, hex] of PALET) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.hex = hex;
    b.innerHTML = `<span class="chip-color" aria-hidden="true" style="--c:${hex};--on:${inkOn(hex)}"></span><span>${nama}</span>`;
    b.addEventListener('click', () => setColor(activePart, hex));
    el.palette.append(b);
  }
}

function syncColorUI() {
  for (const label of el.partList.children) {
    const input = label.querySelector('input');
    const hex = design.colors[input.value];
    input.checked = input.value === activePart;
    label.querySelector('.part-chip').style.setProperty('--c', hex);
    label.querySelector('.part-hex').textContent = hex.toUpperCase();
  }
  const current = design.colors[activePart];
  el.activePartName.textContent = PARTS.find((p) => p.id === activePart).nama;
  for (const chip of el.palette.children) {
    const on = chip.dataset.hex === current;
    chip.setAttribute('aria-pressed', String(on));
    chip.querySelector('.chip-color').textContent = on ? '✓' : '';
  }
  el.customColor.value = current;
  if (document.activeElement !== el.hex) el.hex.value = current.toUpperCase();
  el.hex.removeAttribute('aria-invalid');
  el.hexError.hidden = true;
}

function selectPart(id, announce = false) {
  activePart = id;
  syncColorUI();
  if (announce) setStatus(`Bagian dipilih: ${PARTS.find((p) => p.id === id).nama}.`);
}

function syncFormUI() {
  el.teks.value = design.teks;
  el.ukuran.value = design.ukuran;
  el.posisi.value = design.posisi;
  for (const radio of document.querySelectorAll('input[name="pola"]')) radio.checked = radio.value === design.pola;
  el.logoInfo.hidden = !design.logo;
  el.logoName.textContent = design.logo ? `Logo terpasang: ${design.logoNama}` : '';
  syncColorUI();
}

/* ---------- Panel: logo ---------- */

function showLogoError(message) {
  el.logoError.textContent = message;
  el.logoError.hidden = !message;
  el.logoFile.toggleAttribute('aria-invalid', Boolean(message));
}

async function setLogo(dataUrl, nama) {
  try {
    logoImage = dataUrl ? await loadImage(dataUrl) : null;
    design.logo = dataUrl;
    design.logoNama = dataUrl ? nama : '';
    showLogoError('');
  } catch {
    logoImage = null;
    design.logo = null;
    design.logoNama = '';
    showLogoError('Berkas itu tidak bisa dibaca sebagai gambar. Coba PNG, JPG, atau SVG lain.');
  }
  el.logoInfo.hidden = !design.logo;
  el.logoName.textContent = design.logo ? `Logo terpasang: ${design.logoNama}` : '';
  applyDesign();
}

function onLogoPicked() {
  const file = el.logoFile.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showLogoError('Berkas harus berupa gambar (PNG, JPG, atau SVG).');
    el.logoFile.value = '';
    return;
  }
  if (file.size > LOGO_MAX_BYTES) {
    showLogoError('Ukuran berkas lebih dari 4 MB. Perkecil dulu gambarnya.');
    el.logoFile.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => setLogo(reader.result, file.name);
  reader.onerror = () => showLogoError('Berkas gagal dibaca. Coba pilih ulang.');
  reader.readAsDataURL(file);
}

/* ---------- Simpan dan muat ---------- */

function readSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    el.savedError.hidden = true;
    return Array.isArray(list) ? list : [];
  } catch {
    el.savedError.textContent = 'Daftar desain tersimpan tidak bisa dibaca di browser ini.';
    el.savedError.hidden = false;
    return [];
  }
}

function writeSaved(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    setStatus('Desain gagal disimpan. Penyimpanan browser penuh atau diblokir.', true);
    return false;
  }
}

function renderSaved() {
  const list = readSaved();
  el.savedList.innerHTML = '';
  el.savedEmpty.hidden = list.length > 0 || !el.savedError.hidden;
  for (const item of list) {
    const li = document.createElement('li');
    const chips = document.createElement('span');
    chips.className = 'saved-chips';
    chips.setAttribute('aria-hidden', 'true');
    for (const part of ['box', 'kabin', 'sasis', 'lis']) {
      const c = document.createElement('span');
      c.style.background = item.design.colors[part];
      chips.append(c);
    }
    const name = document.createElement('span');
    name.className = 'saved-name';
    name.textContent = item.nama;
    const when = document.createElement('small');
    when.textContent = new Date(item.waktu).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
    name.append(when);

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'btn btn-small';
    open.textContent = 'Buka';
    open.setAttribute('aria-label', `Buka desain ${item.nama}`);
    open.addEventListener('click', () => openSaved(item));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn btn-small';
    remove.textContent = 'Hapus';
    remove.setAttribute('aria-label', `Hapus desain ${item.nama}`);
    remove.addEventListener('click', () => {
      if (!confirm(`Hapus desain "${item.nama}"? Tindakan ini tidak bisa dibatalkan.`)) return;
      if (writeSaved(readSaved().filter((d) => d.id !== item.id))) {
        renderSaved();
        setStatus(`Desain "${item.nama}" dihapus.`);
      }
    });
    li.append(chips, name, open, remove);
    el.savedList.append(li);
  }
}

function saveDesign() {
  const customer = el.customer.value.trim();
  const orderNo = el.orderNo.value.trim();
  const nama = [customer || 'Tanpa nama', orderNo].filter(Boolean).join(' · ');
  const copy = structuredClone(design);
  let logoDropped = false;
  if (copy.logo && copy.logo.length > LOGO_SAVE_MAX_CHARS) {
    copy.logo = null;
    copy.logoNama = '';
    logoDropped = true;
  }
  const list = readSaved();
  list.unshift({ id: Date.now().toString(36), nama, waktu: Date.now(), customer, orderNo, design: copy });
  if (!writeSaved(list)) return;
  renderSaved();
  setStatus(logoDropped
    ? `Desain "${nama}" tersimpan tanpa logo, karena berkas logonya terlalu besar untuk disimpan di browser.`
    : `Desain "${nama}" tersimpan.`);
}

async function openSaved(item) {
  design = { ...structuredClone(DEFAULT_DESIGN), ...structuredClone(item.design) };
  design.colors = { ...DEFAULT_DESIGN.colors, ...item.design.colors };
  el.customer.value = item.customer || '';
  el.orderNo.value = item.orderNo || '';
  el.logoFile.value = '';
  await setLogo(design.logo, design.logoNama);
  syncFormUI();
  applyDesign();
  setStatus(`Desain "${item.nama}" dibuka.`);
}

async function resetDesign() {
  if (!confirm('Kembalikan semua warna, motif, tulisan, dan logo ke awal? Perubahan yang belum disimpan akan hilang.')) return;
  design = structuredClone(DEFAULT_DESIGN);
  el.logoFile.value = '';
  await setLogo(null, '');
  syncFormUI();
  applyDesign();
  setStatus('Desain dikembalikan ke awal.');
}

/* ---------- Unduh lembar persetujuan ---------- */

function downloadSheet() {
  if (!studio) return;
  const W = 1600;
  const H = 900;
  const BAND = 260;
  const display = 'Bahnschrift, "Arial Narrow", Arial, sans-serif';
  const body = '"Segoe UI", Arial, sans-serif';

  const sheet = document.createElement('canvas');
  sheet.width = W;
  sheet.height = H + BAND;
  const ctx = sheet.getContext('2d');
  ctx.drawImage(studio.snapshot(W, H), 0, 0);

  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(0, H, W, BAND);
  ctx.fillStyle = '#1b1c1e';
  ctx.fillRect(0, H, W, 3);

  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 34px ${display}`;
  ctx.fillText('Lembar persetujuan warna', 40, H + 62);
  ctx.font = `20px ${body}`;
  const customer = el.customer.value.trim() || '(belum diisi)';
  const orderNo = el.orderNo.value.trim() || '(belum diisi)';
  const tanggal = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  [`Customer: ${customer}`, `No. pesanan: ${orderNo}`, `Tanggal: ${tanggal}`].forEach((line, i) => {
    ctx.fillText(line, 40, H + 104 + i * 32, 540);
  });

  const shown = PARTS.filter((p) => (p.id !== 'motif' || design.pola !== 'polos') && (p.id !== 'teks' || design.teks.trim()));
  const chipW = 124;
  const gap = 14;
  let x = W - 40 - shown.length * chipW - (shown.length - 1) * gap;
  for (const part of shown) {
    const hex = design.colors[part.id];
    ctx.fillStyle = hex;
    ctx.fillRect(x, H + 34, chipW, 84);
    ctx.strokeStyle = 'rgba(27,28,30,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, H + 34.5, chipW - 1, 83);
    ctx.fillStyle = '#1b1c1e';
    ctx.font = `600 18px ${display}`;
    ctx.fillText(part.pendek, x, H + 144, chipW);
    ctx.fillStyle = '#51545a';
    ctx.font = `16px ${body}`;
    ctx.fillText(hex.toUpperCase(), x, H + 168, chipW);
    x += chipW + gap;
  }

  ctx.fillStyle = '#51545a';
  ctx.font = `15px ${body}`;
  ctx.fillText('Warna di layar hanya pendekatan. Cocokkan dengan kartu warna cat sebelum produksi.', 40, H + BAND - 24);

  const slug = (el.customer.value.trim() || 'desain').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'desain';
  sheet.toBlob((blob) => {
    if (!blob) {
      setStatus('Lembar gagal dibuat. Coba lagi.', true);
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `warna-truk-${slug}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setStatus(`Lembar diunduh sebagai ${a.download}.`);
  }, 'image/png');
}

/* ---------- Mulai ---------- */

function bindUI() {
  el.customColor.addEventListener('input', () => setColor(activePart, el.customColor.value));
  el.hex.addEventListener('input', () => {
    const hex = normalizeHex(el.hex.value);
    if (hex) setColor(activePart, hex);
  });
  el.hex.addEventListener('change', () => {
    const hex = normalizeHex(el.hex.value);
    if (hex) {
      el.hex.value = hex.toUpperCase();
      return;
    }
    el.hex.setAttribute('aria-invalid', 'true');
    el.hexError.hidden = false;
  });

  for (const radio of document.querySelectorAll('input[name="pola"]')) {
    radio.addEventListener('change', () => {
      design.pola = radio.value;
      applyDesign();
    });
  }
  el.teks.addEventListener('input', () => { design.teks = el.teks.value; applyDesign(); });
  el.ukuran.addEventListener('input', () => { design.ukuran = Number(el.ukuran.value); applyDesign(); });
  el.posisi.addEventListener('input', () => { design.posisi = Number(el.posisi.value); applyDesign(); });
  el.logoFile.addEventListener('change', onLogoPicked);
  el.logoRemove.addEventListener('click', () => {
    el.logoFile.value = '';
    setLogo(null, '');
    el.logoFile.focus();
  });

  el.save.addEventListener('click', saveDesign);
  el.reset.addEventListener('click', resetDesign);
  el.download.addEventListener('click', downloadSheet);
  $('panel').addEventListener('submit', (e) => e.preventDefault());

  for (const button of document.querySelectorAll('[data-view]')) {
    button.addEventListener('click', () => studio && studio.showView(button.dataset.view));
  }
  el.autoRotate.addEventListener('click', () => {
    if (!studio) return;
    const on = el.autoRotate.getAttribute('aria-pressed') !== 'true';
    el.autoRotate.setAttribute('aria-pressed', String(on));
    studio.controls.autoRotate = on;
  });
}

function setStageEnabled(enabled) {
  for (const button of document.querySelectorAll('.views button')) button.disabled = !enabled;
  el.download.disabled = !enabled;
}

buildPartList();
buildPalette();
bindUI();
syncFormUI();
renderSaved();
setStageEnabled(false);

try {
  studio = createStudio();
  applyDesign();
  el.stageStatus.hidden = true;
  setStageEnabled(true);
} catch (error) {
  console.error(error);
  el.stageStatus.textContent = 'Pratinjau 3D tidak bisa dijalankan di browser ini. Coba Chrome atau Edge versi terbaru dengan akselerasi grafis aktif.';
  el.stageStatus.classList.add('is-error');
}
