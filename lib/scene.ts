// Adegan showroom: panggung gelap, lampu sorot, kamera orbit, seret tulisan dan logo,
// serta render untuk lembar unduhan.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BodyPartId, Design, ItemKind } from './design';
import { buildTruck } from './truck';

export type ViewName = 'serong' | 'kanan' | 'depan' | 'kiri' | 'belakang';

export const VIEW_NAMES: ReadonlyArray<{ id: ViewName; nama: string }> = [
  { id: 'serong', nama: 'Serong' },
  { id: 'kanan', nama: 'Kanan' },
  { id: 'depan', nama: 'Depan' },
  { id: 'kiri', nama: 'Kiri' },
  { id: 'belakang', nama: 'Belakang' },
];

/** Harus sama dengan --stage di globals.css supaya kanvas menyatu dengan halaman. */
export const STAGE_COLOR = '#0d0e10';
const SHEET_COLOR = '#e6e3dc';

const VIEWS: Record<ViewName, [number, number, number]> = {
  serong: [0.62, 0.24, 0.74],
  kanan: [0, 0.06, 1],
  depan: [1, 0.08, 0.02],
  kiri: [0, 0.06, -1],
  belakang: [-1, 0.1, 0.02],
};

export interface StudioOptions {
  /** Keluarga huruf CSS untuk tulisan di sisi box. */
  font: string;
  onPick(part: BodyPartId): void;
  /** Dipanggil selama tulisan atau logo diseret; x dan y adalah titik tengah baru (0 sampai 1). */
  onMoveItem(kind: ItemKind, x: number, y: number): void;
}

export interface Studio {
  apply(design: Design, logo: HTMLImageElement | null): void;
  showView(name: ViewName, animate?: boolean): void;
  setAutoRotate(on: boolean): void;
  /** Mengizinkan tulisan dan logo diseret langsung di sisi box. */
  setItemDrag(on: boolean): void;
  /** Render satu bingkai berlatar terang untuk lembar persetujuan. */
  snapshot(width: number, height: number): HTMLCanvasElement;
  dispose(): void;
}

// Lantai panggung: terang di bawah truk lalu memudar ke latar, seperti sorotan lampu showroom.
function spotlightAlpha() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#bdbdbd');
    g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return new THREE.CanvasTexture(canvas);
}

