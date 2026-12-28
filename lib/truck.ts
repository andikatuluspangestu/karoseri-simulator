// Model truk box prosedural. Satuan meter, sumbu X ke arah depan truk, Y ke atas.
// Proporsi kabin standar dan box diukur dari foto acuan (tampak samping kanan).
import * as THREE from 'three';
import { accessoryApplies, type AccessoryId, type BodyPartId, type BodyType, type CabType, type Design, type ItemKind, type WheelCount } from './design';
import { drawPattern } from './patterns';

const TEX_W = 2048;

interface BodyDims {
  length: number;
  height: number;
  width: number;
  rearX: number;
  baseY: number;
}

/** Body truk sasis tunggal. */
const BOX: BodyDims = { length: 5.25, height: 2.2, width: 2.15, rearX: -3.5, baseY: 0.8 };
/** Body semi trailer: lebih panjang, lebih tinggi, dan duduk lebih tinggi di atas meja putar. */
const TRAILER: BodyDims = { length: 9.6, height: 2.5, width: 2.45, rearX: -7.7, baseY: 1.32 };
/** Kepala penarik dibangun seukuran truk biasa lalu diperbesar sebesar ini. */
const TRACTOR_SCALE = 1.25;
const BOX_FRONT_X = BOX.rearX + BOX.length;
const RAIL = { bottom: 0.24, top: 0.12, post: 0.11 };
const CAB_REAR_X = 1.93;
const WHEEL_R = 0.39;
const ARCH_R = 0.52;
/** Jarak puncak deflektor di bawah atap body. */
const DEFLECTOR_DROP = 0.27;

type Point = readonly [number, number];
type Mat = THREE.Material;
type WheelStyle = 'depan' | 'belakang' | 'dalam';

/** Kotak pembatas tulisan atau logo di sisi box, dalam satuan 0 sampai 1. */
export interface ItemRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
type ItemRects = Partial<Record<ItemKind, ItemRect>>;

interface CabSpec {
  half: number;
  roofY: number;
  /** Titik akhir atap di depan, tempat lengkung menuju kaca depan dimulai. */
  roofFrontX: number;
  cornerX: number;
  axleX: number;
  railFrontX: number;
  rearBottomY: number;
  frontBottomY: number;
  /** Garis muka kabin dari bawah ke atas. Dua titik terakhir adalah dasar dan puncak kaca depan. */
  front: Point[];
  glass: Point[];
  extraGlass?: Point[];
  rainGuard: Point[];
  handle: Point;
  seams: ReadonlyArray<{ x: number; y0: number; y1: number }>;
  mirror: Point;
  lightsY: number;
  grille: { y: number; h: number; w: number };
  windshieldWidth: number;
}

const CAB_SPECS: Record<CabType, CabSpec> = {
  // Kabin pendek di atas mesin, seperti unit di foto acuan.
  standar: {
    half: 0.95, roofY: 2.05, roofFrontX: 2.93, cornerX: 3.04, axleX: 2.5, railFrontX: 2.25,
    rearBottomY: 0.8, frontBottomY: 0.52,
    front: [[3.44, 0.52], [3.48, 0.75], [3.47, 1.22], [3.4, 1.3], [3.07, 1.99]],
    glass: [[2.22, 1.36], [3.27, 1.36], [3.02, 1.9], [2.22, 1.9]],
    rainGuard: [[2.2, 1.87], [3.05, 1.87], [3.01, 1.975], [2.2, 1.975]],
    handle: [2.31, 1.22],
    seams: [{ x: 2.05, y0: 0.88, y1: 2.0 }],
    mirror: [3.42, 1.61],
    lightsY: 0.82, grille: { y: 1.0, h: 0.14, w: 1.06 }, windshieldWidth: 1.7,
  },
  // Kabin tidur: lebih panjang, lebih lebar, atap tinggi, kaca depan lebih tegak.
  tinggi: {
    half: 1.02, roofY: 2.5, roofFrontX: 3.3, cornerX: 3.46, axleX: 2.72, railFrontX: 2.5,
    rearBottomY: 0.8, frontBottomY: 0.52,
    front: [[3.72, 0.52], [3.76, 0.78], [3.75, 1.3], [3.7, 1.38], [3.5, 2.2]],
    glass: [[2.75, 1.42], [3.6, 1.42], [3.44, 2.05], [2.75, 2.05]],
    extraGlass: [[2.1, 1.6], [2.5, 1.6], [2.5, 2.0], [2.1, 2.0]],
    rainGuard: [[2.73, 2.02], [3.47, 2.02], [3.44, 2.12], [2.73, 2.12]],
    handle: [2.84, 1.3],
    seams: [{ x: 2.6, y0: 0.88, y1: 2.2 }],
    mirror: [3.7, 1.78],
    lightsY: 0.88, grille: { y: 1.1, h: 0.2, w: 1.24 }, windshieldWidth: 1.84,
  },
  // Kap mesin di depan kabin, gandar depan di bawah kap.
  moncong: {
    half: 0.95, roofY: 2.1, roofFrontX: 2.68, cornerX: 2.8, axleX: 3.55, railFrontX: 4.2,
    rearBottomY: 0.62, frontBottomY: 0.55,
    front: [[4.3, 0.55], [4.34, 0.8], [4.33, 1.22], [4.22, 1.4], [3.2, 1.52], [3.12, 1.56], [2.84, 2.04]],
    glass: [[2.12, 1.5], [3.0, 1.5], [2.78, 1.95], [2.12, 1.95]],
    rainGuard: [[2.1, 1.92], [2.82, 1.92], [2.78, 2.02], [2.1, 2.02]],
    handle: [2.25, 1.36],
    seams: [{ x: 2.05, y0: 0.7, y1: 2.0 }, { x: 3.07, y0: 0.7, y1: 1.5 }],
    mirror: [3.12, 1.74],
    lightsY: 0.98, grille: { y: 1.06, h: 0.3, w: 0.95 }, windshieldWidth: 1.7,
  },
};

function paint(hex: string, extra: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.42, metalness: 0.05, ...extra });
}

function createMaterials() {
  const std = (params: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(params);
  return {
    box: paint('#f4f4f1'),
    kabin: paint('#f4f4f1'),
    sasis: paint('#18191b', { roughness: 0.72 }),
    lis: paint('#1f8fd6'),
    velg: paint('#1e1f21', { roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }),
    ban: std({ color: '#141516', roughness: 0.92, side: THREE.DoubleSide }),
    karet: std({ color: '#141516', roughness: 0.9 }),
    hitam: std({ color: '#17181a', roughness: 0.6 }),
    trim: std({ color: '#17181a', roughness: 0.6, side: THREE.DoubleSide }),
    bumper: std({ color: '#2b2d30', roughness: 0.7 }),
    gelap: std({ color: '#232527', roughness: 0.8, side: THREE.DoubleSide }),
    lubang: std({ color: '#08090a', roughness: 1 }),
    lantai: std({ color: '#5b4a3a', roughness: 0.85 }),
    celah: std({ color: '#4a4c50', roughness: 0.8 }),
    pelat: std({ color: '#6c7075', roughness: 0.5, metalness: 0.4 }),
    baja: std({ color: '#9a9ea3', roughness: 0.38, metalness: 0.75 }),
    kaca: std({ color: '#141a20', roughness: 0.08, metalness: 0.6, side: THREE.DoubleSide }),
    lampu: std({ color: '#eef2f4', roughness: 0.2, emissive: '#6d7377' }),
    lampuBelakang: std({ color: '#b3211f', roughness: 0.3, emissive: '#3d0a09' }),
    reflektor: std({ color: '#f08a1c', roughness: 0.35, emissive: '#4a2603' }),
  };
}

type Materials = ReturnType<typeof createMaterials>;

interface Side {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  material: THREE.MeshStandardMaterial;
}

function mesh(geometry: THREE.BufferGeometry, material: Mat, part?: BodyPartId) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  m.receiveShadow = true;
  if (part) m.userData.part = part;
  return m;
}

