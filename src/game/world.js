import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PLOT_SIZE } from './constants.js';
import {
  makeRealisticGrass,
  makeBarnWoodTexture,
  makeShingleRoofTexture,
  makeCobbleTexture,
  makeBrickTexture,
  makeDirtRoadTexture,
} from './textures.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const glbCache = new Map();

export function loadGLB(url, attempt = 0) {
  if (glbCache.has(url)) return Promise.resolve(glbCache.get(url));
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        gltf.scene.traverse((o) => {
          if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
        });
        glbCache.set(url, gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        if (attempt < 1) {
          setTimeout(() => loadGLB(url, attempt + 1).then(resolve).catch(reject), 320);
          return;
        }
        reject(err);
      }
    );
  });
}

// Map newer vegetables to closest real GLB or rich procedural mesh
const GLB_CROP_MAP = {
  wheat: 'wheat',
  corn: 'corn',
  carrot: 'carrot',
  tomato: 'tomato',
  pumpkin: 'pumpkin',
};

export async function spawnCropModel(cropId, stage) {
  const mapped = GLB_CROP_MAP[cropId];
  if (mapped) {
    try {
      const raw = await loadGLB(`./models/crops/${mapped}-${stage}.glb`);
      const clone = raw.clone(true);
      const box = new THREE.Box3().setFromObject(clone);
      const size = new THREE.Vector3(); box.getSize(size);
      const s = Math.min((PLOT_SIZE * 0.42) / Math.max(size.x, size.z, 0.01), 1.3 / Math.max(size.y, 0.01)) * (0.55 + stage * 0.14);
      clone.scale.setScalar(s);
      const b2 = new THREE.Box3().setFromObject(clone); const c2 = new THREE.Vector3(); b2.getCenter(c2);
      clone.position.set(-c2.x, -b2.min.y, -c2.z);

      const g = new THREE.Group();
      for (const [ox, oz] of [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]]) {
        const inst = clone.clone(true);
        inst.position.set(ox, 0, oz);
        inst.rotation.y = (ox + oz) * 2.1;
        g.add(inst);
      }
      return g;
    } catch { /* fallback below */ }
  }
  return makeDetailedFallbackCrop(cropId, stage);
}

function makeDetailedFallbackCrop(cropId, stage) {
  const g = new THREE.Group();
  const cols = {
    wheat: 0xe6b446, corn: 0xfacc15, carrot: 0xf97316, tomato: 0xef4444,
    potato: 0xc29e70, chili: 0xdc2626, pumpkin: 0xea580c, sugarcane: 0x84cc16, saffron: 0xa855f7,
  };
  const leaf = new THREE.MeshStandardMaterial({ color: cropId === 'wheat' && stage === 4 ? 0xd9a73a : 0x458f3a, roughness: 0.85 });
  const fruit = new THREE.MeshStandardMaterial({ color: cols[cropId] || 0xf59e0b, roughness: 0.6 });
  const h = cropId === 'sugarcane' ? 0.35 + stage * 0.38 : 0.18 + stage * 0.24;
  for (const [ox, oz] of [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, h, 7), leaf);
    stem.position.set(ox, h / 2, oz); stem.castShadow = true; g.add(stem);
    if (stage >= 2) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + stage * 0.04, 0), leaf);
      tuft.position.set(ox, h, oz); g.add(tuft);
    }
    if (stage >= 3) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(stage === 4 ? 0.2 : 0.13, 8, 8), fruit);
      f.position.set(ox + 0.08, h * 0.88, oz + 0.06); f.castShadow = true; g.add(f);
    }
  }
  return g;
}

export async function spawnAnimalModel(type) {
  if (type === 'chicken') return buildChickenMesh();
  const map = { cow: './models/animals/cow.glb', sheep: './models/animals/sheep.glb', pig: './models/animals/pig.glb' };
  const targetH = type === 'cow' ? 1.65 : type === 'sheep' ? 1.12 : 1.02;
  try {
    const raw = await loadGLB(map[type]);
    const clone = raw.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3(); box.getSize(size);
    const s = targetH / Math.max(size.y, 0.01);
    clone.scale.setScalar(s);
    const b2 = new THREE.Box3().setFromObject(clone); const c2 = new THREE.Vector3(); b2.getCenter(c2);
    clone.position.set(-c2.x, -b2.min.y, -c2.z);
    const wrap = new THREE.Group(); wrap.add(clone);
    return wrap;
  } catch {
    return buildDetailedFallbackAnimal(type);
  }
}

