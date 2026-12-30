import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PLOT_SIZE } from './constants.js';

const loader = new GLTFLoader();
const glbCache = new Map();

export function loadGLB(url, attempt = 0) {
  if (glbCache.has(url)) return Promise.resolve(glbCache.get(url));
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        glbCache.set(url, gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        if (attempt < 1) {
          setTimeout(() => loadGLB(url, attempt + 1).then(resolve).catch(reject), 300);
          return;
        }
        reject(err);
      }
    );
  });
}

export async function spawnCropModel(cropId, stage) {
  const url = `./models/crops/${cropId}-${stage}.glb`;
  try {
    const raw = await loadGLB(url);
    const clone = raw.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxHoriz = Math.max(size.x, size.z, 0.01);
    const targetSpan = PLOT_SIZE * 0.42;
    const s = Math.min(targetSpan / maxHoriz, 1.35 / Math.max(size.y, 0.01)) * (0.55 + stage * 0.14);
    clone.scale.setScalar(s);
    const box2 = new THREE.Box3().setFromObject(clone);
    const c2 = new THREE.Vector3();
    box2.getCenter(c2);
    clone.position.set(-c2.x, -box2.min.y, -c2.z);

    // Plant a cute 2x2 cozy cluster on every soil plot!
    const group = new THREE.Group();
    const offs = stage >= 3 ? [[-0.58, -0.58], [0.58, -0.58], [-0.58, 0.58], [0.58, 0.58]] : [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]];
    offs.forEach(([ox, oz], idx) => {
      const inst = clone.clone(true);
      inst.position.set(ox, 0, oz);
      inst.rotation.y = idx * 1.1;
      group.add(inst);
    });
    return group;
  } catch {
    // Cozy procedural fallback if GLB fails offline
    return makeFallbackCrop(cropId, stage);
  }
}

function makeFallbackCrop(cropId, stage) {
  const g = new THREE.Group();
  const cols = { wheat: 0xe6b446, carrot: 0xf97316, corn: 0xfacc15, tomato: 0xef4444, pumpkin: 0xea580c };
  const green = new THREE.MeshStandardMaterial({ color: 0x4d9941, roughness: 0.85 });
  const fruit = new THREE.MeshStandardMaterial({ color: cols[cropId] || 0xf59e0b, roughness: 0.65 });
  const h = 0.18 + stage * 0.24;
  for (const [ox, oz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, h, 6), green);
    stem.position.set(ox, h / 2, oz);
    stem.castShadow = true;
    g.add(stem);
    if (stage >= 3) {
      const top = new THREE.Mesh(new THREE.SphereGeometry(stage === 4 ? 0.22 : 0.14, 8, 8), fruit);
      top.position.set(ox, h + 0.08, oz);
      top.castShadow = true;
      g.add(top);
    }
  }
  return g;
}

export async function spawnAnimalModel(type) {
  if (type === 'chicken') return buildChickenMesh();
  const map = { cow: './models/animals/cow.glb', sheep: './models/animals/sheep.glb', pig: './models/animals/pig.glb' };
  const targetH = type === 'cow' ? 1.55 : type === 'sheep' ? 1.05 : 0.95;
  try {
    const raw = await loadGLB(map[type]);
    const clone = raw.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = targetH / Math.max(size.y, 0.01);
    clone.scale.setScalar(s);
    const box2 = new THREE.Box3().setFromObject(clone);
    const c2 = new THREE.Vector3();
    box2.getCenter(c2);
    clone.position.set(-c2.x, -box2.min.y, -c2.z);
    const wrap = new THREE.Group();
    wrap.add(clone);
    return wrap;
  } catch {
    return buildFallbackAnimal(type);
  }
}

