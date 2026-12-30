import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PLOT_SIZE } from './constants.js';
import {
  makeRealisticGrass,
  makeDirtRoadTexture,
} from './textures.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const glbCache = new Map();

// Report any missing GLB transparently (NO plain box replacements!)
export const MISSING_MODELS = [];

function normalizeMaterial(mat) {
  if (!mat) return mat;
  // Critical fix: several HuggingFace CC0 GLBs (crops/animals) have baseColorFactor alpha = 0!
  mat.transparent = false;
  mat.opacity = 1;
  mat.depthWrite = true;
  if (mat.isMeshStandardMaterial) {
    mat.roughness = Math.max(0.55, Math.min(0.92, mat.roughness ?? 0.78));
    mat.metalness = Math.min(0.18, mat.metalness ?? 0.04);
  }
  return mat;
}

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
            if (Array.isArray(o.material)) o.material = o.material.map((m) => normalizeMaterial(m.clone()));
            else if (o.material) o.material = normalizeMaterial(o.material.clone());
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
        if (!MISSING_MODELS.includes(url)) MISSING_MODELS.push(url);
        reject(err);
      }
    );
  });
}

function groundClone(raw, { width, depth, height, fitRatio = 1 } = {}) {
  const clone = raw.clone(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  let s = 1;
  if (width && depth) {
    s = Math.min((width * fitRatio) / Math.max(size.x, 0.01), (depth * fitRatio) / Math.max(size.z, 0.01));
  } else if (height) {
    s = height / Math.max(size.y, 0.01);
  } else if (width) {
    s = (width * fitRatio) / Math.max(Math.max(size.x, size.z), 0.01);
  }
  clone.scale.setScalar(s);
  const b2 = new THREE.Box3().setFromObject(clone);
  const c2 = new THREE.Vector3();
  b2.getCenter(c2);
  clone.position.set(-c2.x, -b2.min.y, -c2.z);
  const wrap = new THREE.Group();
  wrap.add(clone);
  return wrap;
}

function markInteractive(group, kind, id) {
  group.traverse((o) => {
    if (o.isMesh) o.userData.interact = { kind, id };
  });
}

// ---------- REAL CC0 CROPS (NO plain boxes!) ----------
const GLB_CROP_MAP = {
  wheat: 'wheat',
  corn: 'corn',
  carrot: 'carrot',
  tomato: 'tomato',
  pumpkin: 'pumpkin',
};

export async function spawnCropModel(cropId, stage) {
  const mapped = GLB_CROP_MAP[cropId];
  if (!mapped) {
    console.warn(`[Missing GLB] No CC0 crop model for: ${cropId}`);
    return new THREE.Group();
  }
  try {
    const raw = await loadGLB(`./models/crops/${mapped}-${stage}.glb`);
    const targetH = cropId === 'pumpkin' ? 0.28 + stage * 0.14 : cropId === 'wheat' ? 0.36 + stage * 0.28 : 0.34 + stage * 0.26;
    const proto = groundClone(raw, { height: targetH });
    const pb = new THREE.Box3().setFromObject(proto);
    const ps = new THREE.Vector3();
    pb.getSize(ps);
    const maxW = PLOT_SIZE * 0.42;
    if (Math.max(ps.x, ps.z) > maxW) {
      proto.scale.multiplyScalar(maxW / Math.max(ps.x, ps.z));
    }

    const g = new THREE.Group();
    for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      const inst = proto.clone(true);
      inst.position.set(ox, 0, oz);
      inst.rotation.y = (ox + oz) * 2.0;
      g.add(inst);
    }
    return g;
  } catch (err) {
    console.warn(`[Missing GLB] Failed crop ${cropId}-${stage}:`, err);
    return new THREE.Group();
  }
}

// ---------- REAL CC0 ANIMALS (NO plain boxes!) ----------
export async function spawnAnimalModel(type) {
  const map = {
    cow: './models/animals/cow.glb',
    sheep: './models/animals/sheep.glb',
    pig: './models/animals/pig.glb',
  };
  if (!map[type]) {
    console.warn(`[Missing GLB] No CC0 animal model for: ${type}`);
    return new THREE.Group();
  }
  const targetH = type === 'cow' ? 1.65 : type === 'sheep' ? 1.12 : 1.0;
  try {
    const raw = await loadGLB(map[type]);
    return groundClone(raw, { height: targetH });
  } catch (err) {
    console.warn(`[Missing GLB] Failed animal ${type}:`, err);
    return new THREE.Group();
  }
}

// ---------- REAL CC0 MACHINES (NO plain boxes!) ----------
const MACHINE_GLB_MAP = {
  feed_mill: './models/agro/silos_graos.glb',
  bakery: './models/agro/torrefacao_cafe.glb',
  dairy: './models/agro/curral_leiteria.glb',
  loom: './models/agro/feira_livre.glb',
  winery: './models/agro/alambique.glb',
};

