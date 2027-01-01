import {
  AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  ExtrudeGeometry, Group, HemisphereLight, IcosahedronGeometry, Material, Mesh, MeshLambertMaterial, MeshStandardMaterial, Object3D,
  PCFSoftShadowMap, PerspectiveCamera, Raycaster, RingGeometry, SRGBColorSpace, Scene, ShadowMaterial, Shape, SphereGeometry, TorusGeometry,
  Vector2, WebGLRenderer,
} from 'three';

export type Shop = { slug: string; name: string; href: string };
type Opts = { shops: Shop[]; still: boolean; onHover: (s: Shop | null, x: number, y: number) => void; onPick: (s: Shop) => void };

const C = {
  ink: '#10284a', orange: '#fa812f', cream: '#fff3e6', brick: '#b5482f', brick2: '#c65f3c', brick3: '#a63d33', tile: '#6d2a1e', wood: '#4b2a1a',
  road: '#1c3b66', grass: '#5f9a5b', leaf: '#2f6b3e', snow: '#ffffff', rock: '#5f7fae', rock2: '#7d9ac4', teal: '#1f9e93', yellow: '#f6c453', white: '#ffffff', red: '#c8102e',
};
/** What is painted on each shop's board. */
const BOARD: Record<string, string> = {
  ecommerce: 'पसल', services: 'घर सेवा', parcel: 'पार्सल', food: 'खाजा घर', grocery: 'किराना', pharmacy: 'औषधि', wholesale: 'थोक', stays: 'होटल',
};