function buildChickenMesh() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xfdfaf3, roughness: 0.85 });
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
  const beak = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), white);
  body.scale.set(1, 0.88, 1.2);
  body.position.y = 0.28;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), white);
  head.position.set(0, 0.5, 0.18);
  g.add(head);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.13), red);
  comb.position.set(0, 0.63, 0.18);
  g.add(comb);
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), beak);
  b.rotation.x = Math.PI / 2;
  b.position.set(0, 0.49, 0.34);
  g.add(b);
  return g;
}

function buildFallbackAnimal(type) {
  const g = new THREE.Group();
  const bodyCol = type === 'cow' ? 0xf8fafc : type === 'sheep' ? 0xf1eee6 : 0xf6a6c1;
  const accentCol = type === 'cow' ? 0x2b2420 : type === 'sheep' ? 0x4b423b : 0xe87ea1;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.8 });
  const scale = type === 'cow' ? 1.15 : type === 'sheep' ? 0.92 : 0.86;
  g.scale.setScalar(scale);

  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 1.15), bodyMat);
  body.position.y = 0.62; body.castShadow = true; g.add(body);
  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.42), type === 'sheep' ? accentMat : bodyMat);
  head.position.set(0, 0.82, 0.68); head.castShadow = true; g.add(head);
  // Snout / muzzle
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.14), type === 'cow' ? new THREE.MeshStandardMaterial({ color: 0xf4b6c2 }) : accentMat);
  snout.position.set(0, 0.72, 0.9); g.add(snout);
  // Cute spots on cow
  if (type === 'cow') {
    const spot1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.26, 0.36), accentMat);
    spot1.position.set(0, 0.68, -0.15); g.add(spot1);
    const spot2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.3), accentMat);
    spot2.position.set(0.2, 0.56, 0.3); g.add(spot2);
  }
  // Ears
  for (const ex of [-0.26, 0.26]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.1), accentMat);
    ear.position.set(ex, 0.95, 0.66); g.add(ear);
  }
  // 4 legs
  for (const [lx, lz] of [[-0.24, 0.38], [0.24, 0.38], [-0.24, -0.38], [0.24, -0.38]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.38, 0.15), accentMat);
    leg.position.set(lx, 0.19, lz); leg.castShadow = true; g.add(leg);
  }
  return g;
}

export function makeGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#62a34b';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 18 + Math.random() * 56;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, Math.random() > 0.45 ? 'rgba(130, 186, 86, 0.25)' : 'rgba(66, 122, 54, 0.22)');
    g.addColorStop(1, 'rgba(98, 163, 75, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(155,204,96,0.22)' : 'rgba(56,102,44,0.2)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSoilTexture(wet = false) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = wet ? '#4a2f1d' : '#855836';
  ctx.fillRect(0, 0, 256, 256);
  // Furrow rows!
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = wet ? 'rgba(32, 18, 10, 0.45)' : 'rgba(84, 52, 28, 0.4)';
    ctx.fillRect(0, y, 256, 14);
    ctx.fillStyle = wet ? 'rgba(105, 68, 42, 0.22)' : 'rgba(165, 118, 76, 0.26)';
    ctx.fillRect(0, y + 14, 256, 12);
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,230,200,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBox(p, w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  p.add(m);
  return m;
}

function addFenceRect(parent, cx, cz, w, d) {
  const wood = new THREE.MeshStandardMaterial({ color: 0xa47148, roughness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x7c5130, roughness: 0.9 });
  const hw = w / 2; const hd = d / 2;
  const step = 2.0;

  const side = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      addBox(parent, 0.16, 0.88, 0.16, dark, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t);
    }
    const midX = (x1 + x2) / 2; const midZ = (z1 + z2) / 2;
    const isH = Math.abs(z2 - z1) < 0.01;
    for (const ry of [0.32, 0.65]) {
      addBox(parent, isH ? len : 0.1, 0.1, isH ? 0.1 : len, wood, midX, ry, midZ);
    }
  };

  side(cx - hw, cz - hd, cx + hw, cz - hd);
  side(cx - hw, cz + hd, cx + hw, cz + hd);
  side(cx - hw, cz - hd, cx - hw, cz + hd);
  side(cx + hw, cz - hd, cx + hw, cz + hd);
}