export function buildMachineMesh(id) {
  const g = new THREE.Group();
  const url = MACHINE_GLB_MAP[id];
  if (!url) {
    console.warn(`[Missing GLB] No CC0 machine model for: ${id}`);
    return g;
  }
  loadGLB(url)
    .then((raw) => {
      const obj = groundClone(raw, { width: 4.8, depth: 4.4 });
      markInteractive(obj, 'machine', id);
      g.add(obj);
    })
    .catch((err) => console.warn(`[Missing GLB] Failed machine ${id}:`, err));
  return g;
}

// ---------- REAL CC0 FRUIT TREES (NO plain boxes!) ----------
const TREE_GLB_MAP = {
  apple: './models/kenney/tree-oak.glb',
  banana: './models/veg/buriti.glb',
  grapes: './models/kenney/tree-fat.glb',
  berries: './models/crops/bush-berries-4.glb',
};

export function buildFruitTreeMesh(treeDef) {
  const g = new THREE.Group();
  const url = TREE_GLB_MAP[treeDef.id];
  if (!url) return g;
  loadGLB(url)
    .then((raw) => {
      const obj = groundClone(raw, { height: treeDef.id === 'berries' ? 1.8 : 4.2 });
      markInteractive(obj, 'tree', treeDef.id);
      g.add(obj);
    })
    .catch((err) => console.warn(`[Missing GLB] Failed fruit tree ${treeDef.id}:`, err));

  // Small rounded fruit indicator dots (hidden until ripe)
  const fruitCol = { apple: 0xef4444, banana: 0xfacc15, grapes: 0x9333ea, berries: 0x2563eb }[treeDef.id] || 0xef4444;
  const fruits = new THREE.Group();
  const fm = new THREE.MeshStandardMaterial({ color: fruitCol, roughness: 0.35 });
  [[-0.5, 2.3, 0.8], [0.5, 2.45, 0.78], [0, 1.95, 0.92], [0.7, 2.1, 0.15]].forEach(([fx, fy, fz]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), fm);
    f.position.set(fx, fy, fz);
    fruits.add(f);
  });
  fruits.visible = false;
  g.add(fruits);
  g.userData.fruits = fruits;
  return g;
}

// ---------- REAL CC0 DELIVERY VEHICLES (NO plain boxes!) ----------
export function buildFarmTruck() {
  const g = new THREE.Group();
  loadGLB('./models/kenney/truck.glb')
    .then((raw) => {
      const obj = groundClone(raw, { width: 4.1 });
      obj.rotation.y = Math.PI / 2; // Face +X along the road
      markInteractive(obj, 'truck', 'truck');
      g.add(obj);
    })
    .catch((err) => console.warn('[Missing GLB] truck.glb:', err));
  g.userData.wheels = [];
  g.userData.cargo = new THREE.Group();
  return g;
}

export function buildDeliveryBike() {
  const g = new THREE.Group();
  loadGLB('./models/kenney/delivery.glb')
    .then((raw) => {
      const obj = groundClone(raw, { width: 3.1 });
      obj.rotation.y = Math.PI / 2; // Face +X along the road
      markInteractive(obj, 'bike', 'bike');
      g.add(obj);
    })
    .catch((err) => console.warn('[Missing GLB] delivery.glb:', err));
  g.userData.wheels = [];
  return g;
}

export function buildVipCar() {
  const g = new THREE.Group();
  loadGLB('./models/kenney/suv-luxury.glb')
    .then((raw) => {
      const obj = groundClone(raw, { width: 4.0 });
      obj.rotation.y = Math.PI / 2;
      // Warm golden VIP sheen
      obj.traverse((o) => {
        if (o.isMesh && o.material?.isMeshStandardMaterial) {
          o.material = o.material.clone();
          o.material.color.lerp(new THREE.Color(0xfacc15), 0.55);
          o.material.roughness = 0.28;
          o.material.metalness = 0.45;
        }
      });
      markInteractive(obj, 'vip', 'vip');
      g.add(obj);
    })
    .catch((err) => console.warn('[Missing GLB] suv-luxury.glb:', err));
  g.userData.wheels = [];
  return g;
}