function buildChickenMesh() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xfdfaf3, roughness: 0.82 });
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });
  const beak = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), white);
  body.scale.set(1, 0.88, 1.25); body.position.y = 0.3; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), white);
  head.position.set(0, 0.54, 0.2); g.add(head);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.11, 0.15), red);
  comb.position.set(0, 0.68, 0.2); g.add(comb);
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 6), beak);
  b.rotation.x = Math.PI / 2; b.position.set(0, 0.52, 0.37); g.add(b);
  return g;
}

function buildDetailedFallbackAnimal(type) {
  const g = new THREE.Group();
  const bodyCol = type === 'cow' ? 0xf8fafc : type === 'sheep' ? 0xf3eee4 : 0xf7a8c2;
  const accCol = type === 'cow' ? 0x2c2420 : type === 'sheep' ? 0x4b413a : 0xe07097;
  const bm = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.8 });
  const am = new THREE.MeshStandardMaterial({ color: accCol, roughness: 0.82 });
  g.scale.setScalar(type === 'cow' ? 1.15 : type === 'sheep' ? 0.92 : 0.86);
  addBox(g, 0.78, 0.56, 1.18, bm, 0, 0.34, 0);
  addBox(g, 0.46, 0.44, 0.42, type === 'sheep' ? am : bm, 0, 0.6, 0.68);
  addBox(g, 0.32, 0.2, 0.14, new THREE.MeshStandardMaterial({ color: 0xf4b6c2 }), 0, 0.62, 0.9);
  if (type === 'cow') {
    addBox(g, 0.8, 0.28, 0.38, am, 0, 0.54, -0.14);
    addBox(g, 0.4, 0.26, 0.3, am, 0.21, 0.42, 0.28);
  }
  for (const ex of [-0.26, 0.26]) addBox(g, 0.14, 0.1, 0.1, am, ex, 0.92, 0.64);
  for (const [lx, lz] of [[-0.24, 0.38], [0.24, 0.38], [-0.24, -0.38], [0.24, -0.38]]) addBox(g, 0.15, 0.38, 0.15, am, lx, 0, lz);
  return g;
}

function addBox(p, w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  p.add(m);
  return m;
}

function markInteractive(group, kind, id) {
  group.traverse((o) => {
    if (o.isMesh) {
      o.userData.interact = { kind, id };
    }
  });
}

function addFenceRect(parent, cx, cz, w, d) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c683e, roughness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x6f4729, roughness: 0.9 });
  const hw = w / 2, hd = d / 2, step = 2.0;
  const side = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      addBox(parent, 0.16, 0.9, 0.16, dark, x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t);
    }
    const isH = Math.abs(z2 - z1) < 0.01;
    for (const ry of [0.32, 0.66]) addBox(parent, isH ? len : 0.1, 0.1, isH ? 0.1 : len, wood, (x1 + x2) / 2, ry, (z1 + z2) / 2);
  };
  side(cx - hw, cz - hd, cx + hw, cz - hd);
  side(cx - hw, cz + hd, cx + hw, cz + hd);
  side(cx - hw, cz - hd, cx - hw, cz + hd);
  side(cx + hw, cz - hd, cx + hw, cz + hd);
}

