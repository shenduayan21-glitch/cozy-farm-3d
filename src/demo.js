import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const canvas = document.getElementById('canvas');
const lfill = document.getElementById('lfill');
const loaderEl = document.getElementById('loader');

// ---------------- RENDERER + BLOOM ----------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xf2cfa6, 0.0068);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.4, 340);
camera.position.set(28, 17, 34);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.55, 0.85);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 1.4, 2);
controls.minDistance = 8;
controls.maxDistance = 82;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minPolarAngle = Math.PI * 0.14;
controls.update();

// Subtle sky environment map for realistic water/metal/glass sheen
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(
  new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 10),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        t: { value: new THREE.Color(0x5b89c4) },
        m: { value: new THREE.Color(0xf6d8b4) },
        b: { value: new THREE.Color(0x4b633c) },
      },
      vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 t,m,b; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>=0.?mix(m,t,pow(h,.55)):mix(m,b,pow(-h,.55)); gl_FragColor=vec4(c,1.); }`,
    })
  )
);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
pmrem.dispose();

// ---------------- SKY DOME + LIGHTING ----------------
const skyUniforms = {
  topColor: { value: new THREE.Color(0x3a6799) },
  horizonColor: { value: new THREE.Color(0xf6c992) },
  sunDir: { value: new THREE.Vector3(0.65, 0.28, -0.55).normalize() },
  sunColor: { value: new THREE.Color(0xffdfa6) },
  sunGlow: { value: 0.9 },
};
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(220, 28, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform vec3 topColor, horizonColor, sunDir, sunColor; uniform float sunGlow; varying vec3 vD;
      void main(){
        float h = clamp(vD.y, 0.0, 1.0);
        vec3 c = mix(horizonColor, topColor, pow(h, 0.55));
        float s = max(dot(normalize(vD), normalize(sunDir)), 0.0);
        c += sunColor * pow(s, 36.0) * sunGlow * 1.4;
        c += sunColor * pow(s, 6.0) * sunGlow * 0.28;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  })
);
scene.add(skyDome);

const hemiLight = new THREE.HemisphereLight(0xffe7c6, 0x4b6a38, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffd9a3, 2.5);
sunLight.position.set(42, 24, -26);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
const sd = 48;
sunLight.shadow.camera.left = -sd; sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd; sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.camera.near = 6; sunLight.shadow.camera.far = 140;
sunLight.shadow.bias = -0.00045;
sunLight.shadow.normalBias = 0.04;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight(0x9bc4f2, 0.45);
fillLight.position.set(-32, 22, 30);
scene.add(fillLight);

// ---------------- PROCEDURAL MEADOW + RIVER TEXTURES ----------------
function makeMeadowTex() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5d9242'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 85; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 18 + Math.random() * 60;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, Math.random() > 0.42 ? 'rgba(146,192,82,0.28)' : 'rgba(54,96,38,0.26)');
    g.addColorStop(1, 'rgba(93,146,66,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 7500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(170,210,96,0.22)' : 'rgba(46,84,34,0.22)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 16);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function makeWaterBump() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 12 + Math.random() * 26;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const v = Math.random() > 0.5 ? 215 : 48;
    g.addColorStop(0, `rgba(${v},${v},${v},0.22)`); g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.25);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 3);
  return t;
}

function makeSoilTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c4527'; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 28) {
    ctx.fillStyle = 'rgba(42,24,10,0.45)'; ctx.fillRect(0, y, 256, 12);
    ctx.fillStyle = 'rgba(148,100,58,0.22)'; ctx.fillRect(0, y + 12, 256, 10);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Sculpted undulating valley terrain (flat center farmstead, rolling scenic hills on horizon, carved river channel!)
const terrainGeo = new THREE.PlaneGeometry(190, 190, 72, 72);
terrainGeo.rotateX(-Math.PI / 2);
const tPos = terrainGeo.attributes.position;
const riverZAt = (x) => 18.5 + Math.sin(x * 0.08) * 3.8;
for (let i = 0; i < tPos.count; i++) {
  const x = tPos.getX(i);
  const z = tPos.getZ(i);
  const dCenter = Math.hypot(x * 0.85, (z + 2) * 0.95);
  let h = 0;
  // Scenic valley rim hills smoothly rising outside the farm
  if (dCenter > 30) {
    const k = (dCenter - 30) / 55;
    h += Math.pow(k, 1.8) * 20 + Math.sin(x * 0.09) * Math.cos(z * 0.09) * Math.min(1, k) * 4.2;
  }
  // Gently carved winding river bed along front/south meadow
  const rDist = Math.abs(z - riverZAt(x));
  if (rDist < 5.6 && x > -80 && x < 80) {
    const dip = Math.cos((rDist / 5.6) * (Math.PI / 2));
    h -= dip * dip * 1.65;
  }
  tPos.setY(i, h);
}
terrainGeo.computeVertexNormals();
const terrainMat = new THREE.MeshStandardMaterial({ map: makeMeadowTex(), roughness: 0.94 });
const terrain = new THREE.Mesh(terrainGeo, terrainMat);
terrain.receiveShadow = true;
scene.add(terrain);

// Glossy animated river water plane
const waterBump = makeWaterBump();
const waterMat = new THREE.MeshStandardMaterial({
  color: 0x227ea3, roughness: 0.12, metalness: 0.58,
  bumpMap: waterBump, bumpScale: 0.25, transparent: true, opacity: 0.9,
});
const river = new THREE.Mesh(new THREE.PlaneGeometry(180, 18), waterMat);
river.rotation.x = -Math.PI / 2;
river.position.set(0, -0.45, 18.5);
river.receiveShadow = true;
scene.add(river);

// Warm organic gravel/dirt farm courtyard path connecting every farmstead building
const pathMat = new THREE.MeshStandardMaterial({ color: 0xbda072, roughness: 0.95 });
const mainRoad = new THREE.Mesh(new THREE.BoxGeometry(56, 0.08, 3.8), pathMat);
mainRoad.position.set(0, 0.03, 9.4); mainRoad.receiveShadow = true; scene.add(mainRoad);
const crossPath = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 22), pathMat);
crossPath.position.set(0, 0.03, -1.5); crossPath.receiveShadow = true; scene.add(crossPath);

// Charming wooden footbridge spanning the river
const bridge = new THREE.Group();
const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.86 });
for (let bz = -4.8; bz <= 4.8; bz += 0.65) {
  const plank = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.55), woodMat);
  plank.position.set(0, 0.3 + Math.cos(bz * 0.28) * 0.45, bz);
  plank.castShadow = true; plank.receiveShadow = true;
  bridge.add(plank);
}
for (const bx of [-1.55, 1.55]) {
  for (let bz = -4.2; bz <= 4.2; bz += 2.1) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), woodMat);
    post.position.set(bx, 0.72 + Math.cos(bz * 0.28) * 0.45, bz);
    post.castShadow = true; bridge.add(post);
  }
}
bridge.position.set(0, -0.05, riverZAt(0));
scene.add(bridge);

// Raised rich soil beds for the lush ripe crops!
const soilTex = makeSoilTex();
const soilMat = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.92 });
const timberMat = new THREE.MeshStandardMaterial({ color: 0x7d4f2a, roughness: 0.88 });
const cropBeds = [
  { x: 6.8, z: 2.2, w: 6.8, d: 4.0, crop: 'wheat-4' },
  { x: 6.8, z: -2.6, w: 6.8, d: 4.0, crop: 'corn-4' },
  { x: 14.5, z: 2.2, w: 6.6, d: 4.0, crop: 'carrot-4' },
  { x: 14.5, z: -2.6, w: 6.6, d: 4.0, crop: 'tomato-4' },
  { x: 6.8, z: 6.4, w: 6.8, d: 2.6, crop: 'pumpkin-4' },
];
for (const b of cropBeds) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.36, 0.24, b.d + 0.36), timberMat);
  frame.position.set(b.x, 0.1, b.z); frame.receiveShadow = true; frame.castShadow = true; scene.add(frame);
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), soilMat);
  soil.rotation.x = -Math.PI / 2; soil.position.set(b.x, 0.24, b.z); soil.receiveShadow = true; scene.add(soil);
}

// ---------------- GLB LOADER & HELPERS ----------------
const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const nightGlowMats = [];
const lanternGlows = [];

function loadGLB(path) {
  if (cache.has(path)) return Promise.resolve(cache.get(path));
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      `./demo-models/${path}`,
      (gltf) => {
        gltf.scene.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true; o.receiveShadow = true;
            if (o.material?.isMeshStandardMaterial) {
              o.material = o.material.clone();
              o.material.envMapIntensity = 1.05;
              const nm = (o.material.name || '').toLowerCase();
              if (/janela|window|vidro|glass|luz|lamp/.test(nm)) {
                o.material.emissive = new THREE.Color(0xffcf78);
                o.material.emissiveIntensity = 0.25;
                nightGlowMats.push(o.material);
              }
            }
          }
        });
        cache.set(path, gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      reject
    );
  });
}

function groundClone(raw, { width, height, depth } = {}) {
  const clone = raw.clone(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3(); box.getSize(size);
  let s = 1;
  if (width && depth) s = Math.min(width / Math.max(size.x, 0.01), depth / Math.max(size.z, 0.01));
  else if (height) s = height / Math.max(size.y, 0.01);
  else if (width) s = width / Math.max(Math.max(size.x, size.z), 0.01);
  clone.scale.setScalar(s);
  const b2 = new THREE.Box3().setFromObject(clone);
  const c2 = new THREE.Vector3(); b2.getCenter(c2);
  clone.position.set(-c2.x, -b2.min.y, -c2.z);
  const wrap = new THREE.Group(); wrap.add(clone);
  return wrap;
}

const makeGlowTex = () => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,216,120,0.95)'); g.addColorStop(0.4, 'rgba(255,180,80,0.3)'); g.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const glowSpriteMat = new THREE.SpriteMaterial({
  map: makeGlowTex(), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
});

// ---------------- POPULATE HERO FARM VALLEY ----------------
const swayObjects = [];
let truckObj = null;
const roamingAnimals = [];

async function buildValley() {
  const list = [
    'agro/sede_sitio.glb', 'agro/curral_leiteria.glb', 'agro/granja_aves.glb',
    'agro/silos_graos.glb', 'agro/viveiro_mudas.glb', 'agro/piscicultura.glb',
    'nature/tree-1.glb', 'nature/tree-2.glb', 'nature/tree-3.glb',
    'nature/bush-1.glb', 'nature/bush-2.glb', 'nature/grass-1.glb', 'nature/grass-2.glb',
    'nature/rock-1.glb', 'nature/rock-2.glb', 'nature/horse.glb',
    'vehicles/tractor.glb', 'vehicles/truck.glb', 'vehicles/delivery.glb',
    'props/fence.glb', 'props/cart.glb', 'props/lantern.glb', 'props/hedge.glb',
    'crops/wheat-4.glb', 'crops/corn-4.glb', 'crops/carrot-4.glb',
    'crops/pumpkin-4.glb', 'crops/tomato-4.glb', 'crops/apple-crop.glb', 'crops/bush-berries-4.glb',
  ];

  let done = 0;
  await Promise.all(
    list.map((p) =>
      loadGLB(p).catch(() => null).finally(() => {
        done++; lfill.style.width = `${Math.round((done / list.length) * 100)}%`;
      })
    )
  );

  // Also grab existing cow/sheep/pig GLBs for our open sunny pasture
  await Promise.all(['cow', 'sheep', 'pig'].map((a) =>
    new Promise((res) => gltfLoader.load(`./models/animals/${a}.glb`, (g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      cache.set(`animals/${a}.glb`, g.scene); res();
    }, undefined, res))
  ));

  const place = (key, x, z, opts, ry = 0, y = 0) => {
    const raw = cache.get(key); if (!raw) return null;
    const obj = groundClone(raw, opts);
    obj.position.set(x, y, z); obj.rotation.y = ry;
    scene.add(obj); return obj;
  };

  // --- HERO SCULPTED REAL-GLB FARMSTEAD ---
  place('agro/sede_sitio.glb', 0, -13.5, { width: 13.5, depth: 11.5 }, 0);
  place('agro/curral_leiteria.glb', 15.2, -12.8, { width: 12.5, depth: 10.5 }, -0.1);
  place('agro/silos_graos.glb', -12.8, -14.2, { width: 9.8, depth: 8.6 }, 0.05);
  place('agro/granja_aves.glb', -22.5, -10.5, { width: 10.2, depth: 8.5 }, 0.3);
  place('agro/viveiro_mudas.glb', -9.2, -2.5, { width: 9.2, depth: 7.4 }, 0);
  place('agro/piscicultura.glb', -16.8, 12.8, { width: 11.5, depth: 8.5 }, 0.15, -0.05);

  // --- ORCHARD (APPLE TREES + BERRY BUSHES) ---
  for (let i = 0; i < 6; i++) {
    const ax = -19.5 + (i % 3) * 3.8;
    const az = -1.2 + Math.floor(i / 3) * 3.8;
    const t = place('crops/apple-crop.glb', ax, az, { height: 4.1 }, Math.random() * 6);
    if (t) swayObjects.push({ obj: t, ph: Math.random() * 6, amp: 0.025 });
  }
  for (let i = 0; i < 5; i++) {
    place('crops/bush-berries-4.glb', -18.5 + i * 2.2, 6.2, { height: 1.5 }, Math.random() * 6);
  }

  // --- LUSH CROP BEDS (SWAYING!) ---
  for (const b of cropBeds) {
    const cols = Math.floor(b.w / 1.15);
    const rows = Math.floor(b.d / 1.15);
    const h = b.crop === 'corn-4' ? 2.1 : b.crop === 'wheat-4' ? 1.5 : b.crop === 'pumpkin-4' ? 1.05 : 1.35;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = b.x - b.w / 2 + 0.6 + c * (b.w - 1.2) / Math.max(1, cols - 1);
        const cz = b.z - b.d / 2 + 0.6 + r * (b.d - 1.2) / Math.max(1, rows - 1);
        const cm = place(`crops/${b.crop}.glb`, cx, cz, { height: h }, Math.random() * 6.2, 0.24);
        if (cm && (r + c) % 2 === 0) swayObjects.push({ obj: cm, ph: cx + cz, amp: 0.035 });
      }
    }
  }

  // --- TRACTOR, CART & MOVING DELIVERY TRUCK ---
  place('vehicles/tractor.glb', 2.4, 5.8, { width: 3.6 }, -0.65);
  place('props/cart.glb', -3.6, -5.8, { width: 2.6 }, 0.45);
  truckObj = place('vehicles/truck.glb', -14, 9.5, { width: 4.1 }, Math.PI / 2);

  // --- OPEN SUNNY PASTURE ANIMALS (COW, SHEEP, PIG, HORSE) ---
  const animalSpots = [
    ['animals/cow.glb', 22.8, -1.5, 2.0],
    ['animals/cow.glb', 25.0, 2.5, 1.9],
    ['animals/sheep.glb', 21.5, 5.2, 1.25],
    ['animals/sheep.glb', 24.4, 6.2, 1.2],
    ['animals/pig.glb', 22.0, 1.8, 1.05],
    ['nature/horse.glb', 26.2, -3.2, 2.3],
  ];
  for (const [k, ax, az, h] of animalSpots) {
    const a = place(k, ax, az, { height: h }, Math.random() * 6);
    if (a) roamingAnimals.push({ obj: a, cx: ax, cz: az, tx: ax, tz: az, wait: 1 + Math.random() * 3, ph: Math.random() * 6 });
  }

  // --- GLOWING LANTERNS ALONG THE FARM ROAD & BRIDGE ---
  for (const [lx, lz] of [[-12, 7.2], [-4, 7.2], [4, 7.2], [12, 7.2], [20, 7.2], [-2.2, 13.8], [2.2, 13.8]]) {
    place('props/lantern.glb', lx, lz, { height: 2.8 }, 0);
    const sp = new THREE.Sprite(glowSpriteMat);
    sp.position.set(lx, 2.35, lz); sp.scale.set(2.0, 2.0, 1);
    scene.add(sp); lanternGlows.push(sp);
  }

  // --- LUSH SURROUNDING VALLEY FOREST, BUSHES, BOULDERS & SWAYING GRASS ---
  const trees = ['nature/tree-1.glb', 'nature/tree-2.glb', 'nature/tree-3.glb'];
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
    const rad = 29 + (i % 4) * 5.2 + Math.random() * 5;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    if (Math.abs(tz - riverZAt(tx)) < 5.2) continue;
    const key = trees[i % 3];
    const tm = place(key, tx, tz, { height: 5.2 + Math.random() * 3.8 }, Math.random() * 6.2);
    if (tm && i % 3 === 0) swayObjects.push({ obj: tm, ph: i, amp: 0.014 });
  }
  for (let i = 0; i < 28; i++) {
    const bx = (Math.random() - 0.5) * 62;
    const side = Math.random() > 0.5 ? 1 : -1;
    const bz = riverZAt(bx) + side * (5.2 + Math.random() * 2.2);
    place(i % 2 === 0 ? 'nature/rock-1.glb' : 'nature/bush-1.glb', bx, bz, { height: 1.0 + Math.random() * 1.1 }, Math.random() * 6);
  }
  for (let i = 0; i < 90; i++) {
    const gx = (Math.random() - 0.5) * 58;
    const gz = (Math.random() - 0.5) * 44;
    if (Math.abs(gz - riverZAt(gx)) < 4.5) continue;
    if (gx > 3 && gx < 19 && gz > -5 && gz < 8) continue;
    place(i % 2 === 0 ? 'nature/grass-1.glb' : 'nature/grass-2.glb', gx, gz, { height: 0.55 + Math.random() * 0.45 }, Math.random() * 6);
  }

  loaderEl.classList.add('done');
}

// ---------------- DRIFTING CLOUDS + SUNLIT POLLEN MOTES ----------------
const clouds = [];
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.95, transparent: true, opacity: 0.72, depthWrite: false });
for (let i = 0; i < 12; i++) {
  const cg = new THREE.Group();
  for (let p = 0; p < 3; p++) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4 + Math.random() * 2.2, 1), cloudMat);
    m.position.set((p - 1) * 3.0, Math.random() * 0.6, 0); m.scale.set(1.3, 0.45, 0.9); cg.add(m);
  }
  cg.position.set((Math.random() - 0.5) * 140, 38 + Math.random() * 12, -32 + (Math.random() - 0.5) * 65);
  scene.add(cg); clouds.push({ g: cg, sp: 0.8 + Math.random() * 1.1 });
}

const moteCount = 160;
const motePos = new Float32Array(moteCount * 3);
for (let i = 0; i < moteCount; i++) {
  motePos[i * 3] = (Math.random() - 0.5) * 56;
  motePos[i * 3 + 1] = 1 + Math.random() * 10;
  motePos[i * 3 + 2] = (Math.random() - 0.5) * 40;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
const moteMat = new THREE.PointsMaterial({ color: 0xffe8a3, size: 0.28, transparent: true, opacity: 0.65, depthWrite: false });
scene.add(new THREE.Points(moteGeo, moteMat));

// ---------------- CAMERA PRESETS & MOODS ----------------
const CAM_PRESETS = {
  valley: { pos: new THREE.Vector3(28, 17, 34), tgt: new THREE.Vector3(0, 1.4, 2) },
  farm: { pos: new THREE.Vector3(6, 9, 12), tgt: new THREE.Vector3(0, 2.2, -10) },
  crops: { pos: new THREE.Vector3(18, 9.5, 13.5), tgt: new THREE.Vector3(9, 1.2, 1.5) },
  river: { pos: new THREE.Vector3(-12, 10, 32), tgt: new THREE.Vector3(2, 0.8, 14) },
};
let camGoal = null;

function setMood(mood) {
  if (mood === 'golden') {
    skyUniforms.topColor.value.set(0x3a6799); skyUniforms.horizonColor.value.set(0xf6c992);
    skyUniforms.sunColor.value.set(0xffdfa6); skyUniforms.sunGlow.value = 0.9;
    skyUniforms.sunDir.value.set(0.65, 0.28, -0.55).normalize();
    sunLight.position.set(42, 24, -26); sunLight.color.set(0xffd9a3); sunLight.intensity = 2.5;
    hemiLight.color.set(0xffe7c6); hemiLight.intensity = 0.95;
    scene.fog.color.set(0xf2cfa6); cloudMat.color.set(0xfff0da);
    bloomPass.strength = 0.28; glowSpriteMat.opacity = 0.42;
    nightGlowMats.forEach((m) => (m.emissiveIntensity = 0.35));
    renderer.toneMappingExposure = 1.1;
  } else if (mood === 'morning') {
    skyUniforms.topColor.value.set(0x2e7ec9); skyUniforms.horizonColor.value.set(0xd9effa);
    skyUniforms.sunColor.value.set(0xfff6dd); skyUniforms.sunGlow.value = 0.45;
    skyUniforms.sunDir.value.set(0.4, 0.72, 0.35).normalize();
    sunLight.position.set(34, 52, 28); sunLight.color.set(0xfff8e8); sunLight.intensity = 2.25;
    hemiLight.color.set(0xdff2ff); hemiLight.intensity = 1.05;
    scene.fog.color.set(0xd9effa); cloudMat.color.set(0xffffff);
    bloomPass.strength = 0.14; glowSpriteMat.opacity = 0.0;
    nightGlowMats.forEach((m) => (m.emissiveIntensity = 0.0));
    renderer.toneMappingExposure = 1.04;
  } else {
    skyUniforms.topColor.value.set(0x0c1a30); skyUniforms.horizonColor.value.set(0x304569);
    skyUniforms.sunColor.value.set(0xffa768); skyUniforms.sunGlow.value = 0.5;
    skyUniforms.sunDir.value.set(-0.6, 0.08, -0.7).normalize();
    sunLight.position.set(-40, 14, -36); sunLight.color.set(0x88b4e8); sunLight.intensity = 0.85;
    hemiLight.color.set(0x38527a); hemiLight.intensity = 0.55;
    scene.fog.color.set(0x1e2e47); cloudMat.color.set(0x4f6482);
    bloomPass.strength = 0.62; glowSpriteMat.opacity = 0.92;
    nightGlowMats.forEach((m) => (m.emissiveIntensity = 1.8));
    renderer.toneMappingExposure = 1.16;
  }
}

document.querySelectorAll('[data-cam]').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('[data-cam]').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    camGoal = CAM_PRESETS[b.dataset.cam];
  })
);
document.querySelectorAll('[data-mood]').forEach((b) =>
  b.addEventListener('click', () => {
    document.querySelectorAll('[data-mood]').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    setMood(b.dataset.mood);
  })
);
controls.addEventListener('start', () => { camGoal = null; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- MAIN LOOP ----------------
let last = performance.now(), elapsed = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; elapsed += dt;

  waterBump.offset.x += dt * 0.032;
  waterBump.offset.y += dt * 0.008;

  for (const c of clouds) {
    c.g.position.x += dt * c.sp;
    if (c.g.position.x > 75) c.g.position.x = -75;
  }

  for (const s of swayObjects) {
    s.obj.rotation.z = Math.sin(elapsed * 1.8 + s.ph) * s.amp;
  }

  // Gentle delivery truck cruising along the farm road
  if (truckObj) {
    truckObj.position.x += dt * 4.2;
    if (truckObj.position.x > 29) truckObj.position.x = -29;
  }

  // Relaxing roaming pasture animals
  for (const a of roamingAnimals) {
    const dx = a.tx - a.obj.position.x, dz = a.tz - a.obj.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) {
      a.wait -= dt;
      if (a.wait <= 0) {
        a.tx = a.cx + (Math.random() - 0.5) * 3.8;
        a.tz = a.cz + (Math.random() - 0.5) * 3.8;
        a.wait = 2 + Math.random() * 3.5;
      }
    } else {
      a.obj.position.x += (dx / d) * dt * 0.7;
      a.obj.position.z += (dz / d) * dt * 0.7;
      a.obj.rotation.y = Math.atan2(dx, dz);
      a.ph += dt * 6;
      a.obj.position.y = Math.abs(Math.sin(a.ph)) * 0.05;
    }
  }

  // Drifting golden pollen motes
  const mp = moteGeo.attributes.position.array;
  for (let i = 0; i < moteCount; i++) {
    mp[i * 3] += Math.sin(elapsed * 0.6 + i) * dt * 0.35;
    mp[i * 3 + 1] += Math.cos(elapsed * 0.8 + i) * dt * 0.14;
  }
  moteGeo.attributes.position.needsUpdate = true;

  if (camGoal) {
    camera.position.lerp(camGoal.pos, Math.min(1, dt * 3.5));
    controls.target.lerp(camGoal.tgt, Math.min(1, dt * 3.5));
    if (camera.position.distanceTo(camGoal.pos) < 0.15) camGoal = null;
  }

  controls.update();
  composer.render();
}

buildValley();
requestAnimationFrame(loop);