function buildRedBarn() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xb8382c, roughness: 0.78 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x4b3b34, roughness: 0.82 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.72 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x8b8e91, roughness: 0.9 });

  // Stone foundation
  addBox(g, 8.6, 0.4, 6.6, stone, 0, 0, 0);
  // Main red barn body
  addBox(g, 8.2, 4.4, 6.2, red, 0, 0.4, 0);
  // Iconic pitched roof
  const roofGeo = new THREE.ConeGeometry(5.6, 2.7, 4);
  const rf = new THREE.Mesh(roofGeo, roof);
  rf.rotation.y = Math.PI / 4;
  rf.scale.set(1.22, 1, 0.94);
  rf.position.set(0, 6.1, 0);
  rf.castShadow = true;
  g.add(rf);

  // Double white X barn doors
  addBox(g, 2.8, 2.8, 0.14, white, 0, 0.4, 3.12);
  addBox(g, 2.5, 2.5, 0.18, red, 0, 0.55, 3.13);
  const diag1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.22), white);
  diag1.position.set(0, 1.8, 3.16); diag1.rotation.z = 0.76; g.add(diag1);
  const diag2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.22), white);
  diag2.position.set(0, 1.8, 3.16); diag2.rotation.z = -0.76; g.add(diag2);

  // Hayloft window
  addBox(g, 1.4, 1.2, 0.18, white, 0, 3.55, 3.12);
  addBox(g, 1.05, 0.9, 0.22, new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.4 }), 0, 3.7, 3.12);

  // Adjacent tall grain silo!
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xd6d1c7, roughness: 0.65, metalness: 0.25 });
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.5, 7.6, 16), siloMat);
  silo.position.set(5.4, 3.8, -0.6); silo.castShadow = true; silo.receiveShadow = true; g.add(silo);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x717882, roughness: 0.35, metalness: 0.6 }));
  dome.position.set(5.4, 7.6, -0.6); g.add(dome);
  return g;
}

function buildWindmill() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: 0.82 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x8a4b2b, roughness: 0.78 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4e2b, roughness: 0.85 });
  const sail = new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.75 });

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.0, 7.2, 8), bodyMat);
  tower.position.y = 3.6; tower.castShadow = true; tower.receiveShadow = true; g.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.8, 8), capMat);
  cap.position.y = 8.0; cap.castShadow = true; g.add(cap);

  const rotor = new THREE.Group();
  rotor.position.set(0, 6.7, 1.38);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.45, 10), wood);
  hub.rotation.x = Math.PI / 2; rotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 0.1), wood);
    spar.position.y = 2.05; arm.add(spar);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.0, 0.04), sail);
    cloth.position.set(0.5, 2.35, 0.06); cloth.rotation.y = 0.12; cloth.castShadow = true; arm.add(cloth);
    rotor.add(arm);
  }
  g.add(rotor);
  g.userData.rotor = rotor;
  return g;
}

function buildFarmhouse() {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xf6eedf, roughness: 0.82 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x3f624d, roughness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.35 });

  addBox(g, 5.4, 2.9, 4.4, wall, 0, 0, 0);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.2, 4), roof);
  rf.rotation.y = Math.PI / 4; rf.scale.set(1.2, 1, 0.98); rf.position.set(0, 3.9, 0); rf.castShadow = true; g.add(rf);
  addBox(g, 5.6, 0.2, 1.5, wood, 0, 0.05, 2.9); // porch deck
  addBox(g, 1.1, 1.8, 0.14, wood, 0, 0.25, 2.22); // door
  addBox(g, 0.95, 0.95, 0.14, glow, -1.5, 1.2, 2.22);
  addBox(g, 0.95, 0.95, 0.14, glow, 1.5, 1.2, 2.22);
  // Chimney
  addBox(g, 0.72, 2.2, 0.72, new THREE.MeshStandardMaterial({ color: 0x9c4c3e, roughness: 0.88 }), 1.7, 3.2, -0.8);
  return g;
}