function buildRealisticBarn(barnTex, roofTex, cobbleTex) {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ map: barnTex, roughness: 0.82 });
  const roof = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.72 });
  const stone = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 });
  const winGlow = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.55 });

  // Stone foundation pad
  addBox(g, 9.6, 0.45, 7.6, stone, 0, 0, 0);
  // Main planked red barn body
  addBox(g, 8.8, 4.6, 6.6, red, 0, 0.45, 0);
  // Gambrel-style stepped roof
  const rf = new THREE.Mesh(new THREE.ConeGeometry(6.1, 3.0, 4), roof);
  rf.rotation.y = Math.PI / 4; rf.scale.set(1.22, 1, 0.95); rf.position.set(0, 6.5, 0); rf.castShadow = true; g.add(rf);
  // Roof ridge trim & cupola
  addBox(g, 1.3, 0.9, 1.3, red, 0, 7.2, 0);
  const cup = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.85, 4), roof);
  cup.rotation.y = Math.PI / 4; cup.position.set(0, 8.5, 0); g.add(cup);

  // Classic double white X barn doors
  addBox(g, 3.1, 3.0, 0.16, white, 0, 0.45, 3.32);
  addBox(g, 2.75, 2.7, 0.2, red, 0, 0.6, 3.33);
  const d1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 0.24), white);
  d1.position.set(0, 1.95, 3.36); d1.rotation.z = 0.76; g.add(d1);
  const d2 = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 0.24), white);
  d2.position.set(0, 1.95, 3.36); d2.rotation.z = -0.76; g.add(d2);

  // Hayloft window + pulley beam
  addBox(g, 1.5, 1.25, 0.2, white, 0, 3.7, 3.32);
  addBox(g, 1.12, 0.92, 0.24, winGlow, 0, 3.85, 3.32);
  addBox(g, 0.18, 0.18, 1.4, white, 0, 5.15, 3.8);

  // Tall metallic ribbed silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.62, 8.2, 18), new THREE.MeshStandardMaterial({ color: 0xcbd2d9, roughness: 0.36, metalness: 0.52 }));
  silo.position.set(5.9, 4.1, -0.5); silo.castShadow = true; silo.receiveShadow = true; g.add(silo);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.58, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.65 }));
  dome.position.set(5.9, 8.2, -0.5); g.add(dome);
  for (let ry = 1.6; ry < 7.8; ry += 1.5) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.045, 6, 20), new THREE.MeshStandardMaterial({ color: 0x52606d, metalness: 0.7 }));
    band.rotation.x = Math.PI / 2; band.position.set(5.9, ry, -0.5); g.add(band);
  }
  markInteractive(g, 'barn', 'barn');
  return g;
}

function buildOutsideShop(cobbleTex, roofTex) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.84 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf4ecdc, roughness: 0.82 });
  const cobble = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 });

  addBox(g, 5.8, 0.25, 4.2, cobble, 0, 0, 0);
  addBox(g, 4.8, 2.5, 2.6, cream, 0, 0.25, -0.4);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.5, 4), roof);
  rf.rotation.y = Math.PI / 4; rf.scale.set(1.3, 1, 0.85); rf.position.set(0, 3.4, -0.4); rf.castShadow = true; g.add(rf);
  addBox(g, 4.6, 0.95, 1.1, wood, 0, 0.25, 1.1);
  // Striped market awning
  for (let i = 0; i < 6; i++) {
    const col = i % 2 === 0 ? 0xc0392b : 0xfbf7ee;
    const st = addBox(g, 0.82, 0.12, 1.8, new THREE.MeshStandardMaterial({ color: col, roughness: 0.75 }), -2.05 + i * 0.82, 2.38, 1.15);
    st.rotation.x = 0.22;
  }
  // Display crates
  [0xf59e0b, 0x22c55e, 0xef4444].forEach((c, i) => addBox(g, 0.85, 0.36, 0.65, new THREE.MeshStandardMaterial({ color: c, roughness: 0.68 }), -1.35 + i * 1.35, 1.2, 1.1));
  markInteractive(g, 'shop', 'shop');
  return g;
}

function buildWindmill(roofTex) {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 2.1, 8.2, 10), new THREE.MeshStandardMaterial({ color: 0xebe5d9, roughness: 0.84 }));
  tower.position.y = 4.1; tower.castShadow = true; tower.receiveShadow = true; g.add(tower);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.42, 1.9, 10), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.82 }));
  cap.position.y = 9.0; cap.castShadow = true; g.add(cap);
  const rotor = new THREE.Group(); rotor.position.set(0, 7.6, 1.44);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6f4729, roughness: 0.86 });
  const sail = new THREE.MeshStandardMaterial({ color: 0xfbf6eb, roughness: 0.78 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 10), wood);
  hub.rotation.x = Math.PI / 2; rotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i * Math.PI) / 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.4, 0.1), wood); sp.position.y = 2.2; arm.add(sp);
    const cl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.2, 0.04), sail); cl.position.set(0.54, 2.5, 0.06); cl.rotation.y = 0.12; cl.castShadow = true; arm.add(cl);
    rotor.add(arm);
  }
  g.add(rotor); g.userData.rotor = rotor;
  return g;
}