export function createStudio(canvas: HTMLCanvasElement, options: StudioOptions): Studio {
  const host = canvas.parentElement;
  if (!host) throw new Error('Kanvas belum terpasang di halaman.');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const backdrop = new THREE.Color(STAGE_COLOR);
  scene.background = backdrop;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.45;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xa39d90, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(7, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  // Cahaya pengisi dari arah berlawanan supaya sisi yang membelakangi lampu utama tetap terbaca warnanya.
  const fill = new THREE.DirectionalLight(0xffffff, 2);
  fill.position.set(-6, 2.5, -5);
  scene.add(key, key.target, fill);

  const alpha = spotlightAlpha();
  const floorMaterial = new THREE.MeshStandardMaterial({ color: '#3b3d42', roughness: 0.9, transparent: true, alphaMap: alpha });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Cincin meja putar showroom: memberi skala dan pijakan pada truk.
  const ringMaterial = new THREE.MeshBasicMaterial({ color: '#5a5d63', toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.5, 5.54, 96), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.003;
  scene.add(ring);

  const truck = buildTruck(options.font);
  scene.add(truck.group);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
  const target = new THREE.Vector3(0, 1.45, 0);
  // Ukuran truk berubah menurut jenis kabin, jadi bingkai kamera mengikuti kotak pembatasnya.
  const extent = { halfLength: 3.8, halfWidth: 1.25, top: 3.0 };
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minDistance = 5;
  controls.maxDistance = 80;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.autoRotateSpeed = 1.5;

  // Jarak kamera supaya seluruh truk muat untuk arah pandang dan rasio layar tertentu.
  function fitPosition(direction: THREE.Vector3, aspect = camera.aspect) {
    const d = direction.clone().normalize();
    const vf = THREE.MathUtils.degToRad(camera.fov) / 2;
    const hf = Math.atan(Math.tan(vf) * aspect);
    const halfW = Math.abs(d.z) * extent.halfLength + Math.abs(d.x) * extent.halfWidth;
    const halfH = Math.max(target.y, extent.top - target.y) + 0.25 + Math.abs(d.y) * 3;
    const depth = Math.abs(d.x) * extent.halfLength + Math.abs(d.z) * extent.halfWidth;
    const dist = Math.max(halfW / Math.tan(hf), halfH / Math.tan(vf)) * 1.12 + depth;
    return target.clone().addScaledVector(d, dist);
  }
  const viewPosition = (name: ViewName) => fitPosition(new THREE.Vector3(...VIEWS[name]));

  interface Tween {
    from: THREE.Spherical;
    to: THREE.Spherical;
    dTheta: number;
    start: number;
    duration: number;
  }
  let tween: Tween | null = null;

  function goTo(position: THREE.Vector3, animate: boolean) {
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
    tween = { from, to, dTheta, start: performance.now(), duration: 560 };
  }
  const cancelTween = () => { tween = null; };
  controls.addEventListener('start', cancelTween);

  function orbitBy(dTheta: number, dPhi: number, zoom: number) {
    tween = null;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    s.theta += dTheta;
    s.phi = THREE.MathUtils.clamp(s.phi + dPhi, 0.25, controls.maxPolarAngle);
    s.radius = THREE.MathUtils.clamp(s.radius * zoom, controls.minDistance, controls.maxDistance);
    // Saat diputar lewat keyboard, mundurkan kamera bila truk tidak lagi muat di layar.
    if (zoom === 1) s.radius = Math.max(s.radius, fitPosition(new THREE.Vector3().setFromSpherical(s)).distanceTo(target));
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(s));
    controls.update();
  }

  function resize() {
    const w = host!.clientWidth;
    const h = host!.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  camera.position.copy(viewPosition('serong'));
  controls.update();

  // Setelah bentuk truk berubah, geser titik bidik ke tengah truk dan pastikan seluruhnya muat.
  let framed = false;
  function reframe() {
    const bounds = truck.bounds();
    if (bounds.isEmpty()) return;
    const offset = camera.position.clone().sub(target);
    // Perbandingan jarak sekarang terhadap jarak pas sebelum bentuk berubah, supaya tingkat zoom pengguna terbawa.
    const zoom = offset.length() / fitPosition(offset).distanceTo(target);
    extent.halfLength = (bounds.max.x - bounds.min.x) / 2 + 0.1;
    extent.halfWidth = Math.max(1.25, (bounds.max.z - bounds.min.z) / 2 + 0.1);
    extent.top = bounds.max.y;
    target.x = (bounds.max.x + bounds.min.x) / 2;
    // Titik bidik naik untuk unit yang tinggi (trailer, sayap terbuka) supaya tetap di tengah layar.
    target.y = THREE.MathUtils.clamp(bounds.max.y / 2, 1.45, 1.95);
    controls.target.copy(target);

    // Lantai, cincin, dan bayangan mengikuti panjang unit; trailer jauh lebih panjang dari truk.
    const reach = extent.halfLength + 1.7;
    ring.position.x = target.x;
    ring.scale.setScalar(reach / 5.5);
    floor.position.x = target.x;
    floor.scale.setScalar(Math.max(1, reach / 5.5));
    key.position.set(target.x + 7, 9, 6);
    key.target.position.set(target.x, 0, 0);
    key.target.updateMatrixWorld();
    const shadowReach = Math.max(7, extent.halfLength + 2.5);
    Object.assign(key.shadow.camera, { left: -shadowReach, right: shadowReach, top: shadowReach, bottom: -shadowReach });
    key.shadow.camera.updateProjectionMatrix();
    const fitted = fitPosition(offset);
    if (!framed) {
      framed = true;
      goTo(fitted, false);
      return;
    }
    // Pertahankan sudut dan tingkat zoom pilihan pengguna pada ukuran unit yang baru.
    const distance = THREE.MathUtils.clamp(fitted.distanceTo(target) * zoom, controls.minDistance, controls.maxDistance);
    goTo(target.clone().addScaledVector(offset.normalize(), distance), true);
  }

  let lastFrame = performance.now();
  renderer.setAnimationLoop((now: number) => {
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
    truck.tick(delta, reducedMotion.matches);
    controls.update(delta);
    renderer.render(scene, camera);
  });

  const raycaster = new THREE.Raycaster();
  function aim(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(
      new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1),
      camera,
    );
  }

  /* ---------- Seret tulisan dan logo ---------- */

  let dragEnabled = false;
  let drag: { kind: ItemKind; dx: number; dy: number; pointerId: number } | null = null;

  // Titik pada sisi box di bawah penunjuk, dalam satuan kanvas (0 sampai 1, y dari atas).
  function panelPoint(e: PointerEvent, panelsOnly: boolean) {
    aim(e);
    const panels = truck.panels();
    const hit = (panelsOnly ? raycaster.intersectObjects([...panels], false) : raycaster.intersectObject(truck.group, true))[0];
    if (!hit?.uv || !panels.includes(hit.object as THREE.Mesh)) return null;
    return { x: hit.uv.x, y: 1 - hit.uv.y };
  }

  // Didaftarkan pada fase tangkap supaya seretan benda tidak ikut memutar kamera.
  const onDragStart = (e: PointerEvent) => {
    if (!dragEnabled || e.button !== 0) return;
    const p = panelPoint(e, false);
    const item = p && truck.itemAt(p.x, p.y);
    if (!p || !item) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    drag = { kind: item.kind, dx: p.x - item.cx, dy: p.y - item.cy, pointerId: e.pointerId };
    controls.enabled = false;
    tween = null;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  const onDragMove = (e: PointerEvent) => {
    if (drag) {
      const p = panelPoint(e, true);
      if (p) {
        options.onMoveItem(drag.kind, THREE.MathUtils.clamp(p.x - drag.dx, 0.02, 0.98), THREE.MathUtils.clamp(p.y - drag.dy, 0.02, 0.98));
      }
      return;
    }
    if (dragEnabled && e.pointerType === 'mouse' && e.buttons === 0) {
      const p = panelPoint(e, false);
      canvas.style.cursor = p && truck.itemAt(p.x, p.y) ? 'move' : '';
    }
  };
  const onDragEnd = (e: PointerEvent) => {
    if (!drag) return;
    if (canvas.hasPointerCapture(drag.pointerId)) canvas.releasePointerCapture(drag.pointerId);
    drag = null;
    controls.enabled = true;
    canvas.style.cursor = e.pointerType === 'mouse' ? 'move' : '';
  };

  /* ---------- Klik memilih bagian, keyboard memutar ---------- */

  let down: { x: number; y: number } | null = null;
  const onPointerDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
  const onPointerUp = (e: PointerEvent) => {
    const start = down;
    down = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
    aim(e);
    const hit = raycaster.intersectObject(truck.group, true)[0];
    const part = hit?.object.userData.part as BodyPartId | undefined;
    if (part) options.onPick(part);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = Math.PI / 18;
    const moves: Record<string, [number, number, number]> = {
      ArrowLeft: [-step, 0, 1], ArrowRight: [step, 0, 1], ArrowUp: [0, -step / 2, 1], ArrowDown: [0, step / 2, 1],
      '+': [0, 0, 0.9], '=': [0, 0, 0.9], '-': [0, 0, 1.1],
    };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    orbitBy(...move);
  };
  canvas.addEventListener('pointerdown', onDragStart, { capture: true });
  canvas.addEventListener('pointermove', onDragMove);
  canvas.addEventListener('pointerup', onDragEnd);
  canvas.addEventListener('pointercancel', onDragEnd);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('keydown', onKeyDown);

  function snapshot(width: number, height: number) {
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    // Lembar memakai latar terang supaya hemat tinta dan enak dibaca saat dicetak.
    backdrop.set(SHEET_COLOR);
    floorMaterial.color.set('#cfccc4');
    ring.visible = false;
    // Rapatkan kamera ke truk untuk bingkai lembar, tanpa mengubah sudut yang dipilih.
    const screenPosition = camera.position.clone();
    camera.position.copy(fitPosition(screenPosition.clone().sub(target), width / height));
    camera.lookAt(target);
    renderer.render(scene, camera);

    const copy = document.createElement('canvas');
    copy.width = width;
    copy.height = height;
    copy.getContext('2d')?.drawImage(renderer.domElement, 0, 0);

    backdrop.set(STAGE_COLOR);
    floorMaterial.color.set('#3b3d42');
    ring.visible = true;
    camera.position.copy(screenPosition);
    camera.lookAt(target);
    renderer.setPixelRatio(ratio);
    resize();
    renderer.render(scene, camera);
    return copy;
  }

  return {
    apply(design, logo) {
      if (truck.apply(design, logo)) reframe();
    },
    showView: (name, animate = true) => goTo(viewPosition(name), animate),
    setAutoRotate(on) {
      controls.autoRotate = on;
    },
    setItemDrag(on) {
      dragEnabled = on;
      if (!on) canvas.style.cursor = '';
    },
    snapshot,
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDragStart, { capture: true });
      canvas.removeEventListener('pointermove', onDragMove);
      canvas.removeEventListener('pointerup', onDragEnd);
      canvas.removeEventListener('pointercancel', onDragEnd);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('keydown', onKeyDown);
      controls.removeEventListener('start', cancelTween);
      controls.dispose();
      truck.dispose();
      floor.geometry.dispose();
      floorMaterial.dispose();
      alpha.dispose();
      ring.geometry.dispose();
      ringMaterial.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