function buildMarketStall() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85 });
  addBox(g, 4.2, 1.0, 1.8, wood, 0, 0, 0);
  for (const x of [-1.9, 1.9]) addBox(g, 0.18, 2.6, 0.18, wood, x, 0, -0.75);
  for (let i = 0; i < 6; i++) {
    const col = i % 2 === 0 ? 0xc83e32 : 0xfaf7f0;
    const stripe = addBox(g, 0.78, 0.14, 2.6, new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 }), -1.95 + i * 0.78, 2.55, 0.15);
    stripe.rotation.x = 0.2;
  }
  // Cute produce crates
  const colors = [0xe8b94d, 0xf97316, 0xef4444];
  colors.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.85), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    m.position.set(-1.2 + i * 1.2, 1.18, 0); g.add(m);
  });
  return g;
}

function buildCoop() {
  const g = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color: 0xf4e4c1, roughness: 0.85 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xa44a3f, roughness: 0.8 });
  addBox(g, 2.2, 1.35, 1.7, wall, 0, 0.25, 0);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.9, 4), roof);
  rf.rotation.y = Math.PI / 4; rf.scale.set(1.15, 1, 0.9); rf.position.set(0, 2.0, 0); rf.castShadow = true; g.add(rf);
  addBox(g, 0.55, 0.65, 0.12, new THREE.MeshStandardMaterial({ color: 0x3b2a1e }), 0, 0.25, 0.85);
  return g;
}

function buildTree(x, z, scale = 1, kind = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z); g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.4, 7), new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.92 }));
  trunk.position.y = 0.7; trunk.castShadow = true; g.add(trunk);
  if (kind === 0) {
    const col = Math.random() > 0.5 ? 0x3e7e3c : 0x4f9144;
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.84 });
    [[0, 2.0, 0, 1.05], [0.48, 1.7, 0.3, 0.72], [-0.46, 1.8, -0.25, 0.76]].forEach(([px, py, pz, r]) => {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
      s.position.set(px, py, pz); s.castShadow = true; g.add(s);
    });
  } else {
    const pine = new THREE.MeshStandardMaterial({ color: 0x2e6438, roughness: 0.86 });
    [[1.65, 1.15, 1.5], [2.45, 0.88, 1.3], [3.15, 0.58, 1.0]].forEach(([py, r, h]) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), pine);
      c.position.y = py; c.castShadow = true; g.add(c);
    });
  }
  return g;
}