export function buildMachineMesh(id, brickTex, roofTex) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x8f8a82, roughness: 0.9 });
  addBox(g, 2.9, 0.22, 2.5, stone, 0, 0, 0);

  if (id === 'feed_mill') {
    const green = new THREE.MeshStandardMaterial({ color: 0x2f7d43, roughness: 0.65 });
    addBox(g, 2.2, 1.65, 1.9, green, 0, 0.22, 0);
    const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.45, 1.2, 10), new THREE.MeshStandardMaterial({ color: 0xd9a74a, roughness: 0.72 }));
    hopper.position.set(0, 2.45, 0); hopper.castShadow = true; g.add(hopper);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 8, 16), wood);
    wheel.position.set(0, 1.15, 1.02); g.add(wheel);
    g.userData.spin = wheel;
  } else if (id === 'bakery') {
    const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86 });
    const fire = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xf97316, emissiveIntensity: 1.4 });
    addBox(g, 2.5, 0.95, 2.1, wood, 0, 0.22, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), brick);
    dome.position.set(0, 1.15, -0.08); dome.castShadow = true; g.add(dome);
    addBox(g, 0.72, 0.56, 0.18, fire, 0, 1.2, 0.82);
    addBox(g, 0.36, 1.45, 0.36, brick, -0.35, 1.85, -0.35);
  } else if (id === 'dairy') {
    const cream = new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.76 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
    const cheese = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62 });
    addBox(g, 2.55, 1.85, 2.1, cream, 0, 0.22, 0);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.1, 4), blue);
    rf.rotation.y = Math.PI / 4; rf.scale.set(1.2, 1, 0.96); rf.position.set(0, 2.55, 0); rf.castShadow = true; g.add(rf);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.26, 14), cheese);
    wheel.position.set(0, 1.2, 1.18); wheel.rotation.x = Math.PI / 2; g.add(wheel);
  } else if (id === 'loom') {
    const frame = new THREE.MeshStandardMaterial({ color: 0x7a4e2b, roughness: 0.84 });
    const cloth = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.85 });
    addBox(g, 2.5, 0.35, 2.0, frame, 0, 0.22, 0);
    for (const [px, pz] of [[-1.05, -0.8], [1.05, -0.8], [-1.05, 0.8], [1.05, 0.8]]) addBox(g, 0.16, 2.05, 0.16, frame, px, 0.4, pz);
    addBox(g, 2.8, 0.2, 2.4, roof, 0, 2.45, 0);
    addBox(g, 1.6, 1.2, 0.14, cloth, 0, 0.85, 0);
    addBox(g, 1.8, 0.22, 0.22, new THREE.MeshStandardMaterial({ color: 0x38bdf8 }), 0, 1.75, 0.45);
  } else {
    // Winery / Wine Machine
    const oak = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.82 });
    const wine = new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.45, metalness: 0.25 });
    addBox(g, 2.6, 0.5, 2.1, wood, 0, 0.22, 0);
    const barrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.35, 14), oak);
    barrel1.position.set(-0.52, 1.4, 0); barrel1.castShadow = true; g.add(barrel1);
    const barrel2 = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.15, 14), wine);
    barrel2.position.set(0.62, 1.3, 0); barrel2.castShadow = true; g.add(barrel2);
    addBox(g, 2.85, 0.16, 2.3, new THREE.MeshStandardMaterial({ map: roofTex }), 0, 2.35, 0);
    for (const px of [-1.15, 1.15]) addBox(g, 0.14, 1.7, 0.14, oak, px, 0.7, 0.9);
  }

  markInteractive(g, 'machine', id);
  return g;
}