function block(w: number, h: number, d: number, material: Mat, x: number, y: number, z: number, part?: BodyPartId) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material, part);
  m.position.set(x, y, z);
  return m;
}

/** Silinder dengan sumbu sejajar lebar truk (Z) atau panjang truk (X). */
function rod(radiusA: number, radiusB: number, length: number, axis: 'x' | 'z', material: Mat, x: number, y: number, z: number, segments = 16) {
  const m = mesh(new THREE.CylinderGeometry(radiusA, radiusB, length, segments), material);
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  else m.rotation.z = -Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function trace<T extends THREE.Path>(target: T, points: readonly Point[]): T {
  points.forEach(([x, y], i) => (i ? target.lineTo(x, y) : target.moveTo(x, y)));
  target.closePath();
  return target;
}

const polygon = (points: readonly Point[]) => trace(new THREE.Shape(), points);

function extrude(shape: THREE.Shape, depth: number, bevel = 0) {
  const geo = new THREE.ExtrudeGeometry(
    shape,
    bevel
      ? { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 }
      : { depth, bevelEnabled: false, curveSegments: 28 },
  );
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// Dinding samping: lembaran rata dengan alur tegak yang ditekan ke dalam. Ujung alur
// melandai sebelum rel atas dan bawah, seperti panel box di foto. UV membentang satu
// kali di seluruh sisi supaya motif, tulisan, dan logo bisa digambar di kanvas.
function corrugatedGeometry(length: number, height: number, count: number, depth: number) {
  const pitch = length / count;
  const groove = pitch * 0.26;
  const slope = 0.02;
  const xs: Point[] = [[-length / 2, 0]];
  for (let i = 0; i < count; i++) {
    const mid = -length / 2 + (i + 0.5) * pitch;
    xs.push([mid - groove / 2 - slope, 0], [mid - groove / 2, 1], [mid + groove / 2, 1], [mid + groove / 2 + slope, 0]);
  }
  xs.push([length / 2, 0]);

  const margin = 0.05;
  const taper = 0.1;
  const ys: Point[] = [
    [-height / 2, 0], [-height / 2 + margin, 0], [-height / 2 + margin + taper, 1],
    [height / 2 - margin - taper, 1], [height / 2 - margin, 0], [height / 2, 0],
  ];

  const pos: number[] = [];
  const uv: number[] = [];
  const push = (x: number, gx: number, y: number, gy: number) => {
    pos.push(x, y, depth * (1 - gx * gy));
    uv.push((x + length / 2) / length, (y + height / 2) / height);
  };
  for (let i = 0; i < xs.length - 1; i++) {
    const [xa, ga] = xs[i];
    const [xb, gb] = xs[i + 1];
    for (let j = 0; j < ys.length - 1; j++) {
      const [ya, ha] = ys[j];
      const [yb, hb] = ys[j + 1];
      push(xa, ga, ya, ha); push(xb, gb, ya, ha); push(xb, gb, yb, hb);
      push(xa, ga, ya, ha); push(xb, gb, yb, hb); push(xa, ga, yb, hb);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function createSide(): Side {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = 752;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.42, metalness: 0.05 });
  return { canvas, texture, material };
}

// Profil putar [jari-jari, posisi aksial]; aksial positif menghadap ke luar truk.
function lathe(points: readonly Point[], material: Mat, outward: number, part?: BodyPartId) {
  const geo = new THREE.LatheGeometry(points.map(([r, a]) => new THREE.Vector2(r, a)), 40);
  const m = mesh(geo, material, part);
  m.rotation.x = (outward * Math.PI) / 2;
  return m;
}

const TIRE_PROFILE: Point[] = [
  [0.2, -0.12], [0.33, -0.12], [0.375, -0.095], [WHEEL_R, -0.05],
  [WHEEL_R, 0.05], [0.375, 0.095], [0.33, 0.12], [0.2, 0.12],
];

const RIM_PROFILE: Record<WheelStyle, Point[]> = {
  // Roda depan dan roda belakang tunggal: piringan cembung dengan naf menonjol.
  depan: [[0, 0.1], [0.06, 0.1], [0.085, 0.075], [0.13, 0.06], [0.19, 0.03], [0.205, 0.07], [0.222, 0.1], [0.222, -0.1], [0, -0.1]],
  // Roda belakang luar pada susunan ganda: piringan cekung dalam.
  belakang: [[0, -0.03], [0.075, -0.03], [0.095, -0.055], [0.185, -0.065], [0.205, 0.06], [0.222, 0.1], [0.222, -0.1], [0, -0.1]],
  dalam: [[0, 0.08], [0.222, 0.08], [0.222, -0.1], [0, -0.1]],
};

function buildWheel(mats: Materials, outward: number, style: WheelStyle) {
  const g = new THREE.Group();
  // Klik pada ban ikut memilih velg, karena roda dipilih sebagai satu kesatuan.
  g.add(lathe(TIRE_PROFILE, mats.ban, outward, 'velg'));
  g.add(lathe(RIM_PROFILE[style], mats.velg, outward, 'velg'));
  if (style === 'dalam') return g;

  const front = style === 'depan';
  const nutR = front ? 0.105 : 0.125;
  const nutA = front ? 0.078 : -0.048;
  const holeR = front ? 0.163 : 0.158;
  const holeA = front ? 0.046 : -0.058;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.add(rod(0.013, 0.013, 0.03, 'z', mats.baja, Math.cos(a) * nutR, Math.sin(a) * nutR, outward * nutA, 6));
    const b = a + Math.PI / 6;
    g.add(rod(0.02, 0.02, 0.012, 'z', mats.lubang, Math.cos(b) * holeR, Math.sin(b) * holeR, outward * holeA, 12));
  }
  g.add(rod(0.045, 0.05, 0.03, 'z', mats.baja, 0, 0, outward * (front ? 0.11 : -0.02)));
  return g;
}

/** @param deflectorTop Tinggi puncak deflektor, mengikuti tinggi body di belakang kabin. */
function buildCab(mats: Materials, spec: CabSpec, acc: ReadonlySet<AccessoryId>, deflectorTop: number) {
  const g = new THREE.Group();
  const { half, roofY, axleX } = spec;
  const side = half + 0.003;
  const rearX = CAB_REAR_X;
  const [frontBottomX] = spec.front[0];
  const frontX = Math.max(...spec.front.map(([x]) => x)) + 0.025;

  // Profil samping kabin dengan lengkung spakbor di atas roda depan.
  const arch = { x: axleX, y: WHEEL_R };
  const rearAngle = Math.PI - Math.asin((spec.rearBottomY - arch.y) / ARCH_R);
  const frontAngle = Math.asin((spec.frontBottomY - arch.y) / ARCH_R);
  const s = new THREE.Shape();
  s.moveTo(rearX, spec.rearBottomY);
  s.lineTo(arch.x + ARCH_R * Math.cos(rearAngle), spec.rearBottomY);
  s.absarc(arch.x, arch.y, ARCH_R, rearAngle, frontAngle, true);
  for (const [x, y] of spec.front) s.lineTo(x, y);
  s.quadraticCurveTo(spec.cornerX, roofY, spec.roofFrontX, roofY);
  s.lineTo(rearX, roofY);
  s.lineTo(rearX, spec.rearBottomY);
  g.add(mesh(extrude(s, half * 2 - 0.06, 0.03), mats.kabin, 'kabin'));

  // Rumah roda gelap di balik lengkung spakbor.
  // Hanya setengah atas, supaya tidak menggantung di bawah kabin yang lantainya tinggi.
  const well = mesh(new THREE.CylinderGeometry(0.478, 0.478, half * 2 - 0.02, 24, 1, true, Math.PI / 2, Math.PI), mats.gelap);
  well.rotation.x = Math.PI / 2;
  well.position.set(arch.x, arch.y, 0);
  g.add(well);

  // Lis spakbor hitam mengikuti lengkung roda.
  const flare = new THREE.Shape();
  flare.absarc(arch.x, arch.y, 0.6, frontAngle - 0.05, rearAngle + 0.05, false);
  flare.absarc(arch.x, arch.y, 0.485, rearAngle + 0.05, frontAngle - 0.05, true);
  const flareGeo = extrude(flare, 0.04);

  const glassGeo = new THREE.ShapeGeometry(polygon(spec.glass));
  const extraGeo = spec.extraGlass ? new THREE.ShapeGeometry(polygon(spec.extraGlass)) : null;
  const guardGeo = new THREE.ShapeGeometry(polygon(spec.rainGuard));
  const valanceX = axleX + 0.53;
  const fy = spec.frontBottomY;
  const valanceGeo = new THREE.ShapeGeometry(polygon([
    [valanceX, fy - 0.02], [frontBottomX + 0.01, fy - 0.02], [frontBottomX + 0.04, fy + 0.18], [valanceX + 0.03, fy + 0.18],
  ]));
  const flat = (geometry: THREE.BufferGeometry, material: Mat, z: number) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.z = z;
    return m;
  };
  const [mx, my] = spec.mirror;
  for (const sign of [1, -1]) {
    const flareMesh = mesh(flareGeo, mats.hitam);
    flareMesh.position.z = sign * (half + 0.01);
    g.add(flareMesh, flat(glassGeo, mats.kaca, sign * side), flat(guardGeo, mats.trim, sign * (side + 0.004)), flat(valanceGeo, mats.trim, sign * side));
    if (extraGeo) g.add(flat(extraGeo, mats.kaca, sign * side));

    g.add(block(0.13, 0.035, 0.02, mats.hitam, spec.handle[0], spec.handle[1], sign * (half + 0.008)));
    for (const seam of spec.seams) {
      g.add(block(0.006, seam.y1 - seam.y0, 0.004, mats.celah, seam.x, (seam.y0 + seam.y1) / 2, sign * (half + 0.001)));
    }
    // Spion tegak di tiang depan.
    g.add(block(0.03, 0.03, 0.2, mats.hitam, mx - 0.02, my + 0.15, sign * (half + 0.08)));
    g.add(block(0.03, 0.03, 0.2, mats.hitam, mx - 0.02, my - 0.15, sign * (half + 0.08)));
    g.add(block(0.05, 0.36, 0.13, mats.hitam, mx, my, sign * (half + 0.17)));
    // Lampu depan dan sein.
    g.add(block(0.02, 0.15, 0.3, mats.lampu, frontX - 0.007, spec.lightsY, sign * (half - 0.25)));
    g.add(block(0.02, 0.15, 0.08, mats.reflektor, frontX - 0.01, spec.lightsY, sign * (half - 0.06)));
  }

  // Kaca depan mengikuti kemiringan muka kabin.
  const [bx, by] = spec.front[spec.front.length - 2];
  const [tx, ty] = spec.front[spec.front.length - 1];
  const glassLen = Math.hypot(tx - bx, ty - by);
  const tilt = Math.atan2(bx - tx, ty - by);
  const windshield = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(spec.windshieldWidth, glassLen * 0.84, 0.06)), mats.kaca);
  windshield.position.set((bx + tx) / 2 + Math.cos(tilt) * 0.034, (by + ty) / 2 + Math.sin(tilt) * 0.034, 0);
  windshield.rotation.set(0, Math.PI / 2, tilt, 'ZYX');
  g.add(windshield);

  g.add(block(0.02, spec.grille.h, spec.grille.w, mats.hitam, frontX, spec.grille.y, 0));
  const bumperX = frontBottomX + 0.03;
  g.add(block(0.12, 0.22, half * 2 + 0.02, mats.bumper, bumperX, fy + 0.04, 0));

  // Saluran udara hitam di celah antara kabin dan box.
  const pipeH = roofY - 0.95;
  g.add(block(0.1, pipeH, 0.14, mats.hitam, 1.84, 0.83 + pipeH / 2, half - 0.23));

  /* ---------- Aksesori kabin ---------- */

  if (acc.has('deflektor')) {
    // Cangkang melengkung dari depan atap ke setinggi box, sisinya terbuka.
    const baseX = rearX - 0.03;
    const baseY = roofY + 0.02;
    const rx = Math.min(1.1, spec.roofFrontX - baseX);
    const ry = deflectorTop - baseY;
    const dHalf = Math.min(0.78, half - 0.17);
    const d = new THREE.Shape();
    d.moveTo(baseX, baseY);
    d.lineTo(baseX + rx, baseY);
    d.absellipse(baseX, baseY, rx, ry, 0, Math.PI / 2, false, 0);
    d.lineTo(baseX, baseY);
    g.add(mesh(extrude(d, dHalf * 2, 0.03), mats.kabin, 'kabin'));
    const opening = new THREE.ShapeGeometry(polygon([
      [baseX + rx * 0.036, baseY + ry * 0.076], [baseX + rx * 0.545, baseY + ry * 0.076],
      [baseX + rx * 0.164, baseY + ry * 0.773], [baseX + rx * 0.036, baseY + ry * 0.848],
    ]));
    for (const sign of [1, -1]) g.add(flat(opening, mats.gelap, sign * (dHalf + 0.033)));
  }

  if (acc.has('visor')) {
    // Pelindung silau di atas kaca depan, condong ke depan.
    const visor = block(0.26, 0.03, spec.windshieldWidth + 0.08, mats.trim, tx + 0.1, ty + 0.03, 0);
    visor.rotation.z = -0.28;
    g.add(visor);
  }

  if (acc.has('lampuAtap')) {
    const lx = (spec.roofFrontX + tx) / 2 + 0.03;
    const ly = roofY + 0.1;
    g.add(block(0.06, 0.04, 1.3, mats.hitam, lx - 0.02, roofY + 0.03, 0));
    for (const z of [-0.5, -0.17, 0.17, 0.5]) {
      g.add(rod(0.08, 0.07, 0.09, 'x', mats.hitam, lx, ly, z, 20));
      g.add(rod(0.066, 0.066, 0.012, 'x', mats.lampu, lx + 0.046, ly, z, 20));
    }
  }

  if (acc.has('klakson')) {
    for (const sign of [1, -1]) {
      const z = sign * (half - 0.07);
      const hx = spec.roofFrontX - 0.42;
      g.add(rod(0.055, 0.018, 0.4, 'x', mats.baja, hx, roofY + 0.085, z, 16));
      g.add(block(0.05, 0.05, 0.04, mats.hitam, hx - 0.12, roofY + 0.04, z));
    }
  }

  if (acc.has('bullbar')) {
    const x = bumperX + 0.13;
    const y0 = fy - 0.08;
    const height = 0.66;
    for (const z of [-0.42, 0.42]) g.add(block(0.05, height, 0.05, mats.baja, x, y0 + height / 2, z));
    for (const y of [y0 + 0.06, y0 + 0.36, y0 + height]) g.add(rod(0.028, 0.028, half * 2 - 0.1, 'z', mats.baja, x, y, 0, 12));
    for (const z of [-0.42, 0.42]) g.add(block(0.12, 0.05, 0.05, mats.baja, x - 0.06, fy + 0.04, z));
  }
  return g;
}

