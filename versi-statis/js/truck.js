// Model truk box prosedural. Satuan meter, sumbu X ke arah depan truk, Y ke atas.
// Proporsi diukur dari foto acuan (tampak samping kanan).
import * as THREE from 'three';

const TEX_W = 2048;
const TEX_H = 752;
const FONT_BOX = 'Bahnschrift, "DIN Alternate", "Arial Narrow", Arial, sans-serif';

const BOX = { length: 5.25, height: 2.2, width: 2.15, rearX: -3.5, baseY: 0.8 };
const RAIL = { bottom: 0.24, top: 0.12, post: 0.11 };
const CAB = { rearX: 1.93, half: 0.95, roofY: 2.05 };
const FRONT_AXLE_X = 2.5;
const REAR_AXLE_X = -1.3;
const WHEEL_R = 0.39;

function paint(hex, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.42, metalness: 0.05, ...extra });
}

function mesh(geometry, material, part) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  m.receiveShadow = true;
  if (part) m.userData.part = part;
  return m;
}

function block(w, h, d, material, x, y, z, part) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material, part);
  m.position.set(x, y, z);
  return m;
}

function roundedRect(w, h, r) {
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

function polygon(points, Type = THREE.Shape) {
  const s = new Type();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

function extrude(shape, depth, bevel = 0) {
  const geo = new THREE.ExtrudeGeometry(shape, bevel
    ? { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 }
    : { depth, bevelEnabled: false, curveSegments: 28 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// Dinding samping: lembaran rata dengan alur tegak yang ditekan ke dalam. Ujung alur
// melandai sebelum rel atas dan bawah, seperti panel box di foto. UV membentang satu
// kali di seluruh sisi supaya motif, tulisan, dan logo bisa digambar di kanvas.
function corrugatedGeometry(length, height, count, depth) {
  const pitch = length / count;
  const groove = pitch * 0.26;
  const slope = 0.02;
  const xs = [[-length / 2, 0]];
  for (let i = 0; i < count; i++) {
    const mid = -length / 2 + (i + 0.5) * pitch;
    xs.push([mid - groove / 2 - slope, 0], [mid - groove / 2, 1], [mid + groove / 2, 1], [mid + groove / 2 + slope, 0]);
  }
  xs.push([length / 2, 0]);

  const margin = 0.05;
  const taper = 0.1;
  const ys = [
    [-height / 2, 0], [-height / 2 + margin, 0], [-height / 2 + margin + taper, 1],
    [height / 2 - margin - taper, 1], [height / 2 - margin, 0], [height / 2, 0],
  ];
  const zAt = (gx, gy) => depth * (1 - gx * gy);

  const pos = [];
  const uv = [];
  const push = (x, gx, y, gy) => {
    pos.push(x, y, zAt(gx, gy));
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

function sideTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, texture };
}

// Profil putar [jari-jari, posisi aksial]; aksial positif menghadap ke luar truk.
function lathe(points, material, part, outward) {
  const geo = new THREE.LatheGeometry(points.map(([r, a]) => new THREE.Vector2(r, a)), 40);
  const m = mesh(geo, material, part);
  m.rotation.x = (outward * Math.PI) / 2;
  return m;
}

const RIM_PROFILE = {
  // Roda depan: piringan cembung dengan naf menonjol.
  depan: [[0, 0.1], [0.06, 0.1], [0.085, 0.075], [0.13, 0.06], [0.19, 0.03], [0.205, 0.07], [0.222, 0.1], [0.222, -0.1], [0, -0.1]],
  // Roda belakang luar: piringan cekung dalam.
  belakang: [[0, -0.03], [0.075, -0.03], [0.095, -0.055], [0.185, -0.065], [0.205, 0.06], [0.222, 0.1], [0.222, -0.1], [0, -0.1]],
  dalam: [[0, 0.08], [0.222, 0.08], [0.222, -0.1], [0, -0.1]],
};

function buildWheel(mats, outward, style) {
  const g = new THREE.Group();
  // Klik pada ban ikut memilih velg, karena roda dipilih sebagai satu kesatuan.
  g.add(lathe([[0.2, -0.12], [0.33, -0.12], [0.375, -0.095], [WHEEL_R, -0.05], [WHEEL_R, 0.05], [0.375, 0.095], [0.33, 0.12], [0.2, 0.12]], mats.ban, 'velg', outward));
  g.add(lathe(RIM_PROFILE[style], mats.velg, 'velg', outward));
  if (style === 'dalam') return g;

  const front = style === 'depan';
  const nutR = front ? 0.105 : 0.125;
  const nutA = front ? 0.078 : -0.048;
  const holeR = front ? 0.163 : 0.158;
  const holeA = front ? 0.046 : -0.058;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const nut = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.03, 6), mats.baja);
    nut.rotation.x = Math.PI / 2;
    nut.position.set(Math.cos(a) * nutR, Math.sin(a) * nutR, outward * nutA);
    const hole = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), mats.lubang);
    hole.rotation.x = Math.PI / 2;
    hole.position.set(Math.cos(a + Math.PI / 6) * holeR, Math.sin(a + Math.PI / 6) * holeR, outward * holeA);
    g.add(nut, hole);
  }
  const cap = mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 16), mats.baja);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = outward * (front ? 0.11 : -0.02);
  g.add(cap);
  return g;
}