export function buildFruitTreeMesh(treeDef) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.0, 8), new THREE.MeshStandardMaterial({ color: 0x68452c, roughness: 0.92 }));
  trunk.position.y = 1.0; trunk.castShadow = true; g.add(trunk);
  const foliageCol = treeDef.id === 'banana' ? 0x65a30d : treeDef.id === 'grapes' ? 0x3f7d3a : 0x3e8238;
  const folMat = new THREE.MeshStandardMaterial({ color: foliageCol, roughness: 0.82 });
  [[0, 2.5, 0, 1.25], [0.55, 2.15, 0.35, 0.82], [-0.52, 2.2, -0.28, 0.86]].forEach(([x, y, z, r]) => {
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), folMat);
    s.position.set(x, y, z); s.castShadow = true; g.add(s);
  });

  // Visible fruit cluster shown when ripe!
  const fruitCol = { apple: 0xdc2626, banana: 0xfacc15, grapes: 0x7e22ce, berries: 0x2563eb }[treeDef.id] || 0xef4444;
  const fruits = new THREE.Group();
  const fm = new THREE.MeshStandardMaterial({ color: fruitCol, roughness: 0.38, metalness: 0.1 });
  [[-0.55, 2.35, 0.85], [0.48, 2.5, 0.82], [0.05, 1.98, 0.95], [0.75, 2.1, 0.15], [-0.72, 2.15, -0.15]].forEach(([fx, fy, fz]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), fm);
    f.position.set(fx, fy, fz); fruits.add(f);
  });
  fruits.visible = false;
  g.add(fruits);
  g.userData.fruits = fruits;
  markInteractive(g, 'tree', treeDef.id);
  return g;
}

export function buildFarmTruck() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.38, metalness: 0.28 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf6f0e3, roughness: 0.55 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x264b68, roughness: 0.12, metalness: 0.7 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.9 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfacc15, emissiveIntensity: 0.7 });

  addBox(g, 3.7, 0.55, 1.8, red, 0, 0.35, 0);
  addBox(g, 1.48, 0.94, 1.65, cream, 0.55, 0.88, 0);
  addBox(g, 0.14, 0.56, 1.44, glass, 1.26, 1.02, 0);
  addBox(g, 0.98, 0.44, 1.68, red, 1.52, 0.62, 0);
  addBox(g, 1.88, 0.58, 0.12, wood, -0.96, 0.88, 0.84);
  addBox(g, 1.88, 0.58, 0.12, wood, -0.96, 0.88, -0.84);
  addBox(g, 0.12, 0.58, 1.74, wood, -1.86, 0.88, 0);
  addBox(g, 0.1, 0.22, 0.28, lamp, 2.0, 0.62, 0.54);
  addBox(g, 0.1, 0.22, 0.28, lamp, 2.0, 0.62, -0.54);

  const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12); wg.rotateX(Math.PI / 2);
  const wheels = [];
  for (const [wx, wz] of [[1.15, 0.9], [1.15, -0.9], [-1.05, 0.9], [-1.05, -0.9]]) {
    const wh = new THREE.Mesh(wg, tire); wh.position.set(wx, 0.42, wz); wh.castShadow = true; g.add(wh); wheels.push(wh);
  }
  const cargo = new THREE.Group();
  addBox(cargo, 0.72, 0.56, 0.72, new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.85 }), -0.75, 0.9, 0.34);
  addBox(cargo, 0.68, 0.62, 0.68, new THREE.MeshStandardMaterial({ color: 0x5ba345, roughness: 0.8 }), -0.78, 0.9, -0.38);
  addBox(cargo, 0.62, 0.52, 0.62, new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.8 }), -1.42, 0.9, 0);
  cargo.visible = false; g.add(cargo);
  g.userData.wheels = wheels; g.userData.cargo = cargo;
  markInteractive(g, 'truck', 'truck');
  return g;
}

export function buildDeliveryBike() {
  const g = new THREE.Group();
  const scooter = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.4 });
  const jacket = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7 });
  const helmet = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.9 });
  addBox(g, 1.55, 0.32, 0.42, scooter, 0, 0.34, 0);
  addBox(g, 0.26, 0.78, 0.38, scooter, 0.55, 0.48, 0);
  addBox(g, 0.14, 0.16, 0.82, tire, 0.56, 1.24, 0);
  const wg = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10); wg.rotateX(Math.PI / 2);
  const wheels = [];
  for (const wx of [-0.58, 0.62]) { const wh = new THREE.Mesh(wg, tire); wh.position.set(wx, 0.28, 0); wh.castShadow = true; g.add(wh); wheels.push(wh); }
  addBox(g, 0.38, 0.45, 0.46, new THREE.MeshStandardMaterial({ color: 0x1e293b }), -0.05, 0.62, 0);
  addBox(g, 0.42, 0.62, 0.52, jacket, 0.02, 1.02, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe3b18a }));
  head.position.set(0.08, 1.78, 0); g.add(head);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), helmet);
  helm.position.set(0.07, 1.82, 0); g.add(helm);
  addBox(g, 0.68, 0.66, 0.68, boxMat, -0.58, 0.9, 0);
  addBox(g, 0.7, 0.12, 0.7, new THREE.MeshStandardMaterial({ color: 0xfef08a }), -0.58, 1.24, 0);
  g.userData.wheels = wheels;
  markInteractive(g, 'bike', 'bike');
  return g;
}