function buildChassis(mats: Materials, spec: CabSpec, wheels: WheelCount, acc: ReadonlySet<AccessoryId>) {
  const g = new THREE.Group();
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));
  const boxMid = BOX.rearX + BOX.length / 2;
  const frontAxle = spec.axleX;
  const rearAxles = wheels === 10 ? [-0.85, -2.0] : [-1.3];
  const firstRear = rearAxles[0];
  const lastRear = rearAxles[rearAxles.length - 1];

  const railRear = -3.35;
  const railLen = spec.railFrontX - railRear;
  for (const z of [0.4, -0.4]) add(railLen, 0.18, 0.08, mats.sasis, railRear + railLen / 2, 0.61, z, 'sasis');
  for (const x of [-3.1, -2.2, -0.5, 0.6, 1.6]) add(0.08, 0.12, 0.8, mats.sasis, x, 0.61, 0, 'sasis');
  add(BOX.length - 0.3, 0.1, 0.92, mats.sasis, boxMid, 0.75, 0, 'sasis');

  // Mesin, tangki, dan kotak aki supaya kolong tidak kosong.
  add(1.2, 0.45, 0.76, mats.gelap, frontAxle + 0.05, 0.74, 0);
  add(0.72, 0.34, 0.4, mats.gelap, 1.2, 0.52, 0.7);
  add(0.55, 0.32, 0.36, mats.gelap, 1.15, 0.53, -0.72);
  if (!acc.has('banSerep')) add(0.5, 0.32, 0.34, mats.gelap, 0.3, 0.53, 0.72);

  g.add(rod(0.05, 0.05, 1.7, 'z', mats.gelap, frontAxle, WHEEL_R, 0, 12));
  for (const x of rearAxles) {
    g.add(rod(0.07, 0.07, 1.7, 'z', mats.gelap, x, WHEEL_R, 0, 12));
    const diff = mesh(new THREE.SphereGeometry(0.18, 16, 12), mats.gelap);
    diff.position.set(x, WHEEL_R, 0);
    g.add(diff);
  }

  const midStart = firstRear + 0.57;
  const midEnd = Math.min(frontAxle - 0.63, BOX_FRONT_X + 0.12);
  const midLen = midEnd - midStart;
  const midX = (midStart + midEnd) / 2;
  const rearStart = BOX.rearX + 0.18;
  const rearEnd = lastRear - 0.6;
  const rearLen = rearEnd - rearStart;

  for (const sign of [1, -1]) {
    const z = sign * (BOX.width / 2 - 0.06);
    // Pita hitam tepat di bawah rel box.
    add(BOX.length - 0.34, 0.13, 0.04, mats.sasis, boxMid, 0.735, z, 'sasis');

    // Pelindung samping di antara roda: batang hitam dengan lis berwarna di tepi bawah.
    add(midLen, 0.1, 0.04, mats.sasis, midX, 0.43, z, 'sasis');
    add(midLen, 0.035, 0.05, mats.lis, midX, 0.362, z, 'lis');
    for (const dx of [-midLen / 2 + 0.25, 0, midLen / 2 - 0.25]) add(0.04, 0.25, 0.04, mats.sasis, midX + dx, 0.58, z - sign * 0.03, 'sasis');

    // Pelindung belakang roda, menanjak ke arah ekor seperti di foto.
    const rear = new THREE.Group();
    rear.add(block(rearLen, 0.1, 0.04, mats.sasis, 0, 0, 0, 'sasis'));
    rear.add(block(rearLen, 0.035, 0.05, mats.lis, 0, -0.068, 0, 'lis'));
    rear.position.set((rearStart + rearEnd) / 2, 0.47, z);
    rear.rotation.z = -0.06;
    g.add(rear);
    for (const x of [rearStart + 0.17, rearEnd - 0.15]) add(0.04, 0.2, 0.04, mats.sasis, x, 0.6, z - sign * 0.03, 'sasis');

    add(0.015, 0.5, 0.5, mats.karet, lastRear - 0.5, 0.43, sign * 0.78);
    add(0.015, 0.36, 0.3, mats.karet, frontAxle - 0.56, 0.42, sign * 0.82);
    add(0.03, 0.09, 0.26, mats.lampuBelakang, BOX.rearX + 0.04, 0.68, sign * 0.8);
    add(0.05, 0.22, 0.05, mats.sasis, BOX.rearX + 0.1, 0.6, sign * 0.4, 'sasis');

    const front = buildWheel(mats, sign, 'depan');
    front.position.set(frontAxle, WHEEL_R, sign * (spec.half - 0.14));
    g.add(front);
    for (const x of rearAxles) {
      if (wheels === 4) {
        const single = buildWheel(mats, sign, 'depan');
        single.position.set(x, WHEEL_R, sign * 0.84);
        g.add(single);
      } else {
        const outer = buildWheel(mats, sign, 'belakang');
        outer.position.set(x, WHEEL_R, sign * 0.9);
        const inner = buildWheel(mats, sign, 'dalam');
        inner.position.set(x, WHEEL_R, sign * 0.64);
        g.add(outer, inner);
      }
    }
  }
  add(0.07, 0.1, 2.0, mats.sasis, BOX.rearX + 0.08, 0.5, 0, 'sasis');

  /* ---------- Aksesori sasis ---------- */

  if (acc.has('toolbox')) {
    // Kotak perkakas baja di sisi kiri, di bawah box.
    add(0.7, 0.4, 0.42, mats.pelat, 0.2, 0.5, -0.74);
    add(0.5, 0.012, 0.01, mats.hitam, 0.2, 0.6, -0.955);
    add(0.1, 0.03, 0.02, mats.baja, 0.2, 0.52, -0.96);
  }

  if (acc.has('banSerep')) {
    // Ban serep berdiri di sisi kanan, di depan roda belakang.
    const spare = buildWheel(mats, 1, 'dalam');
    spare.position.set(0.2, 0.42, 0.7);
    g.add(spare);
    add(0.06, 0.3, 0.06, mats.sasis, 0.2, 0.62, 0.6, 'sasis');
  }
  return g;
}