function buildCab(mats) {
  const g = new THREE.Group();
  const { rearX, half, roofY } = CAB;
  const side = half + 0.003;

  // Profil samping kabin: atap rendah, kaca depan landai, lengkung spakbor di roda depan.
  const r = 0.52;
  const arch = { x: FRONT_AXLE_X, y: WHEEL_R };
  const rearAngle = Math.PI - Math.asin((0.8 - arch.y) / r);
  const frontAngle = Math.asin((0.52 - arch.y) / r);
  const s = new THREE.Shape();
  s.moveTo(rearX, 0.8);
  s.lineTo(arch.x + r * Math.cos(rearAngle), 0.8);
  s.absarc(arch.x, arch.y, r, rearAngle, frontAngle, true);
  s.lineTo(3.44, 0.52);
  s.lineTo(3.48, 0.75);
  s.lineTo(3.47, 1.22);
  s.lineTo(3.4, 1.3);
  s.lineTo(3.07, 1.99);
  s.quadraticCurveTo(3.04, roofY, 2.93, roofY);
  s.lineTo(rearX, roofY);
  s.lineTo(rearX, 0.8);
  g.add(mesh(extrude(s, half * 2 - 0.06, 0.03), mats.kabin, 'kabin'));

  // Rumah roda gelap di balik lengkung spakbor.
  const well = mesh(new THREE.CylinderGeometry(0.478, 0.478, half * 2 - 0.02, 36, 1, true), mats.gelap);
  well.rotation.x = Math.PI / 2;
  well.position.set(arch.x, arch.y, 0);
  g.add(well);

  // Lis spakbor hitam mengikuti lengkung roda.
  const flare = new THREE.Shape();
  flare.absarc(arch.x, arch.y, 0.6, frontAngle - 0.05, rearAngle + 0.05, false);
  flare.absarc(arch.x, arch.y, 0.485, rearAngle + 0.05, frontAngle - 0.05, true);
  const flareGeo = extrude(flare, 0.04);

  const sideGlass = new THREE.ShapeGeometry(polygon([[2.22, 1.36], [3.27, 1.36], [3.02, 1.9], [2.22, 1.9]]));
  const visor = new THREE.ShapeGeometry(polygon([[2.2, 1.87], [3.05, 1.87], [3.01, 1.975], [2.2, 1.975]]));
  const valance = new THREE.ShapeGeometry(polygon([[3.03, 0.5], [3.45, 0.5], [3.48, 0.7], [3.06, 0.7]]));
  for (const sign of [1, -1]) {
    const flareMesh = mesh(flareGeo, mats.hitam);
    flareMesh.position.z = sign * (half + 0.01);
    const glass = new THREE.Mesh(sideGlass, mats.kaca);
    glass.position.z = sign * side;
    const visorMesh = new THREE.Mesh(visor, mats.trim);
    visorMesh.position.z = sign * (side + 0.004);
    const valanceMesh = new THREE.Mesh(valance, mats.trim);
    valanceMesh.position.z = sign * side;
    g.add(flareMesh, glass, visorMesh, valanceMesh);

    g.add(block(0.13, 0.035, 0.02, mats.hitam, 2.31, 1.22, sign * (half + 0.008)));
    g.add(block(0.006, 1.12, 0.004, mats.celah, 2.05, 1.44, sign * (half + 0.001)));
    // Spion tegak di tiang depan.
    g.add(block(0.03, 0.03, 0.2, mats.hitam, 3.4, 1.76, sign * (half + 0.08)));
    g.add(block(0.03, 0.03, 0.2, mats.hitam, 3.4, 1.46, sign * (half + 0.08)));
    g.add(block(0.05, 0.36, 0.13, mats.hitam, 3.42, 1.61, sign * (half + 0.17)));
    // Lampu depan dan sein.
    g.add(block(0.02, 0.15, 0.3, mats.lampu, 3.503, 0.82, sign * 0.7));
    g.add(block(0.02, 0.15, 0.08, mats.reflektor, 3.5, 0.82, sign * 0.89));
  }

  // Kaca depan mengikuti kemiringan muka kabin.
  const tilt = Math.atan2(0.33, 0.69);
  const windshield = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(1.7, 0.64, 0.06)), mats.kaca);
  windshield.position.set(3.235 + Math.cos(tilt) * 0.034, 1.645 + Math.sin(tilt) * 0.034, 0);
  windshield.rotation.set(0, Math.PI / 2, tilt, 'ZYX');
  g.add(windshield);

  g.add(block(0.02, 0.14, 1.06, mats.hitam, 3.505, 1.0, 0));
  g.add(block(0.12, 0.22, half * 2 + 0.02, mats.bumper, 3.47, 0.56, 0));

  // Deflektor angin: cangkang melengkung dari depan atap ke setinggi box, sisinya terbuka.
  const d = new THREE.Shape();
  d.moveTo(rearX - 0.03, roofY + 0.02);
  d.lineTo(3.0, roofY + 0.02);
  d.absellipse(rearX - 0.03, roofY + 0.02, 1.1, 0.66, 0, Math.PI / 2, false);
  d.lineTo(rearX - 0.03, roofY + 0.02);
  g.add(mesh(extrude(d, 1.56, 0.03), mats.kabin, 'kabin'));
  const opening = new THREE.ShapeGeometry(polygon([[1.94, 2.12], [2.5, 2.12], [2.08, 2.58], [1.94, 2.63]]));
  for (const sign of [1, -1]) {
    const o = new THREE.Mesh(opening, mats.gelap);
    o.position.z = sign * 0.813;
    g.add(o);
  }

  // Saluran udara hitam di celah antara kabin dan box.
  g.add(block(0.1, 1.1, 0.14, mats.hitam, 1.84, 1.38, 0.72));
  return g;
}