// Golden VIP Vintage Sedan Car arriving every 5 min from Lv 3!
export function buildVipCar() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.22, metalness: 0.78 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.1, metalness: 0.75 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.9 });
  addBox(g, 4.1, 0.65, 1.88, gold, 0, 0.36, 0);
  addBox(g, 2.0, 0.76, 1.66, gold, -0.15, 0.98, 0);
  addBox(g, 1.85, 0.52, 1.7, glass, -0.15, 1.05, 0);
  addBox(g, 0.18, 0.18, 1.98, chrome, 2.08, 0.42, 0);
  addBox(g, 0.18, 0.18, 1.98, chrome, -2.08, 0.42, 0);
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.9 }));
  crown.position.set(-0.15, 2.1, 0); g.add(crown);
  const wg = new THREE.CylinderGeometry(0.4, 0.4, 0.26, 12); wg.rotateX(Math.PI / 2);
  const wheels = [];
  for (const [wx, wz] of [[1.25, 0.95], [1.25, -0.95], [-1.25, 0.95], [-1.25, -0.95]]) {
    const wh = new THREE.Mesh(wg, tire); wh.position.set(wx, 0.4, wz); wh.castShadow = true; g.add(wh); wheels.push(wh);
  }
  g.userData.wheels = wheels; g.userData.crown = crown;
  markInteractive(g, 'vip', 'vip');
  return g;
}

function buildTree(x, z, scale = 1, kind = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.92 }));
  tr.position.y = 0.8; tr.castShadow = true; g.add(tr);
  if (kind === 0) {
    const mat = new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? 0x3b7a38 : 0x4c9142, roughness: 0.82 });
    [[0, 2.2, 0, 1.15], [0.55, 1.85, 0.35, 0.78], [-0.52, 1.9, -0.28, 0.82]].forEach(([px, py, pz, r]) => {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat); s.position.set(px, py, pz); s.castShadow = true; g.add(s);
    });
  } else {
    const pm = new THREE.MeshStandardMaterial({ color: 0x2d6437, roughness: 0.85 });
    [[1.8, 1.25, 1.65], [2.7, 0.95, 1.4], [3.45, 0.62, 1.1]].forEach(([py, r, h]) => {
      const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), pm); c.position.y = py; c.castShadow = true; g.add(c);
    });
  }
  return g;
}