type SidePair = { kanan: Side; kiri: Side };

interface BodyBuild {
  group: THREE.Group;
  /** Bidang bergambar di kedua sisi, untuk seret tulisan dan logo. */
  panels: THREE.Mesh[];
  /** Sayap wing box beserta arah bukanya; kosong untuk body lain. */
  wings: Array<{ group: THREE.Group; sign: number }>;
}

const WING = { gate: 0.62, beam: 0.09 };
const BAK = { side: 0.5, floor: 0.08 };

/** Ukuran bidang gambar di sisi tiap body. Rasio ini menentukan tinggi kanvas tekstur. */
function panelSize(type: BodyType, B: BodyDims) {
  if (type === 'wing') return { length: B.length - 0.26, height: B.height - WING.gate - 0.1 };
  if (type === 'bak') return { length: B.length - 0.24, height: BAK.side - 0.1 };
  return { length: B.length - RAIL.post * 2, height: B.height - RAIL.bottom - RAIL.top };
}

function addReflectors(g: THREE.Group, mats: Materials, B: BodyDims, y: number) {
  const { length: L, width: W, rearX } = B;
  const count = Math.max(7, Math.round(L / 0.75));
  for (const sign of [1, -1]) {
    for (let i = 0; i < count; i++) {
      g.add(block(0.2, 0.045, 0.006, mats.reflektor, rearX + 0.5 + (i * (L - 1.1)) / (count - 1), y, sign * (W / 2 + 0.003)));
    }
  }
}