function buildChassis(mats) {
  const g = new THREE.Group();
  const add = (...args) => g.add(block(...args));
  const boxMid = BOX.rearX + BOX.length / 2;

  for (const z of [0.4, -0.4]) add(5.6, 0.18, 0.08, mats.sasis, -0.55, 0.61, z, 'sasis');
  for (const x of [-3.1, -2.2, -0.5, 0.6, 1.6]) add(0.08, 0.12, 0.8, mats.sasis, x, 0.61, 0, 'sasis');
  add(BOX.length - 0.3, 0.1, 0.92, mats.sasis, boxMid, 0.75, 0, 'sasis');

  // Mesin, tangki, dan kotak aki supaya kolong tidak kosong.
  add(1.2, 0.45, 0.76, mats.gelap, 2.55, 0.74, 0);
  add(0.75, 0.34, 0.4, mats.gelap, 0.95, 0.52, 0.7);
  add(0.5, 0.32, 0.34, mats.gelap, 0.3, 0.53, 0.72);
  add(0.55, 0.32, 0.36, mats.gelap, 0.9, 0.53, -0.72);

  for (const [x, radius] of [[FRONT_AXLE_X, 0.05], [REAR_AXLE_X, 0.07]]) {
    const axle = mesh(new THREE.CylinderGeometry(radius, radius, 1.7, 12), mats.gelap);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(x, WHEEL_R, 0);
    g.add(axle);
  }
  const diff = mesh(new THREE.SphereGeometry(0.18, 16, 12), mats.gelap);
  diff.position.set(REAR_AXLE_X, WHEEL_R, 0);
  g.add(diff);

  for (const sign of [1, -1]) {
    const z = sign * (BOX.width / 2 - 0.06);
    // Pita hitam tepat di bawah rel box.
    add(BOX.length - 0.34, 0.13, 0.04, mats.sasis, boxMid, 0.735, z, 'sasis');

    // Pelindung samping di antara roda: batang hitam dengan lis berwarna di tepi bawah.
    const midLen = FRONT_AXLE_X - REAR_AXLE_X - 1.2;
    const midX = (FRONT_AXLE_X + REAR_AXLE_X) / 2 - 0.03;
    add(midLen, 0.1, 0.04, mats.sasis, midX, 0.43, z, 'sasis');
    add(midLen, 0.035, 0.05, mats.lis, midX, 0.362, z, 'lis');
    for (const dx of [-midLen / 2 + 0.25, 0, midLen / 2 - 0.25]) add(0.04, 0.25, 0.04, mats.sasis, midX + dx, 0.58, z - sign * 0.03, 'sasis');

    // Pelindung belakang roda, menanjak ke arah ekor seperti di foto.
    const rear = new THREE.Group();
    const rearLen = 1.42;
    rear.add(block(rearLen, 0.1, 0.04, mats.sasis, 0, 0, 0, 'sasis'));
    rear.add(block(rearLen, 0.035, 0.05, mats.lis, 0, -0.068, 0, 'lis'));
    rear.position.set(REAR_AXLE_X - 0.6 - rearLen / 2, 0.47, z);
    rear.rotation.z = -0.06;
    g.add(rear);
    for (const x of [-3.15, -2.6, -2.05]) add(0.04, 0.2, 0.04, mats.sasis, x, 0.6, z - sign * 0.03, 'sasis');

    add(0.015, 0.5, 0.5, mats.karet, REAR_AXLE_X - 0.5, 0.43, sign * 0.78);
    add(0.015, 0.36, 0.3, mats.karet, FRONT_AXLE_X - 0.56, 0.42, sign * 0.82);
    add(0.03, 0.09, 0.26, mats.lampuBelakang, BOX.rearX + 0.04, 0.68, sign * 0.8);
    add(0.05, 0.22, 0.05, mats.sasis, BOX.rearX + 0.1, 0.6, sign * 0.4, 'sasis');
  }
  add(0.07, 0.1, 2.0, mats.sasis, BOX.rearX + 0.08, 0.5, 0, 'sasis');

  // Roda: tunggal di depan, ganda di belakang.
  for (const sign of [1, -1]) {
    const front = buildWheel(mats, sign, 'depan');
    front.position.set(FRONT_AXLE_X, WHEEL_R, sign * 0.81);
    const outer = buildWheel(mats, sign, 'belakang');
    outer.position.set(REAR_AXLE_X, WHEEL_R, sign * 0.9);
    const inner = buildWheel(mats, sign, 'dalam');
    inner.position.set(REAR_AXLE_X, WHEEL_R, sign * 0.64);
    g.add(front, outer, inner);
  }
  return g;
}