export function buildCozyWorld(scene, animals) {
  const group = new THREE.Group();
  const grassTex = makeRealisticGrass();
  const barnTex = makeBarnWoodTexture();
  const roofTex = makeShingleRoofTexture('#4f362c');
  const cobbleTex = makeCobbleTexture();
  const brickTex = makeBrickTexture();
  const roadTex = makeDirtRoadTexture();

  // Bigger lush valley meadow!
  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 56), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);

  // Cobblestone courtyard linking Barn, Machines & Fields
  const yard = new THREE.Mesh(new THREE.BoxGeometry(30, 0.04, 4.2), new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9 }));
  yard.position.set(0, 0.02, -10.8); yard.receiveShadow = true; group.add(yard);

  // Main textured country dirt delivery road
  const road = new THREE.Mesh(new THREE.BoxGeometry(150, 0.05, 5.2), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 }));
  road.position.set(0, 0.025, 18.2); road.receiveShadow = true; group.add(road);
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf0e2c4, roughness: 0.9 });
  for (let dx = -68; dx <= 68; dx += 4.6) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.14), dashMat);
    d.position.set(dx, 0.03, 18.2); group.add(d);
  }

  // Clickable Iconic Red Barn + Silo!
  const barn = buildRealisticBarn(barnTex, roofTex, cobbleTex);
  barn.position.set(-1.5, 0, -16.0);
  group.add(barn);

  // Clickable Outside Shop / General Store!
  const shop = buildOutsideShop(cobbleTex, roofTex);
  shop.position.set(-2.5, 0, 13.8);
  group.add(shop);

  // Order Notice Board (clickable -> Truck Orders)
  const board = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  addBox(board, 0.18, 2.2, 0.18, dark, -0.82, 0, 0);
  addBox(board, 0.18, 2.2, 0.18, dark, 0.82, 0, 0);
  addBox(board, 2.1, 1.45, 0.18, new THREE.MeshStandardMaterial({ color: 0xa17042, roughness: 0.85 }), 0, 1.0, 0);
  addBox(board, 2.35, 0.18, 0.36, dark, 0, 2.42, 0);
  addBox(board, 0.48, 0.54, 0.05, new THREE.MeshStandardMaterial({ color: 0xfdf6e3 }), -0.5, 1.56, 0.11);
  addBox(board, 0.48, 0.5, 0.05, new THREE.MeshStandardMaterial({ color: 0xfef08a }), 0.12, 1.58, 0.11);
  addBox(board, 0.48, 0.48, 0.05, new THREE.MeshStandardMaterial({ color: 0xbbf7d0 }), 0.5, 1.12, 0.11);
  board.position.set(4.8, 0, 13.8);
  markInteractive(board, 'truck', 'truck');
  group.add(board);

  // Windmill & Farmhouse
  const windmill = buildWindmill(roofTex);
  windmill.position.set(-23.5, 0, -16.0);
  group.add(windmill);

  // Fenced Animal Pastures + Chicken Coop
  for (const a of Object.values(animals)) addFenceRect(group, a.pasture.x, a.pasture.z, a.pasture.w, a.pasture.d);
  const coop = new THREE.Group();
  addBox(coop, 2.3, 1.4, 1.8, new THREE.MeshStandardMaterial({ color: 0xf4e4c1, roughness: 0.85 }), 0, 0.25, 0);
  const crf = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.95, 4), new THREE.MeshStandardMaterial({ map: roofTex }));
  crf.rotation.y = Math.PI / 4; crf.scale.set(1.15, 1, 0.9); crf.position.set(0, 2.1, 0); crf.castShadow = true; coop.add(crf);
  coop.position.set(-17.4, 0, -6.5);
  group.add(coop);

  // Pond with glossy water & boulders
  const pond = new THREE.Mesh(new THREE.CircleGeometry(4.5, 28), new THREE.MeshStandardMaterial({ color: 0x2f8fb0, roughness: 0.12, metalness: 0.42 }));
  pond.rotation.x = -Math.PI / 2; pond.scale.set(1.2, 0.85, 1); pond.position.set(-23.5, 0.04, 12.2); group.add(pond);

  // Framing forest ring & rolling hills
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * Math.PI * 2;
    const r = 34 + (i % 3) * 5.5 + Math.random() * 3;
    const tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    if (tz > 12 && tz < 23.5) continue;
    group.add(buildTree(tx, tz, 1.05 + Math.random() * 0.65, i % 2));
  }
  const hm = new THREE.MeshStandardMaterial({ color: 0x4b823f, roughness: 0.96 });
  [[-62, -56, 36, 15], [0, -74, 46, 19], [64, -54, 38, 16], [-72, 4, 32, 12], [74, 8, 32, 13]].forEach(([x, z, r, h]) => {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), hm);
    hill.scale.set(1.3, h / r, 1); hill.position.set(x, -3, z); group.add(hill);
  });

  // Drifting sunlit clouds
  const clouds = [];
  const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0.78 });
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const pf = new THREE.Mesh(new THREE.DodecahedronGeometry(3.0 + Math.random() * 2.0, 1), cm);
      pf.position.set((p - 1) * 2.8, Math.random() * 0.5, 0); pf.scale.set(1.3, 0.48, 0.95); cg.add(pf);
    }
    cg.position.set((Math.random() - 0.5) * 110, 30 + Math.random() * 8, -26 + (Math.random() - 0.5) * 55);
    group.add(cg); clouds.push({ g: cg, speed: 0.8 + Math.random() * 0.9 });
  }

  // 3 Distinct Delivery Vehicles on the country road!
  const truck = buildFarmTruck(); truck.position.set(6.4, 0.05, 17.0); group.add(truck);
  const bike = buildDeliveryBike(); bike.position.set(-56, 0.05, 19.3); bike.visible = false; group.add(bike);
  const vipCar = buildVipCar(); vipCar.position.set(-56, 0.05, 19.3); vipCar.visible = false; group.add(vipCar);

  scene.add(group);
  return { group, windmill, clouds, barn, shop, board, truck, bike, vipCar, textures: { brickTex, roofTex } };
}