// Pintu belakang dua daun dengan batang pengunci, dipakai box dan wing box.
function addRearDoors(g: THREE.Group, mats: Materials, acc: ReadonlySet<AccessoryId>, B: BodyDims) {
  const { height: H, width: W, rearX, baseY } = B;
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));
  const doorH = H - 0.34;
  const doorW = W / 2 - 0.14;
  const doorY = baseY + H / 2 + 0.03;
  for (const sign of [1, -1]) {
    add(0.025, doorH, doorW, mats.box, rearX - 0.0125, doorY, sign * (doorW / 2 + 0.006), 'box');
    for (const z of [0.16, 0.66]) {
      const lockRod = mesh(new THREE.CylinderGeometry(0.014, 0.014, doorH + 0.14, 10), mats.baja);
      lockRod.position.set(rearX - 0.04, doorY, sign * z);
      g.add(lockRod);
      add(0.02, 0.04, 0.2, mats.baja, rearX - 0.05, baseY + 0.95, sign * (z + 0.08));
      for (const y of [-doorH / 2 + 0.03, doorH / 2 - 0.03]) add(0.03, 0.05, 0.06, mats.baja, rearX - 0.04, doorY + y, sign * z);
    }
    for (const y of [0.45, 1.1, 1.75]) add(0.03, 0.1, 0.05, mats.baja, rearX - 0.01, baseY + y, sign * (W / 2 - 0.05));
    add(0.012, 0.07, 0.12, mats.lampuBelakang, rearX - 0.006, baseY + H - 0.06, sign * (W / 2 - 0.2));
  }
  add(0.027, doorH, 0.012, mats.celah, rearX - 0.0125, doorY, 0);

  if (acc.has('tangga')) {
    // Tangga baja di daun pintu kanan, di antara dua batang pengunci.
    const x = rearX - 0.075;
    const y0 = baseY + 0.3;
    const height = H - 0.55;
    for (const z of [0.3, 0.54]) add(0.03, height, 0.03, mats.baja, x, y0 + height / 2, z);
    for (let i = 0; i < 6; i++) g.add(rod(0.013, 0.013, 0.24, 'z', mats.baja, x, y0 + 0.12 + (i * (height - 0.24)) / 5, 0.42, 8));
    for (const y of [y0 + 0.05, y0 + height - 0.05]) {
      for (const z of [0.3, 0.54]) add(0.05, 0.03, 0.03, mats.baja, x + 0.03, y, z);
    }
  }
}

// Box tertutup: rangka bersudut miring dengan dinding bergelombang.
function buildBoxBody(mats: Materials, sides: SidePair, acc: ReadonlySet<AccessoryId>, B: BodyDims): BodyBuild {
  const g = new THREE.Group();
  const panels: THREE.Mesh[] = [];
  const { length: L, height: H, width: W, rearX, baseY } = B;
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));

  // Bentuk samping box dengan sudut terpotong miring, seperti siku rangka di foto.
  const cb = 0.14;
  const ct = 0.09;
  const outline: Point[] = [[cb, 0], [L - cb, 0], [L, cb], [L, H - ct], [L - ct, H], [ct, H], [0, H - ct], [0, cb]];

  const core = mesh(extrude(polygon(outline), W - 0.14), mats.box, 'box');
  core.position.set(rearX, baseY, 0);
  g.add(core);

  const { length: panelL, height: panelH } = panelSize('box', B);
  const frameShape = polygon(outline);
  frameShape.holes.push(trace(new THREE.Path(), [
    [RAIL.post, RAIL.bottom], [L - RAIL.post, RAIL.bottom], [L - RAIL.post, H - RAIL.top], [RAIL.post, H - RAIL.top],
  ]));
  const frameGeo = extrude(frameShape, 0.05);
  const panelGeo = corrugatedGeometry(panelL, panelH, Math.round(panelL / 0.314), 0.035);

  for (const [sign, side] of [[1, sides.kanan], [-1, sides.kiri]] as const) {
    const frame = mesh(frameGeo, mats.box, 'box');
    frame.position.set(rearX, baseY, sign * (W / 2 - 0.025));
    g.add(frame);

    const panel = mesh(panelGeo, side.material, 'box');
    panel.position.set(rearX + L / 2, baseY + RAIL.bottom + panelH / 2, sign * (W / 2 - 0.05));
    if (sign < 0) panel.rotation.y = Math.PI;
    g.add(panel);
    panels.push(panel);

    // Pelat nama karoseri (polos) di ujung depan rel bawah.
    add(0.17, 0.075, 0.006, mats.pelat, rearX + L - 0.24, baseY + 0.13, sign * (W / 2 + 0.003));
    if (acc.has('marker')) {
      // Lampu marker kuning di sepanjang rel atas.
      for (let i = 0; i < 5; i++) {
        add(0.09, 0.04, 0.016, mats.reflektor, rearX + 0.45 + (i * (L - 0.9)) / 4, baseY + H - 0.06, sign * (W / 2 + 0.006));
      }
    }
  }
  if (acc.has('marker')) {
    for (const z of [-0.7, 0, 0.7]) add(0.016, 0.04, 0.09, mats.reflektor, rearX + L + 0.006, baseY + H - 0.06, z);
  }
  addReflectors(g, mats, B, baseY + 0.115);
  addRearDoors(g, mats, acc, B);
  return { group: g, panels, wings: [] };
}