function buildBox(mats, sides) {
  const g = new THREE.Group();
  const { length: L, height: H, width: W, rearX, baseY } = BOX;
  const add = (...args) => g.add(block(...args));

  // Bentuk samping box dengan sudut terpotong miring, seperti siku rangka di foto.
  const cb = 0.14;
  const ct = 0.09;
  const outline = [[cb, 0], [L - cb, 0], [L, cb], [L, H - ct], [L - ct, H], [ct, H], [0, H - ct], [0, cb]];

  const core = mesh(extrude(polygon(outline), W - 0.14), mats.box, 'box');
  core.position.set(rearX, baseY, 0);
  g.add(core);

  const panelL = L - RAIL.post * 2;
  const panelH = H - RAIL.bottom - RAIL.top;
  const frameShape = polygon(outline);
  frameShape.holes.push(polygon([[RAIL.post, RAIL.bottom], [L - RAIL.post, RAIL.bottom], [L - RAIL.post, H - RAIL.top], [RAIL.post, H - RAIL.top]], THREE.Path));
  const frameGeo = extrude(frameShape, 0.05);
  const panelGeo = corrugatedGeometry(panelL, panelH, 16, 0.035);

  for (const [sign, side] of [[1, sides.kanan], [-1, sides.kiri]]) {
    const frame = mesh(frameGeo, mats.box, 'box');
    frame.position.set(rearX, baseY, sign * (W / 2 - 0.025));
    g.add(frame);

    const panel = mesh(panelGeo, side.material, 'box');
    panel.position.set(rearX + L / 2, baseY + RAIL.bottom + panelH / 2, sign * (W / 2 - 0.05));
    if (sign < 0) panel.rotation.y = Math.PI;
    g.add(panel);

    for (let i = 0; i < 7; i++) {
      const x = rearX + 0.5 + (i * (L - 1.1)) / 6;
      add(0.2, 0.045, 0.006, mats.reflektor, x, baseY + 0.115, sign * (W / 2 + 0.003));
    }
    // Pelat nama karoseri (polos) di ujung depan rel bawah.
    add(0.17, 0.075, 0.006, mats.pelat, rearX + L - 0.24, baseY + 0.13, sign * (W / 2 + 0.003));
    for (const y of [0.45, 1.1, 1.75]) add(0.03, 0.1, 0.05, mats.baja, rearX - 0.01, baseY + y, sign * (W / 2 - 0.05));
    add(0.012, 0.07, 0.12, mats.lampuBelakang, rearX - 0.006, baseY + H - 0.06, sign * (W / 2 - 0.2));
  }

  // Pintu belakang dua daun dengan batang pengunci.
  const doorH = H - 0.34;
  const doorW = W / 2 - 0.14;
  const doorY = baseY + H / 2 + 0.03;
  for (const sign of [1, -1]) {
    add(0.025, doorH, doorW, mats.box, rearX - 0.0125, doorY, sign * (doorW / 2 + 0.006), 'box');
    for (const z of [0.16, 0.66]) {
      const rod = mesh(new THREE.CylinderGeometry(0.014, 0.014, doorH + 0.14, 10), mats.baja);
      rod.position.set(rearX - 0.04, doorY, sign * z);
      g.add(rod);
      add(0.02, 0.04, 0.2, mats.baja, rearX - 0.05, baseY + 0.95, sign * (z + 0.08));
      for (const y of [-doorH / 2 + 0.03, doorH / 2 - 0.03]) add(0.03, 0.05, 0.06, mats.baja, rearX - 0.04, doorY + y, sign * z);
    }
  }
  add(0.027, doorH, 0.012, mats.celah, rearX - 0.0125, doorY, 0);
  return g;
}