// ---------- BRIGHT, ROUNDED, CARTOON 3D FARM VALLEY ----------
export function buildCozyWorld(scene, animals) {
  const group = new THREE.Group();
  const grassTex = makeRealisticGrass();
  const roadTex = makeDirtRoadTexture();

  // Bright, warm cartoon green meadow (flat corridor along road & river!)
  const groundGeo = new THREE.PlaneGeometry(240, 220, 48, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position;
  const riverZAt = (x) => 22.8 + Math.sin(x * 0.06) * 1.4;

  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i);
    const z = gp.getZ(i);
    const dCenter = Math.hypot(x * 0.72, z * 0.92);
    let h = 0;
    const onCorridor = z > 12.0 && z < 20.0;
    if (dCenter > 42 && !onCorridor) {
      const k = (dCenter - 42) / 55;
      h += Math.pow(k, 1.5) * 12 + Math.sin(x * 0.08) * Math.cos(z * 0.09) * Math.min(1, k) * 2.2;
    }
    const rDist = Math.abs(z - riverZAt(x));
    if (rDist < 4.4) {
      const dip = Math.cos((rDist / 4.4) * (Math.PI / 2));
      h -= dip * dip * 1.45;
    }
    gp.setY(i, h);
  }
  groundGeo.computeVertexNormals();

  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xb7eb8f, // Fresh bright cartoon sunny green!
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  ground.receiveShadow = true;
  group.add(ground);

  // Cheerful bright sky-blue winding river (spans full valley!)
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.92 })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -0.42, 22.8);
  river.receiveShadow = true;
  group.add(river);

  // Warm sandy dirt country road across the full valley (never clips inside view!)
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 5.4),
    new THREE.MeshStandardMaterial({ map: roadTex, color: 0xf6dfba, roughness: 0.95 })
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.06, 16.5);
  road.receiveShadow = true;
  group.add(road);

  // Helper to place verified colored CC0 GLBs
  const placeGLB = (url, x, z, opts, ry = 0, y = 0, interactKind = null, interactId = null) => {
    loadGLB(url)
      .then((raw) => {
        const obj = groundClone(raw, opts);
        obj.position.set(x, y, z);
        obj.rotation.y = ry;
        if (interactKind) markInteractive(obj, interactKind, interactId);
        group.add(obj);
      })
      .catch((err) => console.warn(`[Missing GLB] ${url}:`, err));
  };

  // --- HERO REAL CC0 FARM BUILDINGS (ZERO plain boxes!) ---
  const barn = new THREE.Group();
  barn.position.set(-1.5, 0, -14.2);
  loadGLB('./models/agro/sede_sitio.glb').then((raw) => {
    const obj = groundClone(raw, { width: 12.2, depth: 10.2 });
    markInteractive(obj, 'barn', 'barn');
    barn.add(obj);
  });
  group.add(barn);

  const shop = new THREE.Group();
  shop.position.set(-3.2, 0, 11.4);
  loadGLB('./models/kenney/stall-red.glb').then((raw) => {
    const obj = groundClone(raw, { width: 4.8, depth: 3.8 });
    markInteractive(obj, 'shop', 'shop');
    shop.add(obj);
  });
  group.add(shop);

  // Green produce stall right beside the main shop for market charm
  placeGLB('./models/kenney/stall-green.glb', 2.4, 11.4, { width: 4.2, depth: 3.5 }, 0, 0, 'shop', 'shop');

  // Order notice board / wooden cart beside road
  placeGLB('./models/kenney/cart.glb', 6.4, 11.8, { width: 3.0 }, -0.35, 0, 'truck', 'truck');

  // Real CC0 farm water tower (clean replacement until a dedicated CC0 windmill tower is sourced)
  const windmill = new THREE.Group();
  windmill.position.set(-22.5, 0, -14.8);
  loadGLB('./models/agro/caixa_dagua.glb').then((raw) => {
    windmill.add(groundClone(raw, { height: 7.4 }));
  });
  group.add(windmill);

  // Real CC0 farm complexes framing the valley (kept clear of machine & tree spawn spots)
  placeGLB('./models/agro/silos_graos.glb', -11.0, -21.5, { width: 8.6, depth: 7.4 }, 0);
  placeGLB('./models/agro/viveiro_mudas.glb', 10.5, -21.5, { width: 8.4, depth: 6.8 }, 0);
  placeGLB('./models/agro/piscicultura.glb', -22.5, 10.6, { width: 9.4, depth: 7.4 }, 0.12);
  placeGLB('./models/agro/granja_aves.glb', -24.8, -4.8, { width: 8.2, depth: 6.8 }, 0.35);

  // Cute yellow Kenney tractor parked by the east fields!
  placeGLB('./models/kenney/tractor.glb', 20.5, 11.2, { width: 4.0 }, -0.8);

  // Kenney rounded wooden bridge spanning the blue river!
  placeGLB('./models/kenney/bridge-woodround.glb', 0, riverZAt(0), { width: 6.4, depth: 9.8 }, 0, -0.35);

  // Kenney warm road lanterns
  for (const [lx, lz] of [[-12, 13.5], [10.5, 13.5], [-4.0, 19.6], [4.0, 19.6]]) {
    placeGLB('./models/kenney/lantern.glb', lx, lz, { height: 2.8 }, 0);
  }

  // Real CC0 fences around the 4 animal pastures! (fence.glb long-axis is Z!)
  loadGLB('./models/kenney/fence.glb').then((raw) => {
    const segLen = 2.0;
    const segProto = groundClone(raw, { depth: segLen });
    for (const a of Object.values(animals)) {
      const { x, z, w, d } = a.pasture;
      const hw = w / 2, hd = d / 2;
      const countX = Math.max(2, Math.round(w / segLen));
      const stepX = w / countX;
      for (let i = 0; i < countX; i++) {
        const fx = -hw + stepX * (i + 0.5);
        const f1 = segProto.clone(true); f1.position.set(x + fx, 0, z - hd); f1.rotation.y = Math.PI / 2; f1.scale.z = stepX / segLen; group.add(f1);
        const f2 = segProto.clone(true); f2.position.set(x + fx, 0, z + hd); f2.rotation.y = Math.PI / 2; f2.scale.z = stepX / segLen; group.add(f2);
      }
      const countZ = Math.max(2, Math.round(d / segLen));
      const stepZ = d / countZ;
      for (let i = 0; i < countZ; i++) {
        const fz = -hd + stepZ * (i + 0.5);
        const f3 = segProto.clone(true); f3.position.set(x - hw, 0, z + fz); f3.rotation.y = 0; f3.scale.z = stepZ / segLen; group.add(f3);
        const f4 = segProto.clone(true); f4.position.set(x + hw, 0, z + fz); f4.rotation.y = 0; f4.scale.z = stepZ / segLen; group.add(f4);
      }
    }
  });

  // Lily pads on the blue river + log stack + red mushrooms
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    placeGLB('./models/kenney/lily-large.glb', i * 7.5 + (Math.random() - 0.5) * 2, riverZAt(i * 7.5) + (Math.random() - 0.5) * 3, { width: 1.5 }, Math.random() * 6, -0.36);
  }
  placeGLB('./models/kenney/log-stack.glb', -7.2, -13.0, { width: 2.2 }, 0.4);
  placeGLB('./models/kenney/mushroom-redgroup.glb', -15.5, 13.8, { width: 1.4 }, 0.5);

  // Lush bright cartoon Kenney & tropical trees + flowers framing the valley!
  const treeUrls = [
    './models/kenney/tree-oak.glb',
    './models/kenney/tree-fat.glb',
    './models/kenney/tree-pinerounda.glb',
    './models/veg/ipe_amarelo.glb',
    './models/kenney/tree-large.glb',
  ];
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2;
    const r = 30 + (i % 3) * 5.2;
    const tx = Math.cos(ang) * r;
    const tz = Math.sin(ang) * r - 1;
    if (tz > 12.5 && tz < 27.5) continue; // Keep road & river clear
    placeGLB(treeUrls[i % treeUrls.length], tx, tz, { height: 5.0 + (i % 3) * 1.4 }, i * 0.9);
  }

  // Cheerful cartoon wildflowers around the paths & meadows!
  const flowerUrls = [
    './models/kenney/flower-yellowa.glb',
    './models/kenney/flower-reda.glb',
    './models/kenney/flower-purplea.glb',
  ];
  for (let i = 0; i < 26; i++) {
    const fx = (Math.random() - 0.5) * 48;
    const fz = (Math.random() - 0.5) * 28;
    if (fx > -13 && fx < 13 && fz > -8 && fz < 10) continue;
    if (fz > 12.5) continue;
    placeGLB(flowerUrls[i % 3], fx, fz, { height: 0.72 }, Math.random() * 6);
  }

  // Soft, bright rounded cartoon clouds (lightweight!)
  const clouds = [];
  const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.85, depthWrite: false });
  for (let i = 0; i < 7; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 3; p++) {
      const pf = new THREE.Mesh(new THREE.SphereGeometry(2.6 + Math.random() * 1.4, 10, 8), cm);
      pf.position.set((p - 1) * 2.5, Math.random() * 0.4, 0);
      pf.scale.set(1.25, 0.52, 0.9);
      cg.add(pf);
    }
    cg.position.set((Math.random() - 0.5) * 100, 32 + Math.random() * 6, -24 + (Math.random() - 0.5) * 40);
    group.add(cg);
    clouds.push({ g: cg, speed: 0.7 + Math.random() * 0.7 });
  }

  // 3 Distinct CC0 Delivery Vehicles on the country road!
  const truck = buildFarmTruck(); truck.position.set(6.8, 0.04, 15.8); group.add(truck);
  const bike = buildDeliveryBike(); bike.position.set(-56, 0.04, 17.6); bike.visible = false; group.add(bike);
  const vipCar = buildVipCar(); vipCar.position.set(-56, 0.04, 17.6); vipCar.visible = false; group.add(vipCar);

  scene.add(group);
  return { group, windmill, clouds, barn, shop, truck, bike, vipCar, textures: {} };
}