// Wing box: pintu samping bawah tetap, sayap (dinding atas + separuh atap) berengsel di balok tengah atap.
function buildWingBody(mats: Materials, sides: SidePair, acc: ReadonlySet<AccessoryId>, B: BodyDims): BodyBuild {
  const g = new THREE.Group();
  const panels: THREE.Mesh[] = [];
  const wings: BodyBuild['wings'] = [];
  const { length: L, height: H, width: W, rearX, baseY } = B;
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));
  const cx = rearX + L / 2;
  const top = baseY + H;

  add(L, 0.06, W - 0.02, mats.lantai, cx, baseY + 0.03, 0);
  add(0.08, H, W, mats.box, rearX + L - 0.04, baseY + H / 2, 0, 'box');
  add(0.06, H, W, mats.box, rearX + 0.03, baseY + H / 2, 0, 'box');
  add(L, 0.08, WING.beam * 2, mats.box, cx, top - 0.04, 0, 'box');

  const wingL = L - 0.16;
  const sideH = H - WING.gate;
  const roofW = W / 2 - WING.beam;
  const { length: panelL, height: panelH } = panelSize('wing', B);

  for (const [sign, side] of [[1, sides.kanan], [-1, sides.kiri]] as const) {
    // Pintu samping bawah dengan pengunci.
    add(wingL, WING.gate, 0.04, mats.box, cx, baseY + WING.gate / 2, sign * (W / 2 - 0.02), 'box');
    // Celah gelap di batas pintu bawah dan sayap, supaya garis belahnya terbaca saat tertutup.
    add(wingL, 0.014, 0.044, mats.celah, cx, baseY + WING.gate - 0.004, sign * (W / 2 - 0.02));
    for (let i = 0; i < 5; i++) {
      add(0.05, 0.13, 0.02, mats.baja, rearX + 0.5 + (i * (L - 1.0)) / 4, baseY + WING.gate - 0.04, sign * (W / 2 + 0.008));
    }

    const wing = new THREE.Group();
    wing.position.set(cx, top - 0.02, sign * WING.beam);
    wing.add(block(wingL, 0.035, roofW, mats.box, 0, 0, (sign * roofW) / 2, 'box'));
    wing.add(block(wingL, sideH, 0.035, mats.box, 0, -sideH / 2, sign * (roofW - 0.0175), 'box'));
    const face = mesh(new THREE.PlaneGeometry(panelL, panelH), side.material, 'box');
    face.position.set(0, -sideH / 2, sign * (roofW + 0.002));
    if (sign < 0) face.rotation.y = Math.PI;
    wing.add(face);
    panels.push(face);
    if (acc.has('marker')) {
      for (let i = 0; i < 5; i++) {
        wing.add(block(0.09, 0.03, 0.016, mats.reflektor, -wingL / 2 + 0.35 + (i * (wingL - 0.7)) / 4, -0.03, sign * (roofW + 0.008)));
      }
    }
    g.add(wing);
    wings.push({ group: wing, sign });
  }
  if (acc.has('marker')) {
    for (const z of [-0.7, 0, 0.7]) add(0.016, 0.04, 0.09, mats.reflektor, rearX + L + 0.006, top - 0.06, z);
  }
  addReflectors(g, mats, B, baseY + 0.115);
  addRearDoors(g, mats, acc, B);
  return { group: g, panels, wings };
}

// Bak terbuka: lantai, dinding rendah, pintu belakang, dan kepala bak dengan rak pelindung kabin.
function buildBakBody(mats: Materials, sides: SidePair, B: BodyDims): BodyBuild {
  const g = new THREE.Group();
  const panels: THREE.Mesh[] = [];
  const { length: L, width: W, rearX, baseY } = B;
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));
  const cx = rearX + L / 2;
  const floorTop = baseY + BAK.floor;
  const sideH = BAK.side;
  const { length: panelL, height: panelH } = panelSize('bak', B);

  add(L, BAK.floor, W, mats.lantai, cx, baseY + BAK.floor / 2, 0);

  for (const [sign, side] of [[1, sides.kanan], [-1, sides.kiri]] as const) {
    const z = sign * (W / 2 - 0.02);
    add(L - 0.16, sideH, 0.04, mats.box, cx, floorTop + sideH / 2, z, 'box');
    add(L - 0.16, 0.05, 0.07, mats.box, cx, floorTop + sideH, z, 'box');
    for (const x of [rearX + 0.04, rearX + L - 0.04]) add(0.08, sideH + 0.07, 0.08, mats.box, x, floorTop + (sideH + 0.07) / 2, sign * (W / 2 - 0.04), 'box');

    const face = mesh(new THREE.PlaneGeometry(panelL, panelH), side.material, 'box');
    face.position.set(cx, floorTop + sideH / 2, sign * (W / 2 + 0.002));
    if (sign < 0) face.rotation.y = Math.PI;
    g.add(face);
    panels.push(face);

    // Engsel di tepi bawah dan pengunci di kedua ujung dinding.
    for (let i = 0; i < 6; i++) add(0.09, 0.045, 0.02, mats.baja, rearX + 0.45 + (i * (L - 0.9)) / 5, floorTop + 0.022, sign * (W / 2 + 0.01));
    for (const x of [rearX + 0.09, rearX + L - 0.09]) add(0.03, 0.16, 0.025, mats.baja, x, floorTop + sideH - 0.1, sign * (W / 2 + 0.012));
  }
  addReflectors(g, mats, B, baseY + BAK.floor / 2);

  // Pintu belakang bak.
  add(0.04, sideH, W - 0.16, mats.box, rearX + 0.02, floorTop + sideH / 2, 0, 'box');
  add(0.07, 0.05, W - 0.16, mats.box, rearX + 0.02, floorTop + sideH, 0, 'box');
  for (const z of [-0.6, 0.6]) add(0.02, 0.045, 0.09, mats.baja, rearX - 0.01, floorTop + 0.022, z);

  // Kepala bak dan rak pelindung kabin.
  const headH = 0.95;
  const frontX = rearX + L - 0.025;
  add(0.05, headH, W, mats.box, frontX, floorTop + headH / 2, 0, 'box');
  const rackH = 0.5;
  for (const z of [-(W / 2 - 0.03), -0.36, 0.36, W / 2 - 0.03]) add(0.05, rackH, 0.05, mats.box, frontX, floorTop + headH + rackH / 2, z, 'box');
  add(0.05, 0.05, W, mats.box, frontX, floorTop + headH + rackH, 0, 'box');
  add(0.035, 0.035, W - 0.06, mats.box, frontX, floorTop + headH + rackH / 2, 0, 'box');
  return { group: g, panels, wings: [] };
}

function scaledWheel(mats: Materials, sign: number, style: WheelStyle, x: number, z: number) {
  const wheel = buildWheel(mats, sign, style);
  wheel.scale.setScalar(TRACTOR_SCALE);
  wheel.position.set(x, WHEEL_R * TRACTOR_SCALE, z);
  return wheel;
}

// Sasis kepala penarik. Dibangun dengan ukuran truk biasa, lalu seluruh kepala diperbesar
// TRACTOR_SCALE kali supaya kabin dan rodanya sebanding dengan semi trailer.
function buildTractorChassis(mats: Materials, spec: CabSpec, rearAxles: readonly number[]) {
  const g = new THREE.Group();
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));
  const first = rearAxles[0];
  const last = rearAxles[rearAxles.length - 1];
  const mid = (first + last) / 2;

  const railRear = last - 0.75;
  const railLen = spec.railFrontX - railRear;
  for (const z of [0.4, -0.4]) add(railLen, 0.18, 0.08, mats.sasis, railRear + railLen / 2, 0.61, z, 'sasis');
  for (const x of [railRear + 0.1, mid, 1.3]) add(0.08, 0.12, 0.8, mats.sasis, x, 0.61, 0, 'sasis');
  add(1.2, 0.45, 0.76, mats.gelap, spec.axleX + 0.05, 0.74, 0);

  g.add(rod(0.05, 0.05, 1.7, 'z', mats.gelap, spec.axleX, WHEEL_R, 0, 12));
  for (const x of rearAxles) {
    g.add(rod(0.07, 0.07, 1.7, 'z', mats.gelap, x, WHEEL_R, 0, 12));
    const diff = mesh(new THREE.SphereGeometry(0.18, 16, 12), mats.gelap);
    diff.position.set(x, WHEEL_R, 0);
    g.add(diff);
  }

  for (const sign of [1, -1]) {
    const front = buildWheel(mats, sign, 'depan');
    front.position.set(spec.axleX, WHEEL_R, sign * (spec.half - 0.14));
    g.add(front);
    for (const x of rearAxles) {
      const outer = buildWheel(mats, sign, 'belakang');
      outer.position.set(x, WHEEL_R, sign * 0.9);
      const inner = buildWheel(mats, sign, 'dalam');
      inner.position.set(x, WHEEL_R, sign * 0.64);
      g.add(outer, inner);
    }
    // Pelat spakbor di atas roda belakang, lalu karet lumpur di belakangnya.
    add(first - last + 1.0, 0.03, 0.56, mats.hitam, mid, 0.83, sign * 0.77);
    add(0.015, 0.42, 0.52, mats.karet, last - 0.52, 0.6, sign * 0.77);
    add(0.015, 0.36, 0.3, mats.karet, spec.axleX - 0.56, 0.42, sign * 0.82);
    // Tangki solar silinder di samping sasis.
    g.add(rod(0.24, 0.24, 0.56, 'x', mats.baja, 1.62, 0.5, sign * 0.7, 24));
    for (const x of [1.46, 1.78]) add(0.03, 0.5, 0.5, mats.hitam, x, 0.5, sign * 0.7);
    add(0.03, 0.08, 0.22, mats.lampuBelakang, railRear + 0.02, 0.64, sign * 0.55);
  }

  // Meja putar (fifth wheel) tempat semi trailer bertumpu.
  const tableX = mid + 0.08;
  add(0.7, 0.12, 0.62, mats.sasis, tableX, 0.76, 0, 'sasis');
  const table = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 32), mats.gelap);
  table.position.set(tableX, 0.85, 0);
  g.add(table);
  return g;
}