export function buildCozyWorld(scene, animals) {
  const group = new THREE.Group();
  const grassTex = makeGrassTexture();
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(95, 48),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Warm dirt farm paths connecting barn, plots, pastures & market stall
  const dirt = new THREE.MeshStandardMaterial({ color: 0xc29e6e, roughness: 0.95 });
  const mainPath = new THREE.Mesh(new THREE.BoxGeometry(24, 0.04, 2.6), dirt);
  mainPath.position.set(0, 0.02, -8.5); mainPath.receiveShadow = true; group.add(mainPath);
  const marketPath = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.04, 10), dirt);
  marketPath.position.set(0, 0.02, 13.8); marketPath.receiveShadow = true; group.add(marketPath);

  // Iconic Red Barn + Silo behind the crop fields!
  const barn = buildRedBarn();
  barn.position.set(-1.6, 0, -14.2);
  group.add(barn);

  // Animated Windmill overlooking the left meadow
  const windmill = buildWindmill();
  windmill.position.set(-18.5, 0, -14.5);
  group.add(windmill);

  // Cozy Farmhouse on the right hill
  const farmhouse = buildFarmhouse();
  farmhouse.position.set(14.5, 0, -14.8);
  group.add(farmhouse);

  // Village Market Stall & Hay Day-style wooden Order Board in front
  const stall = buildMarketStall();
  stall.position.set(0, 0, 14.3);
  group.add(stall);

  const orderBoard = buildOrderBoard();
  orderBoard.position.set(4.5, 0, 14.4);
  group.add(orderBoard);

  // Country dirt delivery road running along the front edge for the Farm Truck & Delivery Bike!
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xb08d60, roughness: 0.96 });
  const deliveryRoad = new THREE.Mesh(new THREE.BoxGeometry(118, 0.05, 4.2), roadMat);
  deliveryRoad.position.set(0, 0.025, 17.8);
  deliveryRoad.receiveShadow = true;
  group.add(deliveryRoad);
  // Subtle wheel ruts / stone border markers
  const borderMat = new THREE.MeshStandardMaterial({ color: 0x8f7049, roughness: 0.95 });
  for (const rz of [15.65, 19.95]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(118, 0.07, 0.25), borderMat);
    curb.position.set(0, 0.035, rz);
    group.add(curb);
  }
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xead8b5, roughness: 0.9 });
  for (let dx = -50; dx <= 50; dx += 4.2) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.12), dashMat);
    d.position.set(dx, 0.03, 17.8);
    group.add(d);
  }

  // Cozy duck pond with lily pads
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(4.4, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b9ab8, roughness: 0.14, metalness: 0.35 })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(1.2, 0.85, 1);
  pond.position.set(-14.5, 0.04, 11.4);
  pond.receiveShadow = true;
  group.add(pond);

  // Wooden pond rim rocks
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f9296, roughness: 0.9 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + Math.random() * 0.35, 0), rockMat);
    rk.position.set(-14.5 + Math.cos(a) * 5.2, 0.2, 11.4 + Math.sin(a) * 3.7);
    rk.castShadow = true; group.add(rk);
  }

  // Fenced Animal Pastures + Chicken Coop
  for (const a of Object.values(animals)) {
    addFenceRect(group, a.pasture.x, a.pasture.z, a.pasture.w, a.pasture.d);
  }
  const coop = buildCoop();
  coop.position.set(-14.6, 0, -8.8);
  group.add(coop);

  // Golden Hay bales by the barn
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xe3b84b, roughness: 0.9 });
  [[4.5, -11.5], [5.8, -11.4], [5.1, -12.8]].forEach(([hx, hz]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.15, 12), hayMat);
    b.rotation.z = Math.PI / 2; b.position.set(hx, 0.65, hz); b.castShadow = true; group.add(b);
  });

  // Framing cozy tree ring (kept clear of the front delivery road!)
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = 27 + (i % 3) * 4.5 + Math.random() * 3;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r - 2;
    if (tz > 12.5 && tz < 22.8) continue;
    group.add(buildTree(tx, tz, 0.95 + Math.random() * 0.55, i % 2));
  }

  // Soft distant rolling meadow hills
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x528a44, roughness: 0.96 });
  [[-46, -42, 26, 11], [0, -56, 34, 14], [46, -40, 28, 12], [-54, 6, 24, 9], [54, 8, 24, 10]].forEach(([x, z, r, h]) => {
    const hm = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), hillMat);
    hm.scale.set(1.25, h / r, 1); hm.position.set(x, -2.5, z); group.add(hm);
  });

  // Drifting sunlit white clouds
  const clouds = [];
  const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 10; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 + Math.random() * 1.8, 1), cMat);
      puff.position.set((p - 1) * 2.5, Math.random() * 0.5, 0);
      puff.scale.set(1.25, 0.5, 0.9);
      cg.add(puff);
    }
    cg.position.set((Math.random() - 0.5) * 90, 25 + Math.random() * 6, -24 + (Math.random() - 0.5) * 50);
    group.add(cg);
    clouds.push({ g: cg, speed: 0.8 + Math.random() * 0.9 });
  }

  // Small Red Farm Pickup Truck & Online Delivery Boy on Bike
  const truck = buildFarmTruck();
  truck.position.set(6.2, 0.05, 17.0);
  group.add(truck);

  const bike = buildDeliveryBike();
  bike.position.set(-42, 0.05, 18.8);
  bike.visible = false;
  group.add(bike);

  // Subtle chimney smoke puffs
  const smokePos = [16.2, 5.4, -15.6];

  scene.add(group);
  return { group, windmill, clouds, smokePos, barn, stall, orderBoard, truck, bike };
}