function fitFont(ctx, text, size, maxWidth) {
  ctx.font = `700 ${size}px ${FONT_BOX}`;
  const width = ctx.measureText(text).width;
  if (width <= maxWidth) return { size, width };
  const scaled = Math.floor((size * maxWidth) / width);
  ctx.font = `700 ${scaled}px ${FONT_BOX}`;
  return { size: scaled, width: ctx.measureText(text).width };
}

function drawSide(ctx, design, logo, mirror) {
  const W = TEX_W;
  const H = TEX_H;
  const { colors } = design;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = colors.box;
  ctx.fillRect(0, 0, W, H);

  // Motif dicerminkan di sisi kiri supaya arahnya sama terhadap kabin.
  ctx.save();
  if (mirror) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = colors.motif;
  if (design.pola === 'strip') {
    ctx.fillRect(0, H * 0.6, W, H * 0.14);
    ctx.fillRect(0, H * 0.77, W, H * 0.02);
  } else if (design.pola === 'dua') {
    ctx.fillRect(0, H * 0.62, W, H * 0.38);
  } else if (design.pola === 'miring') {
    ctx.beginPath();
    ctx.moveTo(W * 0.56, H);
    ctx.lineTo(W * 0.8, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const text = design.teks.trim();
  if (!text && !logo) return;

  const scale = design.ukuran / 100;
  const centerY = H * (0.85 - 0.7 * (design.posisi / 100));
  let textSize = Math.round(H * (0.09 + 0.3 * scale));
  let logoH = logo ? Math.round(text ? textSize * 1.5 : H * (0.18 + 0.5 * scale)) : 0;
  let logoW = logo ? (logoH * logo.naturalWidth) / Math.max(1, logo.naturalHeight) : 0;
  const gap = logo && text ? textSize * 0.4 : 0;
  const maxWidth = W * 0.9;

  if (logoW > maxWidth * (text ? 0.4 : 1)) {
    const k = (maxWidth * (text ? 0.4 : 1)) / logoW;
    logoW *= k;
    logoH *= k;
  }
  let textW = 0;
  if (text) {
    const fitted = fitFont(ctx, text, textSize, maxWidth - logoW - gap);
    textSize = fitted.size;
    textW = fitted.width;
  }
  let x = (W - (logoW + gap + textW)) / 2;
  if (logo) {
    ctx.drawImage(logo, x, centerY - logoH / 2, logoW, logoH);
    x += logoW + gap;
  }
  if (text) {
    ctx.fillStyle = colors.teks;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, x, centerY + textSize * 0.04);
  }
}

export function buildTruck() {
  const mats = {
    box: paint('#f4f4f1'),
    kabin: paint('#f4f4f1'),
    sasis: paint('#18191b', { roughness: 0.72 }),
    lis: paint('#1f8fd6'),
    velg: paint('#1e1f21', { roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }),
    ban: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.92, side: THREE.DoubleSide }),
    karet: new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.9 }),
    hitam: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.6 }),
    trim: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.6, side: THREE.DoubleSide }),
    bumper: new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.7 }),
    gelap: new THREE.MeshStandardMaterial({ color: '#232527', roughness: 0.8, side: THREE.DoubleSide }),
    lubang: new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 1 }),
    celah: new THREE.MeshStandardMaterial({ color: '#4a4c50', roughness: 0.8 }),
    pelat: new THREE.MeshStandardMaterial({ color: '#6c7075', roughness: 0.5, metalness: 0.4 }),
    baja: new THREE.MeshStandardMaterial({ color: '#9a9ea3', roughness: 0.38, metalness: 0.75 }),
    kaca: new THREE.MeshStandardMaterial({ color: '#141a20', roughness: 0.08, metalness: 0.6, side: THREE.DoubleSide }),
    lampu: new THREE.MeshStandardMaterial({ color: '#eef2f4', roughness: 0.2, emissive: '#6d7377' }),
    lampuBelakang: new THREE.MeshStandardMaterial({ color: '#b3211f', roughness: 0.3, emissive: '#3d0a09' }),
    reflektor: new THREE.MeshStandardMaterial({ color: '#f08a1c', roughness: 0.35, emissive: '#4a2603' }),
  };

  const sides = { kanan: sideTexture(), kiri: sideTexture() };
  for (const side of Object.values(sides)) {
    side.material = new THREE.MeshStandardMaterial({ map: side.texture, roughness: 0.42, metalness: 0.05 });
  }

  const group = new THREE.Group();
  group.add(buildChassis(mats), buildCab(mats), buildBox(mats, sides));

  return {
    group,
    setPartColor(part, hex) {
      if (mats[part] && ['box', 'kabin', 'sasis', 'lis', 'velg'].includes(part)) mats[part].color.set(hex);
    },
    drawSides(design, logo) {
      drawSide(sides.kanan.canvas.getContext('2d'), design, logo, false);
      drawSide(sides.kiri.canvas.getContext('2d'), design, logo, true);
      sides.kanan.texture.needsUpdate = true;
      sides.kiri.texture.needsUpdate = true;
    },
  };
}