// Rangka semi trailer: balok utama, pelat kingpin, kaki penyangga, gandar, dan pelindung samping.
function buildTrailerChassis(mats: Materials, B: BodyDims, axleCount: number, acc: ReadonlySet<AccessoryId>, kingpinX: number) {
  const g = new THREE.Group();
  const add = (...args: Parameters<typeof block>) => g.add(block(...args));
  const { length: L, width: W, rearX, baseY } = B;
  const frontX = rearX + L;
  const frameY = baseY - 0.22;
  const wheelY = WHEEL_R * TRACTOR_SCALE;

  for (const z of [0.5, -0.5]) add(L - 0.3, 0.22, 0.12, mats.sasis, rearX + L / 2, baseY - 0.11, z, 'sasis');
  for (let x = rearX + 0.6; x < frontX - 0.3; x += 1.2) add(0.08, 0.14, 0.9, mats.sasis, x, baseY - 0.1, 0, 'sasis');
  add(1.3, 0.04, 1.15, mats.sasis, kingpinX, frameY + 0.02, 0, 'sasis');

  // Gandar dihitung dari ekor: indeks 0 paling belakang.
  const axles = Array.from({ length: axleCount }, (_, i) => rearX + 1.35 + i * 1.3);
  for (const x of axles) {
    g.add(rod(0.075, 0.075, W - 0.3, 'z', mats.gelap, x, wheelY, 0, 12));
    for (const z of [0.5, -0.5]) add(0.5, frameY - wheelY, 0.1, mats.sasis, x, (frameY + wheelY) / 2, z, 'sasis');
    for (const sign of [1, -1]) {
      g.add(scaledWheel(mats, sign, 'belakang', x, sign * (W / 2 - 0.2)));
      g.add(scaledWheel(mats, sign, 'dalam', x, sign * (W / 2 - 0.53)));
    }
  }

  const legX = kingpinX - 2.1;
  const guardStart = axles[axles.length - 1] + 0.78;
  const guardEnd = legX - 0.3;
  const guardLen = guardEnd - guardStart;
  const guardX = (guardStart + guardEnd) / 2;
  for (const sign of [1, -1]) {
    const z = sign * (W / 2 - 0.06);
    add(0.02, 0.55, 0.62, mats.karet, axles[0] - 0.68, 0.55, sign * (W / 2 - 0.36));
    // Pita hitam tepat di bawah body.
    add(L - 0.34, 0.1, 0.04, mats.sasis, rearX + L / 2, baseY - 0.05, z, 'sasis');

    // Kaki penyangga, terangkat sedikit dari lantai saat trailer tergandeng.
    add(0.12, frameY - 0.14, 0.12, mats.sasis, legX, (frameY + 0.14) / 2, sign * 0.8, 'sasis');
    add(0.32, 0.04, 0.3, mats.sasis, legX, 0.12, sign * 0.8, 'sasis');

    // Pelindung samping dengan lis berwarna, di antara kaki penyangga dan gandar.
    add(guardLen, 0.1, 0.04, mats.sasis, guardX, 0.66, z, 'sasis');
    add(guardLen, 0.035, 0.05, mats.lis, guardX, 0.592, z, 'lis');
    for (const x of [guardStart + 0.3, guardX, guardEnd - 0.3]) add(0.04, frameY - 0.7, 0.04, mats.sasis, x, (frameY + 0.7) / 2, z - sign * 0.03, 'sasis');

    add(0.03, 0.1, 0.34, mats.lampuBelakang, rearX + 0.03, baseY - 0.1, sign * (W / 2 - 0.3));
    add(0.06, frameY - 0.62, 0.06, mats.sasis, rearX + 0.12, (frameY + 0.62) / 2, sign * 0.5, 'sasis');
  }
  g.add(rod(0.03, 0.03, 1.6, 'z', mats.sasis, legX, 0.75, 0, 10));
  add(0.08, 0.12, W - 0.1, mats.sasis, rearX + 0.1, 0.62, 0, 'sasis');

  if (acc.has('toolbox')) {
    // Kotak perkakas baja di sisi kiri trailer.
    const z = -(W / 2 - 0.32);
    add(0.9, 0.5, 0.5, mats.pelat, legX - 1.0, 0.85, z);
    add(0.7, 0.012, 0.01, mats.hitam, legX - 1.0, 0.98, z - 0.255);
    add(0.1, 0.03, 0.02, mats.baja, legX - 1.0, 0.88, z - 0.26);
  }
  if (acc.has('banSerep')) {
    // Ban serep berdiri di sisi kanan trailer.
    const spare = scaledWheel(mats, 1, 'dalam', legX - 1.0, W / 2 - 0.34);
    spare.position.y = 0.72;
    g.add(spare);
    add(0.08, frameY - 0.9, 0.08, mats.sasis, legX - 1.0, (frameY + 0.9) / 2, W / 2 - 0.5, 'sasis');
  }
  return g;
}

function fitFont(ctx: CanvasRenderingContext2D, font: string, text: string, size: number, maxWidth: number) {
  ctx.font = `700 ${size}px ${font}`;
  const width = ctx.measureText(text).width;
  if (width <= maxWidth) return { size, width };
  const scaled = Math.floor((size * maxWidth) / width);
  ctx.font = `700 ${scaled}px ${font}`;
  return { size: scaled, width: ctx.measureText(text).width };
}

const clamp01 = (v: number) => Math.min(0.98, Math.max(0.02, v));