function buildOrderBoard() {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const board = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.85 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xfdf6e3, roughness: 0.9 });
  addBox(g, 0.16, 2.0, 0.16, dark, -0.75, 0, 0);
  addBox(g, 0.16, 2.0, 0.16, dark, 0.75, 0, 0);
  addBox(g, 1.9, 1.35, 0.16, board, 0, 0.95, 0);
  addBox(g, 2.15, 0.16, 0.34, dark, 0, 2.28, 0);
  // Little pinned order notes!
  addBox(g, 0.45, 0.52, 0.04, paper, -0.46, 1.48, 0.1);
  addBox(g, 0.45, 0.48, 0.04, new THREE.MeshStandardMaterial({ color: 0xfef08a }), 0.12, 1.5, 0.1);
  addBox(g, 0.45, 0.45, 0.04, new THREE.MeshStandardMaterial({ color: 0xbbf7d0 }), 0.48, 1.06, 0.1);
  return g;
}

// Classic red & cream Hay Day-style small pickup truck (faces +X)
export function buildFarmTruck() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.4, metalness: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.55 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a4d69, roughness: 0.15, metalness: 0.65 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.9 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfacc15, emissiveIntensity: 0.6 });

  // Chassis
  addBox(g, 3.6, 0.55, 1.75, red, 0, 0.35, 0);
  // Cab
  addBox(g, 1.45, 0.92, 1.62, cream, 0.55, 0.88, 0);
  addBox(g, 0.14, 0.56, 1.42, glass, 1.25, 1.02, 0);
  // Hood
  addBox(g, 0.95, 0.42, 1.66, red, 1.5, 0.62, 0);
  // Wooden cargo bed rails
  addBox(g, 1.85, 0.58, 0.12, wood, -0.95, 0.88, 0.82);
  addBox(g, 1.85, 0.58, 0.12, wood, -0.95, 0.88, -0.82);
  addBox(g, 0.12, 0.58, 1.72, wood, -1.82, 0.88, 0);
  // Headlights
  addBox(g, 0.1, 0.22, 0.28, lamp, 1.96, 0.62, 0.52);
  addBox(g, 0.1, 0.22, 0.28, lamp, 1.96, 0.62, -0.52);

  // Wheels
  const wg = new THREE.CylinderGeometry(0.4, 0.4, 0.28, 12);
  wg.rotateX(Math.PI / 2);
  const wheels = [];
  for (const [wx, wz] of [[1.15, 0.88], [1.15, -0.88], [-1.05, 0.88], [-1.05, -0.88]]) {
    const wh = new THREE.Mesh(wg, tire);
    wh.position.set(wx, 0.4, wz);
    wh.castShadow = true;
    g.add(wh);
    wheels.push(wh);
  }

  // Toggleable harvest crates loaded when truck departs!
  const cargo = new THREE.Group();
  const c1 = addBox(cargo, 0.72, 0.56, 0.72, new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.85 }), -0.75, 0.9, 0.34);
  const c2 = addBox(cargo, 0.68, 0.62, 0.68, new THREE.MeshStandardMaterial({ color: 0x5ba345, roughness: 0.8 }), -0.78, 0.9, -0.38);
  const c3 = addBox(cargo, 0.62, 0.52, 0.62, new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.8 }), -1.42, 0.9, 0.0);
  c1.castShadow = c2.castShadow = c3.castShadow = true;
  cargo.visible = false;
  g.add(cargo);

  g.userData.wheels = wheels;
  g.userData.cargo = cargo;
  return g;
}