const mats = new Map<string, MeshStandardMaterial>();
const mat = (c: string) => {
  let m = mats.get(c);
  if (!m) { m = new MeshStandardMaterial({ color: c, roughness: 0.85 }); mats.set(c, m); }
  return m;
};
function add(parent: Object3D, geo: BufferGeometry, color: string | Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new Mesh(geo, typeof color === 'string' ? mat(color) : color);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (r: number, h: number, r2 = r, n = 20) => new CylinderGeometry(r2, r, h, n);

function board(text: string) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = C.cream; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = C.ink; g.lineWidth = 10; g.strokeRect(9, 9, 494, 110);
  g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 84px "Anek Devanagari Variable", "Mukta", sans-serif';
  g.fillText(text, 256, 72);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Goods in front of a shop, so each one reads at a glance. */
function goods(slug: string) {
  const g = new Group();
  if (slug === 'ecommerce' || slug === 'pharmacy') {
    [[-0.5, C.teal, 0.34], [-0.25, '#7b3fa0', 0.4], [0, C.yellow, 0.3], [0.26, C.white, 0.42], [0.5, C.red, 0.32]].forEach(([x, c, h]) => {
      add(g, cyl(0.085, h as number), c as string, x as number, (h as number) / 2, 0);
      add(g, cyl(0.035, 0.1), C.white, x as number, (h as number) + 0.05, 0);
    });
  } else if (slug === 'services') {
    add(g, cyl(0.15, 0.26, 0.2), C.teal, -0.38, 0.13, 0.02);
    const mop = add(g, cyl(0.022, 1.0), C.wood, 0.05, 0.48, 0); mop.rotation.z = -0.28;
    add(g, cyl(0.13, 0.16, 0.05), C.cream, -0.08, 0.06, 0);
    add(g, box(0.42, 0.22, 0.2), C.red, 0.46, 0.11, 0); add(g, box(0.18, 0.05, 0.05), C.ink, 0.46, 0.26, 0);
  } else if (slug === 'food') {
    for (const x of [-0.4, 0, 0.4]) { add(g, cyl(0.17, 0.05), C.white, x, 0.03, 0); for (let i = 0; i < 4; i++) add(g, new SphereGeometry(0.065, 12, 8), C.cream, x + Math.cos(i * 1.57) * 0.08, 0.1, Math.sin(i * 1.57) * 0.08); }
  } else if (slug === 'grocery') {
    for (const [x, c] of [[-0.4, C.red], [0, C.yellow], [0.4, C.leaf]] as const) { add(g, box(0.34, 0.14, 0.26), C.wood, x, 0.07, 0); for (let i = 0; i < 6; i++) add(g, new SphereGeometry(0.06, 10, 8), c, x - 0.1 + (i % 3) * 0.1, 0.17, i < 3 ? -0.05 : 0.06); }
  } else {
    const parcel = (w: number, h: number, x: number, y: number, r: number) => { const p = new Group(); add(p, box(w, h, w * 0.85), '#d9a066', 0, h / 2); add(p, box(0.07, h + 0.01, w * 0.85 + 0.01), C.cream, 0, h / 2); p.position.set(x, y, 0); p.rotation.y = r; g.add(p); };
    parcel(0.44, 0.34, -0.36, 0, 0.2); parcel(0.36, 0.28, 0.14, 0, -0.25); parcel(0.28, 0.22, -0.32, 0.34, -0.2); parcel(0.26, 0.4, 0.5, 0, 0.35);
  }
  return g;
}

function house(s: Shop, n: number) {
  const g = new Group();
  const wall = [C.brick, C.brick2, C.brick3][n % 3];
  const tall = n === 1 ? 1.35 : 1.0;
  add(g, box(1.9, 1.15, 1.4), wall, 0, 0.575, 0);
  add(g, box(2.0, 0.09, 1.5), C.wood, 0, 1.19, 0);
  add(g, box(1.8, tall, 1.3), wall, 0, 1.23 + tall / 2, 0);
  // open shop front with a counter
  add(g, box(1.5, 0.86, 0.06), C.wood, 0, 0.46, 0.69);
  add(g, box(1.36, 0.42, 0.05), '#2a1710', 0, 0.62, 0.715, false);
  add(g, box(1.6, 0.34, 0.32), '#8a5a3a', 0, 0.17, 0.86);
  // carved windows
  for (const x of n === 1 ? [-0.52, 0, 0.52] : [-0.42, 0.42]) {
    add(g, box(0.36, 0.5, 0.08), C.wood, x, 1.3 + tall / 2, 0.66);
    add(g, box(0.24, 0.36, 0.04), C.yellow, x, 1.3 + tall / 2, 0.7, false);
    add(g, box(0.03, 0.36, 0.05), C.wood, x, 1.3 + tall / 2, 0.71, false);
    add(g, box(0.46, 0.05, 0.14), C.wood, x, 1.02 + tall / 2, 0.69);
  }
  // pitched tile roof with wide eaves
  const sh = new Shape(); sh.moveTo(-1.28, 0); sh.lineTo(0, 0.72); sh.lineTo(1.28, 0); sh.lineTo(1.28, -0.08); sh.lineTo(0, 0.6); sh.lineTo(-1.28, -0.08);
  const roof = add(g, new ExtrudeGeometry(sh, { depth: 1.9, bevelEnabled: false }), C.tile, 0, 1.25 + tall, -0.95);
  roof.castShadow = true;
  const gable = new Shape(); gable.moveTo(-0.9, 0); gable.lineTo(0, 0.5); gable.lineTo(0.9, 0);
  add(g, new ExtrudeGeometry(gable, { depth: 1.28, bevelEnabled: false }), wall, 0, 1.22 + tall, -0.64);
  // striped awning
  const aw = new Group();
  const stripe = n === 1 ? C.ink : n === 2 ? C.teal : C.orange;
  for (let i = 0; i < 8; i++) add(aw, box(0.235, 0.04, 0.62), i % 2 ? C.white : stripe, -0.823 + i * 0.235, 0, 0.31);
  aw.position.set(0, 1.12, 0.7); aw.rotation.x = 0.42; g.add(aw);
  // painted name board
  const sign = add(g, box(1.5, 0.375, 0.06), [mat(C.ink), mat(C.ink), mat(C.ink), mat(C.ink), new MeshLambertMaterial({ map: board(BOARD[s.slug] ?? s.name) }), mat(C.ink)] as unknown as Material, 0, 1.38, 0.8);
  sign.rotation.x = -0.06;
  const front = goods(s.slug); front.position.set(0, 0.34, 0.88); g.add(front);
  g.traverse((o) => { o.userData.shop = s; });
  return g;
}

function scooter() {
  const g = new Group(); const wheels: Object3D[] = [];
  for (const x of [-0.34, 0.34]) { const w = new Group(); const t = new Mesh(new TorusGeometry(0.13, 0.05, 10, 20), mat('#1a1a1a')); t.castShadow = true; w.add(t); add(w, box(0.2, 0.03, 0.03), C.white); w.position.set(x, 0.17, 0); g.add(w); wheels.push(w); }
  add(g, box(0.5, 0.1, 0.2), C.white, 0, 0.24, 0);
  add(g, box(0.34, 0.24, 0.24), C.white, -0.22, 0.38, 0);
  add(g, box(0.36, 0.06, 0.22), C.ink, -0.18, 0.53, 0);
  const sh = add(g, box(0.07, 0.46, 0.24), C.white, 0.25, 0.44, 0); sh.rotation.z = 0.25;
  add(g, box(0.05, 0.04, 0.44), C.ink, 0.19, 0.7, 0);
  // rider
  const body = add(g, box(0.2, 0.36, 0.26), C.teal, -0.1, 0.76, 0); body.rotation.z = -0.12;
  add(g, new SphereGeometry(0.13, 18, 14), C.yellow, -0.05, 1.06, 0);
  add(g, box(0.06, 0.07, 0.17), C.ink, 0.06, 1.05, 0);
  for (const z of [-0.14, 0.14]) { const a = add(g, box(0.3, 0.07, 0.07), C.teal, 0.07, 0.8, z); a.rotation.z = -0.3; const l = add(g, box(0.26, 0.09, 0.09), C.ink, 0.02, 0.5, z * 0.75); l.rotation.z = -0.5; }
  // delivery box with the brand colour
  add(g, box(0.36, 0.36, 0.36), C.ink, -0.43, 0.76, 0); add(g, box(0.37, 0.08, 0.37), C.orange, -0.43, 0.86, 0);
  return { g, wheels };
}

const back = (t: number) => { const c = 1.5; const p = Math.min(1, Math.max(0, t)) - 1; return 1 + (c + 1) * p * p * p + c * p * p; };

/** Builds the little bazaar into a canvas. Returns a function that removes it and frees the GPU. */
export function startBazaar(canvas: HTMLCanvasElement, o: Opts) {
  const host = canvas.parentElement!;
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  const cam = new PerspectiveCamera(27, 1, 0.1, 60);
  scene.add(new AmbientLight('#ffffff', 0.35), new HemisphereLight('#ffffff', '#d98a5a', 1.25));
  const sun = new DirectionalLight('#fff4e6', 2.0);
  sun.position.set(5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 1, far: 26 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const world = new Group(); scene.add(world);
  // the block the town stands on
  add(world, cyl(5.0, 0.5, 5.25, 72), C.cream, 0, -0.27, 0);
  const road = new Mesh(new RingGeometry(3.75, 4.75, 90), mat(C.road)); road.rotation.x = -Math.PI / 2; road.position.y = 0.012; road.receiveShadow = true; world.add(road);
  const green = new Mesh(new CircleGeometry(3.75, 72), mat('#f3d9b8')); green.rotation.x = -Math.PI / 2; green.position.y = 0.008; green.receiveShadow = true; world.add(green);
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; const d = add(world, box(0.34, 0.01, 0.055), C.cream, Math.cos(a) * 4.25, 0.022, Math.sin(a) * 4.25, false); d.rotation.y = -a + Math.PI / 2; }

  // the ridge from the Xaritoo mountains, behind the shops
  const hills = new Group(); world.add(hills);
  for (const [x, z, h, w, c] of [[-2.1, -2.1, 2.7, 1.35, C.rock], [-0.5, -2.5, 4.4, 1.75, C.rock2], [1.3, -2.3, 3.5, 1.5, C.rock], [2.55, -1.75, 2.1, 1.05, C.rock2]] as const) {
    const m = new Mesh(new ConeGeometry(w, h, 5, 1), new MeshStandardMaterial({ color: c, roughness: 1, flatShading: true })); m.position.set(x, h / 2, z); m.rotation.y = x * 2; m.castShadow = true; hills.add(m);
    const k = 0.36; const s = new Mesh(new ConeGeometry(w * k * 1.05, h * k, 5, 1), new MeshStandardMaterial({ color: C.snow, roughness: 1, flatShading: true })); s.position.set(x, h - (h * k) / 2 + 0.03, z); s.rotation.y = x * 2; hills.add(s);
  }

  const rising: { g: Object3D; at: number }[] = [{ g: hills, at: 0 }];
  const houses = o.shops.slice(0, 3).map((s, n, all) => {
    const g = house(s, n); const k = n - (all.length - 1) / 2;
    g.position.set(k * 2.25, 0, all.length === 3 && n === 1 ? -0.35 : 0.35); g.rotation.y = -k * 0.3;
    world.add(g); rising.push({ g, at: 0.25 + n * 0.16 }); return { g, s, lift: 0 };
  });
  for (const [x, z, h] of [[-3.3, -0.9, 0.9], [3.3, -0.7, 1.05], [-1.15, 1.75, 0.6], [1.2, 1.9, 0.55], [3.0, 1.6, 0.6]] as const) {
    const t = new Group(); add(t, cyl(0.055, h * 0.6), C.wood, 0, h * 0.3, 0);
    add(t, new IcosahedronGeometry(h * 0.42, 1), C.leaf, 0, h * 0.85, 0); add(t, new IcosahedronGeometry(h * 0.28, 1), C.grass, h * 0.22, h * 0.72, h * 0.12);
    t.position.set(x, 0, z); world.add(t); rising.push({ g: t, at: 0.7 + Math.abs(x) * 0.05 });
  }
  const clouds: Group[] = [];
  for (const [x, y, z, k] of [[-3.1, 3.9, -1.6, 0.9], [2.9, 4.3, -2, 1.05]] as const) {
    const g = new Group(); const m = new MeshLambertMaterial({ color: '#ffffff' });
    for (const [a, b, q] of [[-0.42, 0, 0.3], [0, 0.1, 0.42], [0.45, 0, 0.32]] as const) { const p = new Mesh(new SphereGeometry(q, 18, 12), m); p.position.set(a, b, 0); p.scale.y = 0.72; g.add(p); }
    g.position.set(x, y, z); g.scale.setScalar(k); g.userData.x = x; world.add(g); clouds.push(g);
  }
  const bike = scooter(); bike.g.scale.setScalar(1.12); world.add(bike.g);
  // soft shadow of the whole block on the page behind it
  const floor = new Mesh(new CircleGeometry(9, 48), new ShadowMaterial({ opacity: 0.16, color: new Color(C.ink) })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.53; floor.receiveShadow = true; scene.add(floor);

  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    r.setSize(w, h, false); cam.aspect = w / h;
    // step back until the 10.6-wide block fits the narrower side
    const half = Math.tan((cam.fov * Math.PI) / 360); const dist = Math.max(5.7 / (half * cam.aspect), 3.9 / half);
    cam.position.set(0, dist * 0.4, dist * 0.93); cam.lookAt(0, 1.2, 0); cam.updateProjectionMatrix();
    if (o.still) draw(9e9);
  };

  let turn = 0, spin = 0, tx = 0, drag: number | null = null, moved = 0, over: Shop | null = null, t0 = 0, raf = 0, last = 0, seen = true;
  const ray = new Raycaster(), pt = new Vector2();
  const hit = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect(); pt.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(pt, cam);
    const f = ray.intersectObjects(houses.map((h) => h.g), true)[0];
    return (f?.object.userData.shop as Shop | undefined) ?? null;
  };
  const move = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    if (drag !== null) { const d = e.clientX - drag; drag = e.clientX; moved += Math.abs(d); spin += d * 0.006; if (o.still) draw(9e9); }
    else if (e.pointerType === 'mouse') tx = ((e.clientX - b.left) / b.width - 0.5) * 0.35;
    const s = e.pointerType === 'mouse' && moved < 6 ? hit(e) : null;
    over = s; canvas.style.cursor = s ? 'pointer' : drag !== null ? 'grabbing' : 'grab';
    o.onHover(s, e.clientX - b.left, e.clientY - b.top);
  };
  const down = (e: PointerEvent) => { drag = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); };
  const up = (e: PointerEvent) => { const click = drag !== null && moved < 6; drag = null; moved = 0; if (click) { const s = hit(e); if (s) o.onPick(s); } };
  const cancel = () => { drag = null; moved = 0; };
  const leave = () => { over = null; tx = 0; o.onHover(null, 0, 0); };
  canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel); canvas.addEventListener('pointerleave', leave);

  function draw(now: number) {
    if (!t0) t0 = now; const still = now === 9e9; const t = still ? 6 : (now - t0) / 1000; const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    for (const x of rising) { const k = back((t - x.at) / 0.75); x.g.scale.setScalar(Math.max(0.001, k)); }
    if (drag === null && !still) spin *= 1 - dt * 0.5; // drifts back to face the visitor
    turn += (tx + spin + (still ? 0 : Math.sin(t * 0.35) * 0.06) - turn) * (still ? 1 : Math.min(1, dt * 7));
    world.rotation.y = turn;
    for (const h of houses) { h.lift += ((over === h.s ? 0.28 : 0) - h.lift) * Math.min(1, dt * 12); h.g.position.y = h.lift; }
    const a = 3.7 - t * 0.42; // starts on the near side, keeping left as in Nepal
    bike.g.position.set(Math.cos(a) * 4.02, 0.02 + Math.abs(Math.sin(t * 9)) * 0.012, Math.sin(a) * 4.02); bike.g.rotation.y = -a + Math.PI / 2; bike.g.rotation.x = -0.07;
    const show = back((t - 1) / 0.5); bike.g.scale.setScalar(Math.max(0.001, show * 1.12));
    for (const w of bike.wheels) w.rotation.z = -t * 9;
    clouds.forEach((c, i) => { c.position.x = c.userData.x + Math.sin(t * 0.22 + i * 2) * 0.55; });
    r.render(scene, cam);
  }
  const loop = (now: number) => { raf = 0; if (!seen || document.hidden) return; draw(now); raf = requestAnimationFrame(loop); };
  const wake = () => { if (!o.still && !raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }); io.observe(canvas);
  const ro = new ResizeObserver(fit); ro.observe(host);
  document.addEventListener('visibilitychange', wake);
  fit(); wake();

  return () => {
    cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', wake);
    canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel); canvas.removeEventListener('pointerleave', leave);
    scene.traverse((x) => { const m = x as Mesh; m.geometry?.dispose(); for (const k of [m.material].flat()) { if (!k) continue; (k as MeshLambertMaterial).map?.dispose(); k.dispose(); } });
    mats.clear(); r.dispose();
  };
}