function drawSide(ctx: CanvasRenderingContext2D, design: Design, logo: HTMLImageElement | null, mirror: boolean, font: string): ItemRects {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const { colors } = design;
  // Dinding bak rendah, jadi tulisan dan logo memakai porsi tinggi yang lebih besar.
  const low = design.body === 'bak';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.box;
  ctx.fillRect(0, 0, W, H);

  // Motif dicerminkan di sisi kiri supaya arahnya sama terhadap kabin.
  ctx.save();
  if (mirror) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  drawPattern(ctx, W, H, design.pola, colors.motif);
  ctx.restore();

  const rects: ItemRects = {};
  const rect = (cx: number, cy: number, w: number, h: number): ItemRect => ({
    x0: (cx - w / 2) / W, y0: (cy - h / 2) / H, x1: (cx + w / 2) / W, y1: (cy + h / 2) / H,
  });

  if (logo) {
    let h = H * (low ? 0.4 + 0.55 * (design.logoUkuran / 100) : 0.15 + 0.6 * (design.logoUkuran / 100));
    let w = (h * logo.naturalWidth) / Math.max(1, logo.naturalHeight);
    if (w > W * 0.9) {
      h *= (W * 0.9) / w;
      w = W * 0.9;
    }
    const cx = clamp01(design.logoPos.x) * W;
    const cy = clamp01(design.logoPos.y) * H;
    ctx.drawImage(logo, cx - w / 2, cy - h / 2, w, h);
    rects.logo = rect(cx, cy, w, h);
  }

  const text = design.teks.trim();
  if (text) {
    const wanted = Math.round(H * (low ? 0.3 + 0.6 * (design.teksUkuran / 100) : 0.08 + 0.32 * (design.teksUkuran / 100)));
    const { size, width } = fitFont(ctx, font, text, wanted, W * 0.94);
    const cx = clamp01(design.teksPos.x) * W;
    const cy = clamp01(design.teksPos.y) * H;
    ctx.fillStyle = colors.teks;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy + size * 0.04);
    rects.teks = rect(cx, cy, width, size * 0.9);
  }
  return rects;
}

export interface Truck {
  group: THREE.Group;
  /** Menerapkan desain. Mengembalikan true bila bingkai kamera perlu dihitung ulang (bentuk truk atau posisi sayap berubah). */
  apply(design: Design, logo: HTMLImageElement | null): boolean;
  /** Menggerakkan sayap wing box menuju posisi tujuannya. Dipanggil tiap bingkai. */
  tick(delta: number, instant: boolean): void;
  /** Kotak pembatas truk dengan sayap pada posisi tujuan, bukan posisi di tengah gerakan. */
  bounds(): THREE.Box3;
  /** Dua panel sisi box, untuk mendeteksi seretan tulisan dan logo. */
  panels(): readonly THREE.Mesh[];
  /** Benda di titik tertentu pada sisi box (0 sampai 1, y dari atas). Tulisan didahulukan karena digambar di atas logo. */
  itemAt(x: number, y: number): { kind: ItemKind; cx: number; cy: number } | null;
  dispose(): void;
}

const BODY: BodyPartId[] = ['box', 'kabin', 'sasis', 'lis', 'velg'];
const WING_OPEN = THREE.MathUtils.degToRad(82);

/** @param font Keluarga huruf CSS untuk tulisan di sisi box. */
export function buildTruck(font: string): Truck {
  const mats = createMaterials();
  const sides = { kanan: createSide(), kiri: createSide() };
  const group = new THREE.Group();
  let panelMeshes: THREE.Mesh[] = [];
  let wings: BodyBuild['wings'] = [];
  let wingAngle = 0;
  let wingTarget = 0;
  let shapeKey = '';
  let rects: ItemRects = {};

  const disposeMeshes = () => {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    group.clear();
  };

  // Sayap kanan berputar ke arah negatif sumbu X, sayap kiri sebaliknya, supaya keduanya membuka ke atas.
  const poseWings = (angle: number) => {
    for (const wing of wings) wing.group.rotation.x = -wing.sign * angle;
  };

  function rebuild(design: Design) {
    disposeMeshes();
    const spec = CAB_SPECS[design.kabin];
    const acc = new Set(design.aksesori.filter((id) => accessoryApplies(id, design.body)));

    // Tinggi kanvas mengikuti rasio bidang gambar body yang dipilih.
    const trailer = design.jenis === 'trailer';
    const dims = trailer ? TRAILER : BOX;
    const panel = panelSize(design.body, dims);
    const texH = Math.round((TEX_W * panel.height) / panel.length);
    for (const side of Object.values(sides)) {
      if (side.canvas.height === texH) continue;
      side.canvas.height = texH;
      side.texture.dispose();
    }

    const body = design.body === 'wing' ? buildWingBody(mats, sides, acc, dims)
      : design.body === 'bak' ? buildBakBody(mats, sides, dims)
      : buildBoxBody(mats, sides, acc, dims);
    panelMeshes = body.panels;
    wings = body.wings;
    const deflectorTop = dims.baseY + dims.height - DEFLECTOR_DROP;

    if (!trailer) {
      group.add(buildChassis(mats, spec, design.ban, acc), buildCab(mats, spec, acc, deflectorTop), body.group);
      return;
    }
    // 14 ban: penarik satu gandar belakang. 18 dan 22 ban: penarik dua gandar. 22 ban: trailer tiga gandar.
    const rearAxles = design.ban === 14 ? [0.55] : [0.85, -0.25];
    const tractor = new THREE.Group();
    tractor.add(buildTractorChassis(mats, spec, rearAxles), buildCab(mats, spec, acc, deflectorTop / TRACTOR_SCALE));
    tractor.scale.setScalar(TRACTOR_SCALE);
    const kingpinX = ((rearAxles[0] + rearAxles[rearAxles.length - 1]) / 2 + 0.08) * TRACTOR_SCALE;
    group.add(tractor, buildTrailerChassis(mats, dims, design.ban === 22 ? 3 : 2, acc, kingpinX), body.group);
  }

  return {
    group,
    apply(design, logo) {
      const key = `${design.jenis}|${design.body}|${design.kabin}|${design.ban}|${[...design.aksesori].sort().join(',')}`;
      const rebuilt = key !== shapeKey;
      const target = design.body === 'wing' && design.sayapTerbuka ? WING_OPEN : 0;
      const posed = target !== wingTarget;
      wingTarget = target;
      if (rebuilt) {
        rebuild(design);
        shapeKey = key;
        wingAngle = target;
        poseWings(wingAngle);
      }
      for (const part of BODY) mats[part].color.set(design.colors[part]);
      for (const [side, mirror] of [[sides.kanan, false], [sides.kiri, true]] as const) {
        const ctx = side.canvas.getContext('2d');
        if (ctx) {
          const drawn = drawSide(ctx, design, logo, mirror, font);
          if (!mirror) rects = drawn;
        }
        side.texture.needsUpdate = true;
      }
      return rebuilt || posed;
    },
    tick(delta, instant) {
      if (wingAngle === wingTarget) return;
      const diff = wingTarget - wingAngle;
      wingAngle += Math.sign(diff) * Math.min(Math.abs(diff), instant ? Infinity : delta * 1.6);
      poseWings(wingAngle);
    },
    bounds() {
      poseWings(wingTarget);
      const box = new THREE.Box3().setFromObject(group);
      poseWings(wingAngle);
      return box;
    },
    panels: () => panelMeshes,
    itemAt(x, y) {
      for (const kind of ['teks', 'logo'] as const) {
        const r = rects[kind];
        // Area tangkap sedikit dilebihkan supaya mudah diraih dengan jari.
        if (r && x >= r.x0 - 0.01 && x <= r.x1 + 0.01 && y >= r.y0 - 0.03 && y <= r.y1 + 0.03) {
          return { kind, cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2 };
        }
      }
      return null;
    },
    dispose() {
      disposeMeshes();
      for (const material of Object.values(mats)) material.dispose();
      for (const side of Object.values(sides)) {
        side.texture.dispose();
        side.material.dispose();
      }
    },
  };
}