// Vibrant Online Order Delivery Boy on Motorbike/Scooter (faces +X)
export function buildDeliveryBike() {
  const g = new THREE.Group();
  const scooter = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.35 });
  const jacket = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
  const helmet = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe3b18a, roughness: 0.75 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff5c0, emissive: 0xfde047, emissiveIntensity: 0.9 });

  // Bike frame
  addBox(g, 1.55, 0.32, 0.42, scooter, 0, 0.34, 0);
  addBox(g, 0.26, 0.78, 0.38, scooter, 0.55, 0.48, 0);
  addBox(g, 0.14, 0.16, 0.82, pants, 0.56, 1.24, 0); // handlebars
  addBox(g, 0.1, 0.18, 0.2, lamp, 0.72, 1.0, 0); // headlight

  // Spinning wheels
  const wg = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10);
  wg.rotateX(Math.PI / 2);
  const wheels = [];
  for (const wx of [-0.58, 0.62]) {
    const wh = new THREE.Mesh(wg, tire);
    wh.position.set(wx, 0.28, 0);
    wh.castShadow = true;
    g.add(wh);
    wheels.push(wh);
  }

  // Delivery boy rider
  addBox(g, 0.38, 0.45, 0.46, pants, -0.05, 0.62, 0);
  addBox(g, 0.42, 0.62, 0.52, jacket, 0.02, 1.02, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), skin);
  head.position.set(0.08, 1.78, 0); g.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmet);
  helm.position.set(0.07, 1.82, 0); g.add(helm);

  // Big bright green Online Delivery insulated backpack box!
  addBox(g, 0.68, 0.66, 0.68, boxMat, -0.58, 0.9, 0);
  addBox(g, 0.7, 0.12, 0.7, new THREE.MeshStandardMaterial({ color: 0xfef08a }), -0.58, 1.24, 0);

  g.userData.wheels = wheels;
  return g;
}

// Cozy 3D Crafting Machines (Bakery Oven, Juice Press, Dairy Mill)
export function buildMachineMesh(id) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  if (id === 'bakery') {
    const brick = new THREE.MeshStandardMaterial({ color: 0xb5533e, roughness: 0.88 });
    const fire = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xf97316, emissiveIntensity: 1.2 });
    addBox(g, 2.4, 0.95, 2.0, wood, 0, 0, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), brick);
    dome.position.set(0, 0.95, -0.1); dome.castShadow = true; g.add(dome);
    addBox(g, 0.68, 0.55, 0.18, fire, 0, 1.0, 0.76);
    addBox(g, 0.34, 1.2, 0.34, brick, -0.35, 1.65, -0.35);
  } else if (id === 'juice_press') {
    const teal = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.55 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    addBox(g, 2.3, 0.85, 1.9, wood, 0, 0, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.15, 12), orange);
    barrel.position.set(-0.35, 1.4, 0); barrel.castShadow = true; g.add(barrel);
    addBox(g, 0.75, 1.05, 0.75, teal, 0.6, 0.85, 0);
    addBox(g, 2.6, 0.14, 2.2, new THREE.MeshStandardMaterial({ color: 0xfef08a }), 0, 2.2, 0);
    for (const px of [-1.05, 1.05]) addBox(g, 0.12, 1.4, 0.12, wood, px, 0.85, 0.85);
  } else {
    const cream = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.78 });
    const roof = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 });
    const cheese = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
    addBox(g, 2.5, 1.75, 2.1, cream, 0, 0, 0);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.0, 4), roof);
    rf.rotation.y = Math.PI / 4; rf.scale.set(1.2, 1, 0.95); rf.position.set(0, 2.25, 0); rf.castShadow = true; g.add(rf);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 12), cheese);
    wheel.position.set(0, 0.95, 1.18); wheel.rotation.x = Math.PI / 2; g.add(wheel);
  }
  return g;
}

