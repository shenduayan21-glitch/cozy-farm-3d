import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  SAVE_KEY,
  MAX_PLAYER_LEVEL,
  TRUCK_RETURN_SEC,
  TRUCK_SLOT_REFRESH_SEC,
  BIKE_INTERVAL_SEC,
  VIP_UNLOCK_LEVEL,
  VIP_INTERVAL_SEC,
  CROPS,
  TREES,
  ANIMALS,
  MACHINES,
  GOODS,
  MATERIALS,
  ZONES,
  GRID_COLS,
  GRID_ROWS,
  PLOT_SIZE,
  barnCapacityForLevel,
  barnUpgradeCost,
  xpForLevel,
  getAnimalCap,
  getUnlocksAtLevel,
  rollRandomMaterial,
  generateTruckOrder,
  generateOnlineOrder,
  generateVipOrder,
  plotToWorld,
  getZoneForPlot,
  formatTimer,
} from './constants.js';
import { makeSoilTexture } from './textures.js';
import {
  buildCozyWorld,
  buildMachineMesh,
  buildFruitTreeMesh,
  spawnCropModel,
  spawnAnimalModel,
} from './world.js';
import { audio } from './audio.js';

export class CozyFarmEngine {
  constructor(canvas, overlaysEl, callbacks = {}) {
    this.canvas = canvas;
    this.overlaysEl = overlaysEl;
    this.cb = callbacks;

    this.selectedSeed = 'wheat';
    this.elapsed = 0;
    this.lastFrame = performance.now();
    this.saveTimer = 0;
    this.uiTickTimer = 0;
    this.pointerDown = false;
    this.pointerMoved = false;
    this.downPos = { x: 0, y: 0 };
    this.swipeMode = null; // 'harvest' | 'sow' | 'water' | null
    this.swipedPlots = new Set();
    this.swipeCombo = 0;
    this.flyers = [];
    this.bounces = [];
    this._lastDotTime = 0;

    // Live vehicle animations
    this.truckAnim = { phase: 'parked', x: 6.8, timer: 0, pendingOrder: null };
    this.bikeAnim = { phase: 'waiting', x: -56, timer: 6 }; // First rider arrives quickly, then every 2 min!
    this.vipAnim = { phase: 'locked', x: -56, timer: 0 };

    // State v3 (matches every user GDD rule!)
    this.state = {
      coins: 220,
      xp: 0,
      level: 1,
      barnLevel: 1, // Independent Barn Level: Lv 1 = 30, +20 each, max 200!
      unlockedZones: [0],
      inventory: { wheat: 4, corn: 0, carrot: 0, tomato: 0, potato: 0, chili: 0, pumpkin: 0, sugarcane: 0, saffron: 0, apple: 0, banana: 0, grapes: 0, berries: 0, egg: 0, milk: 0, wool: 0, truffle: 0, chicken_feed: 0, cow_feed: 0, sheep_feed: 0, pig_feed: 0, bread: 0, muffin: 0, pie: 0, butter: 0, cheese: 0, cloth: 0, sweater: 0, apple_juice: 0, grape_wine: 0, berry_wine: 0, nail: 0, log: 0, blueprint: 0 },
      plots: [],
      trees: {}, // { apple: { owned:true, progress:0 } }
      animals: { chicken: 0, cow: 0, sheep: 0, pig: 0 },
      animalState: {
        chicken: { fed: false, progress: 0, ready: 0 },
        cow: { fed: false, progress: 0, ready: 0 },
        sheep: { fed: false, progress: 0, ready: 0 },
        pig: { fed: false, progress: 0, ready: 0 },
      },
      machines: {}, // { bakery: { owned:true, busy:null, progress:0, ready:{} } }
      // 3 Truck Order slots (each can be { order } or { refreshIn: seconds })
      truckSlots: [],
      onlineOrder: null,
      vipOrder: null,
      vipCooldown: VIP_INTERVAL_SEC,
      bikeCooldown: BIKE_INTERVAL_SEC,
      giftReady: true,
    };

    this.plotMeshes = new Map();
    this.cropMeshes = new Map();
    this.plotBadges = new Map();
    this.lockedOverlays = new Map();
    this.machineMeshes = new Map();
    this.machineBadges = new Map();
    this.treeMeshes = new Map();
    this.treeBadges = new Map();
    this.animalAgents = [];
    this.animalBubbles = new Map();
    this.particles = [];
    this.floats = [];
    this.pickables = [];

    this._initRenderer();
    this._initSkyAndLights();
    this._initControls();

    this.drySoilTex = makeSoilTexture(false);
    this.wetSoilTex = makeSoilTexture(true);
    this.world = buildCozyWorld(this.scene, ANIMALS);

    this._loadState();
    this._initPlots();
    this._initLockedSigns();
    this._initVehicleBadges();
    this._syncAnimals();
    this._syncMachines();
    this._syncTrees();
    this._initInteraction();

    this.cb.onUpdate?.(this.state, this.getExtras());
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  // ---------- SINGLE BARN STORAGE HELPERS ----------
  getBarnUsed() {
    let total = 0;
    for (const v of Object.values(this.state.inventory)) total += Math.max(0, v || 0);
    return total;
  }

  getBarnCap() {
    return barnCapacityForLevel(this.state.barnLevel);
  }

  canFitInBarn(qty = 1) {
    return this.getBarnUsed() + qty <= this.getBarnCap();
  }

  addToBarn(itemId, qty = 1, allowOverflow = false) {
    if (!allowOverflow && !this.canFitInBarn(qty)) {
      audio.playError();
      this.cb.onToast?.(`Barn Full (${this.getBarnUsed()}/${this.getBarnCap()})! Upgrade Barn or sell items.`, 'error');
      return false;
    }
    this.state.inventory[itemId] = (this.state.inventory[itemId] || 0) + qty;
    return true;
  }

  getExtras() {
    return {
      barnUsed: this.getBarnUsed(),
      barnCap: this.getBarnCap(),
      barnUpgradeCost: barnUpgradeCost(this.state.barnLevel),
      truckBusy: this.truckAnim.phase !== 'parked',
      truckReturnIn: Math.ceil(this.truckAnim.timer),
      bikeHere: this.bikeAnim.phase === 'parked',
      bikeNextIn: Math.ceil(this.bikeAnim.timer),
      vipUnlocked: this.state.level >= VIP_UNLOCK_LEVEL,
      vipHere: this.vipAnim.phase === 'parked',
      vipNextIn: Math.ceil(this.vipAnim.timer),
    };
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    // Smooth on mid-range Android phones: cap DPR at 1.5 and skip heavy bloom post-processing
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xdff5ff, 0.0055);
    // Low-FOV fixed isometric camera angle (classic Hay Day look, zero rotation!)
    this.camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.5, 320);
    this.camera.position.set(46, 46, 56);
  }

  _initSkyAndLights() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(190, 20, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: { top: { value: new THREE.Color(0x38a3f1) }, hor: { value: new THREE.Color(0xe6f8ff) } },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top,hor; varying vec3 vD; void main(){ float h=clamp(vD.y,0.,1.); gl_FragColor=vec4(mix(hor,top,pow(h,0.5)),1.); }`,
      })
    );
    this.scene.add(sky);
    // Bright cheerful cartoon hemisphere light
    this.scene.add(new THREE.HemisphereLight(0xf2fbff, 0x8ad15a, 1.15));

    const sun = new THREE.DirectionalLight(0xfff5d6, 1.9);
    sun.position.set(28, 46, 24);
    sun.castShadow = true;
    // Balanced 1024x1024 shadow map for smooth mid-range Android FPS
    sun.shadow.mapSize.set(1024, 1024);
    const d = 34;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
    sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 8; sun.shadow.camera.far = 120;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(1.08, 1.28, 4),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.rotation.z = Math.PI / 4;
    this.hoverRing.position.y = 0.24;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    // Fixed isometric camera: pan & zoom ONLY — NO rotation!
    this.controls.enableRotate = false;
    this.controls.enablePan = true;
    this.controls.enableZoom = true;
    this.controls.screenSpacePanning = false;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.controls.touches = {
      ONE: THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.target.set(0, 0.5, 1.5);
    this.controls.minDistance = 26;
    this.controls.maxDistance = 95;
    this.controls.update();
  }

  _initVehicleBadges() {
    const mk = (cls, html, onClick) => {
      const el = document.createElement('button');
      el.className = `world-badge ${cls}`;
      el.innerHTML = html;
      el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
      this.overlaysEl.appendChild(el);
      return el;
    };
    this.barnBadge = mk('barn-badge', '🏚️ Barn', () => this.cb.onOpenTab?.('barn'));
    this.shopBadge = mk('shop-badge', '🛒 Shop', () => this.cb.onOpenTab?.('shop'));
    this.truckBadge = mk('truck-badge', '🚚 Orders', () => this.cb.onOpenTab?.('orders'));
    this.bikeBadge = mk('bike-badge hidden', '🛵 Online', () => this.cb.onOpenTab?.('online'));
    this.vipBadge = mk('vip-badge hidden', '👑 VIP', () => this.cb.onOpenTab?.('vip'));
  }

  _initPlots() {
    this.plotsGroup = new THREE.Group();
    this.scene.add(this.plotsGroup);
    this.pickables = [];

    for (let gz = 0; gz < GRID_ROWS; gz++) {
      for (let gx = 0; gx < GRID_COLS; gx++) {
        const key = `${gx},${gz}`;
        const pos = plotToWorld(gx, gz);
        const zone = getZoneForPlot(gx, gz);
        const unlocked = this.state.unlockedZones.includes(zone.id);

        let pData = this.state.plots.find((p) => p.gx === gx && p.gz === gz);
        if (!pData) {
          pData = { gx, gz, crop: null, progress: 0, watered: false, stage: 0 };
          this.state.plots.push(pData);
        }

        const bed = new THREE.Group();
        bed.position.set(pos.x, 0, pos.z);
        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(PLOT_SIZE, 0.16, PLOT_SIZE),
          new THREE.MeshStandardMaterial({ color: unlocked ? 0x8f6239 : 0x5c8b49, roughness: 0.9 })
        );
        frame.position.y = 0.08; frame.receiveShadow = true; frame.castShadow = true;
        bed.add(frame);

        const soilMat = new THREE.MeshStandardMaterial({
          map: unlocked ? (pData.watered ? this.wetSoilTex : this.drySoilTex) : null,
          roughness: pData.watered ? 0.55 : 0.95,
          color: unlocked ? 0xffffff : 0x5c9648,
        });
        const soil = new THREE.Mesh(new THREE.PlaneGeometry(PLOT_SIZE - 0.18, PLOT_SIZE - 0.18), soilMat);
        soil.rotation.x = -Math.PI / 2; soil.position.y = 0.175; soil.receiveShadow = true;
        soil.userData = { interact: { kind: 'plot', gx, gz, zoneId: zone.id } };
        bed.add(soil);
        this.pickables.push(soil);

        this.plotsGroup.add(bed);
        this.plotMeshes.set(key, { bed, frame, soil, soilMat, zoneId: zone.id });
        if (pData.crop && unlocked) this._renderCropStage(pData);
      }
    }
  }

  _initLockedSigns() {
    for (const z of ZONES) {
      if (this.state.unlockedZones.includes(z.id)) continue;
      const p1 = plotToWorld(z.gx0, z.gz0);
      const p2 = plotToWorld(z.gx0 + z.cols - 1, z.gz0 + z.rows - 1);
      const el = document.createElement('button');
      el.className = 'world-badge lock-badge';
      el.addEventListener('click', (e) => { e.stopPropagation(); this.unlockZone(z.id); });
      this.overlaysEl.appendChild(el);
      this.lockedOverlays.set(z.id, { el, zone: z, pos: new THREE.Vector3((p1.x + p2.x) / 2, 1.4, (p1.z + p2.z) / 2) });
    }
    this._refreshLockSigns();
  }

  _refreshLockSigns() {
    for (const [, sign] of this.lockedOverlays.entries()) {
      const z = sign.zone;
      const ok = this.state.level >= z.unlockLevel;
      sign.el.innerHTML = ok ? `🔓 $${z.cost}` : `🔒 Lv ${z.unlockLevel}`;
      sign.el.title = ok ? `Unlock ${z.name} for $${z.cost}` : `${z.name} unlocks at Level ${z.unlockLevel} ($${z.cost})`;
      sign.el.classList.toggle('lvl-locked', !ok);
    }
  }

  _renderCropStage(pData) {
    const key = `${pData.gx},${pData.gz}`;
    const existing = this.cropMeshes.get(key);
    if (existing) { this.plotsGroup.remove(existing); this.cropMeshes.delete(key); }
    if (!pData.crop) return;
    const stage = Math.max(1, Math.min(4, pData.stage || 1));
    spawnCropModel(pData.crop, stage).then((mesh) => {
      if (!pData.crop || Math.max(1, Math.min(4, pData.stage || 1)) !== stage) return;
      const prev = this.cropMeshes.get(key);
      if (prev) this.plotsGroup.remove(prev);
      const pos = plotToWorld(pData.gx, pData.gz);
      mesh.position.set(pos.x, 0.17, pos.z);
      mesh.scale.set(1, 0.05, 1);
      mesh.userData.popT = 0;
      this.plotsGroup.add(mesh);
      this.cropMeshes.set(key, mesh);
    });
  }

  _updatePlotSoilVisual(pData) {
    const entry = this.plotMeshes.get(`${pData.gx},${pData.gz}`);
    if (!entry) return;
    entry.soilMat.map = pData.watered ? this.wetSoilTex : this.drySoilTex;
    entry.soilMat.roughness = pData.watered ? 0.52 : 0.95;
    entry.soilMat.needsUpdate = true;
  }

  _syncAnimals() {
    for (const a of this.animalAgents) if (a.mesh) this.scene.remove(a.mesh);
    this.animalAgents = [];

    for (const [type, def] of Object.entries(ANIMALS)) {
      const count = this.state.animals[type] || 0;
      const p = def.pasture;
      if (count > 0 && !this.animalBubbles.has(type)) {
        const el = document.createElement('button');
        el.className = 'world-badge produce-badge';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handleAnimalClick(type);
        });
        this.overlaysEl.appendChild(el);
        this.animalBubbles.set(type, { el, pos: new THREE.Vector3(p.x, 2.5, p.z) });
      }
      for (let i = 0; i < count; i++) {
        const ax = p.x + (Math.random() - 0.5) * (p.w - 2.0);
        const az = p.z + (Math.random() - 0.5) * (p.d - 2.0);
        const agent = { type, mesh: null, tx: ax, tz: az, wait: 1 + Math.random() * 2, hop: Math.random() * Math.PI * 2, speed: type === 'chicken' ? 1.15 : 0.65 };
        this.animalAgents.push(agent);
        spawnAnimalModel(type).then((mesh) => {
          if (!this.animalAgents.includes(agent)) return;
          mesh.position.set(ax, 0.02, az); mesh.rotation.y = Math.random() * Math.PI * 2;
          this.scene.add(mesh); agent.mesh = mesh;
        });
      }
    }
  }

  _syncMachines() {
    for (const [id, def] of Object.entries(MACHINES)) {
      const ms = this.state.machines[id];
      if (ms?.owned && !this.machineMeshes.has(id)) {
        const mesh = buildMachineMesh(id);
        mesh.position.set(def.pos.x, 0, def.pos.z);
        this.scene.add(mesh);
        this.machineMeshes.set(id, mesh);

        const el = document.createElement('button');
        el.className = 'world-badge machine-badge';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const hasReady = Object.values(ms.ready || {}).some((q) => q > 0);
          if (hasReady) this.collectAllFromMachine(id);
          else this.cb.onOpenMachine?.(id);
        });
        this.overlaysEl.appendChild(el);
        this.machineBadges.set(id, { el, pos: new THREE.Vector3(def.pos.x, 3.25, def.pos.z) });
      }
    }
  }

  _syncTrees() {
    for (const [id, def] of Object.entries(TREES)) {
      if (this.state.trees[id]?.owned && !this.treeMeshes.has(id)) {
        const mesh = buildFruitTreeMesh(def);
        mesh.position.set(def.pos.x, 0, def.pos.z);
        this.scene.add(mesh);
        this.treeMeshes.set(id, mesh);

        const el = document.createElement('button');
        el.className = 'world-badge produce-badge hidden';
        el.addEventListener('click', (e) => { e.stopPropagation(); this.harvestTree(id); });
        this.overlaysEl.appendChild(el);
        this.treeBadges.set(id, { el, pos: new THREE.Vector3(def.pos.x, 4.1, def.pos.z) });
      }
    }
  }

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    const updatePtr = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    const getInteractHit = (plotsOnly = false) => {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const targets = plotsOnly ? this.pickables : this.scene.children;
      const hits = this.raycaster.intersectObjects(targets, !plotsOnly);
      for (const h of hits) {
        if (h.object.userData?.interact) return h.object.userData.interact;
      }
      return null;
    };

    const spawnSwipeDot = (x, y) => {
      const now = performance.now();
      if (now - this._lastDotTime < 45) return;
      this._lastDotTime = now;
      const dot = document.createElement('div');
      dot.className = 'swipe-dot';
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 360);
    };

    const endGesture = (e) => {
      if (!this.pointerDown) return;
      if (this.swipeMode) {
        this.swipeMode = null;
        this.swipedPlots.clear();
        this.swipeCombo = 0;
        this.controls.enabled = true;
      } else if (!this.pointerMoved && e) {
        updatePtr(e);
        const hit = getInteractHit(false);
        if (hit) this._handle3DClick(hit);
      }
      this.pointerDown = false;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      updatePtr(e);
      if (this.pointerDown && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) > 8) this.pointerMoved = true;

      if (this.pointerDown && this.swipeMode) {
        spawnSwipeDot(e.clientX, e.clientY);
        const hit = getInteractHit(true);
        if (hit && hit.kind === 'plot' && this.state.unlockedZones.includes(hit.zoneId)) {
          this._applySwipePlot(hit.gx, hit.gz);
        }
        return;
      }

      const hit = getInteractHit(false);
      if (hit && hit.kind === 'plot' && this.state.unlockedZones.includes(hit.zoneId)) {
        const pos = plotToWorld(hit.gx, hit.gz);
        this.hoverRing.position.set(pos.x, 0.24, pos.z);
        this.hoverRing.visible = true;
      } else this.hoverRing.visible = false;
      this.canvas.style.cursor = hit ? 'pointer' : 'grab';
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      updatePtr(e);
      this.pointerDown = true; this.pointerMoved = false;
      this.downPos = { x: e.clientX, y: e.clientY };

      // Smart swipe detection: starting on an unlocked soil plot enters swipe sow/water/harvest!
      const plotHit = getInteractHit(true);
      if (plotHit && plotHit.kind === 'plot' && this.state.unlockedZones.includes(plotHit.zoneId)) {
        const pData = this.state.plots.find((p) => p.gx === plotHit.gx && p.gz === plotHit.gz);
        if (pData) {
          if (pData.crop && pData.progress >= 1) this.swipeMode = 'harvest';
          else if (!pData.crop) this.swipeMode = 'sow';
          else if (!pData.watered) this.swipeMode = 'water';
          else this.swipeMode = null;

          if (this.swipeMode) {
            this.controls.enabled = false;
            this.swipedPlots.clear();
            this.swipeCombo = 0;
            spawnSwipeDot(e.clientX, e.clientY);
            this._applySwipePlot(plotHit.gx, plotHit.gz);
          }
        }
      }
    });

    window.addEventListener('pointerup', endGesture);
    window.addEventListener('pointercancel', () => endGesture(null));

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _applySwipePlot(gx, gz) {
    const key = `${gx},${gz}`;
    if (this.swipedPlots.has(key)) return;
    this.swipedPlots.add(key);
    const pData = this.state.plots.find((p) => p.gx === gx && p.gz === gz);
    if (!pData) return;
    const pos = plotToWorld(gx, gz);
    const entry = this.plotMeshes.get(key);

    if (this.swipeMode === 'harvest' && pData.crop && pData.progress >= 1) {
      this._harvestPlot(pData, pos, this.swipeCombo);
      this.swipeCombo++;
    } else if (this.swipeMode === 'sow' && !pData.crop) {
      const def = CROPS[this.selectedSeed];
      if (!def) return;
      if (this.state.level < def.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${def.name} unlocks at Lv ${def.unlockLevel}`, 'error'); this.swipeMode = null; return; }
      if (this.state.coins < def.seedCost) { audio.playError(); this.cb.onToast?.(`Need $${def.seedCost}`, 'error'); this.swipeMode = null; return; }
      this.state.coins -= def.seedCost;
      pData.crop = def.id; pData.progress = 0; pData.stage = 1; pData.watered = false;
      this._updatePlotSoilVisual(pData); this._renderCropStage(pData);
      if (entry) this._bounce(entry.bed, 0.16, 0.28);
      audio.playPlant(this.swipeCombo);
      this._haptic(10);
      this._spawnParticles(pos.x, 0.35, pos.z, 0xc2925b, 5);
      this._spawnFloat(pos.x, 1.4, pos.z, `-$${def.seedCost}`, '#fef08a');
      this.swipeCombo++;
      this.cb.onUpdate?.(this.state, this.getExtras());
    } else if (this.swipeMode === 'water' && pData.crop && !pData.watered) {
      pData.watered = true; this._updatePlotSoilVisual(pData);
      if (entry) this._bounce(entry.bed, 0.12, 0.24);
      audio.playWater(this.swipeCombo);
      this._haptic(8);
      this._spawnParticles(pos.x, 0.5, pos.z, 0x38bdf8, 7);
      this._spawnFloat(pos.x, 1.5, pos.z, '💧 Watered!', '#7dd3fc');
      this.swipeCombo++;
    }
  }

  _handle3DClick(hit) {
    audio.playPop();
    this._haptic(8);
    if (hit.kind === 'plot') this._interactPlot(hit.gx, hit.gz);
    else if (hit.kind === 'barn') { this._bounce(this.world.barn, 0.08, 0.3); this.cb.onOpenTab?.('barn'); }
    else if (hit.kind === 'shop') { this._bounce(this.world.shop, 0.1, 0.3); this.cb.onOpenTab?.('shop'); }
    else if (hit.kind === 'truck') { this._bounce(this.world.truck, 0.12, 0.32); this.cb.onOpenTab?.('orders'); }
    else if (hit.kind === 'bike' && this.bikeAnim.phase === 'parked') { this._bounce(this.world.bike, 0.12, 0.32); this.cb.onOpenTab?.('online'); }
    else if (hit.kind === 'vip' && this.vipAnim.phase === 'parked') { this._bounce(this.world.vipCar, 0.12, 0.32); this.cb.onOpenTab?.('vip'); }
    else if (hit.kind === 'machine') { const m = this.machineMeshes.get(hit.id); if (m) this._bounce(m, 0.1, 0.3); this.cb.onOpenMachine?.(hit.id); }
    else if (hit.kind === 'tree') { const t = this.treeMeshes.get(hit.id); if (t) this._bounce(t, 0.11, 0.32); this.harvestTree(hit.id); }
  }

  // ---------- PLOTS (CROPS) ----------
  _interactPlot(gx, gz) {
    const zone = getZoneForPlot(gx, gz);
    if (!this.state.unlockedZones.includes(zone.id)) { this.unlockZone(zone.id); return; }
    const pData = this.state.plots.find((p) => p.gx === gx && p.gz === gz);
    if (!pData) return;
    const pos = plotToWorld(gx, gz);
    const entry = this.plotMeshes.get(`${gx},${gz}`);

    if (pData.crop && pData.progress >= 1) { this._harvestPlot(pData, pos, 0); return; }
    if (pData.crop && !pData.watered) {
      pData.watered = true; this._updatePlotSoilVisual(pData);
      if (entry) this._bounce(entry.bed, 0.12, 0.24);
      audio.playWater(0);
      this._haptic(8);
      this._spawnParticles(pos.x, 0.5, pos.z, 0x38bdf8, 8);
      this._spawnFloat(pos.x, 1.5, pos.z, '💧 Watered!', '#7dd3fc');
      return;
    }
    if (!pData.crop) {
      const def = CROPS[this.selectedSeed];
      if (!def) return;
      if (this.state.level < def.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${def.name} unlocks at Lv ${def.unlockLevel}`, 'error'); return; }
      if (this.state.coins < def.seedCost) { audio.playError(); this.cb.onToast?.(`Need $${def.seedCost}`, 'error'); return; }
      this.state.coins -= def.seedCost;
      pData.crop = def.id; pData.progress = 0; pData.stage = 1; pData.watered = false;
      this._updatePlotSoilVisual(pData); this._renderCropStage(pData);
      if (entry) this._bounce(entry.bed, 0.16, 0.28);
      audio.playPlant(0);
      this._haptic(10);
      this._spawnParticles(pos.x, 0.35, pos.z, 0xc2925b, 6);
      this._spawnFloat(pos.x, 1.4, pos.z, `-$${def.seedCost}`, '#fef08a');
      this.cb.onUpdate?.(this.state, this.getExtras());
    } else {
      if (entry) this._bounce(entry.bed, 0.08, 0.2);
      const rem = (1 - pData.progress) * CROPS[pData.crop].growTime;
      this._spawnFloat(pos.x, 1.5, pos.z, `${formatTimer(rem)}`, '#f8fafc');
    }
  }

  _harvestPlot(pData, pos, combo = 0) {
    const def = CROPS[pData.crop];
    if (!def) return;
    if (!this.addToBarn(def.id, 1)) return;
    this._addXP(def.xp);

    const key = `${pData.gx},${pData.gz}`;
    const prev = this.cropMeshes.get(key);
    if (prev) { this.plotsGroup.remove(prev); this.cropMeshes.delete(key); }
    const rb = this.plotBadges.get(key);
    if (rb) { rb.remove(); this.plotBadges.delete(key); }
    const entry = this.plotMeshes.get(key);
    if (entry) this._bounce(entry.bed, 0.2, 0.32);
    pData.crop = null; pData.progress = 0; pData.stage = 0; pData.watered = false;
    this._updatePlotSoilVisual(pData);
    audio.playHarvest(combo);
    this._haptic(14);
    this._spawnParticles(pos.x, 0.9, pos.z, 0xfacc15, 10);
    this._spawnFloat(pos.x, 1.8, pos.z, `+1 ${def.emoji} +${def.xp}XP`, '#fde047');
    this._flyFromWorld(new THREE.Vector3(pos.x, 1.2, pos.z), '#btn-barn-top', def.emoji, 0);
    this._bumpHUD('hud-lvl');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  waterAll() {
    let n = 0;
    for (const p of this.state.plots) {
      if (p.crop && !p.watered && p.progress < 1) { p.watered = true; this._updatePlotSoilVisual(p); n++; }
    }
    if (n > 0) { audio.playWater(); this.cb.onToast?.(`Watered ${n} plot${n > 1 ? 's' : ''}! 💧`, 'success'); }
    else this.cb.onToast?.('All planted crops are already watered.', 'info');
  }

  harvestAll() {
    let n = 0;
    for (const p of this.state.plots) {
      if (p.crop && p.progress >= 1) {
        if (!this.canFitInBarn(1)) { this.cb.onToast?.(`Barn Full (${this.getBarnUsed()}/${this.getBarnCap()})!`, 'error'); break; }
        this._harvestPlot(p, plotToWorld(p.gx, p.gz)); n++;
      }
    }
    if (n === 0) this.cb.onToast?.('No crops ready yet.', 'info');
  }

  // ---------- FRUIT TREES ----------
  buyTree(id) {
    const def = TREES[id];
    if (!def) return;
    if (this.state.level < def.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${def.name} unlocks at Lv ${def.unlockLevel}`, 'error'); return; }
    if (this.state.trees[id]?.owned) return;
    if (this.state.coins < def.cost) { audio.playError(); this.cb.onToast?.(`Need $${def.cost}`, 'error'); return; }
    this.state.coins -= def.cost;
    this.state.trees[id] = { owned: true, progress: 0.9 }; // Almost ripe on purchase for fast delight!
    audio.playLevelUp();
    this._syncTrees();
    this.cb.onToast?.(`Planted ${def.emoji} ${def.name}!`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  harvestTree(id) {
    const def = TREES[id];
    const ts = this.state.trees[id];
    if (!def || !ts?.owned) return;
    if (ts.progress < 1) {
      this._spawnFloat(def.pos.x, 3.8, def.pos.z, formatTimer((1 - ts.progress) * def.growTime), '#f8fafc');
      return;
    }
    if (!this.addToBarn(def.produce, 1)) return;
    ts.progress = 0;
    this._addXP(def.xp);
    audio.playHarvest(0);
    this._haptic(12);
    this._spawnParticles(def.pos.x, 2.5, def.pos.z, 0xfde047, 8);
    this._spawnFloat(def.pos.x, 3.8, def.pos.z, `+1 ${def.emoji} +${def.xp}XP`, '#fde047');
    this._flyFromWorld(new THREE.Vector3(def.pos.x, 2.8, def.pos.z), '#btn-barn-top', def.emoji, 0);
    const tm = this.treeMeshes.get(id); if (tm) this._bounce(tm, 0.14, 0.34);
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  // ---------- FEED-FIRST ANIMALS ----------
  handleAnimalClick(type) {
    const as = this.state.animalState[type];
    if (as.ready > 0) this.collectAnimal(type);
    else if (!as.fed) this.feedAnimal(type);
    else this._spawnFloat(ANIMALS[type].pasture.x, 2.5, ANIMALS[type].pasture.z, formatTimer((1 - as.progress) * ANIMALS[type].produceTime), '#f8fafc');
  }

  feedAnimal(type) {
    const def = ANIMALS[type];
    const count = this.state.animals[type] || 0;
    const as = this.state.animalState[type];
    if (!def || count <= 0 || as.fed || as.ready > 0) return;
    const feedHave = this.state.inventory[def.feed] || 0;
    if (feedHave < count) {
      audio.playError();
      this.cb.onToast?.(`Need ${count}× ${GOODS[def.feed].name} from Feed Mill!`, 'error');
      this.cb.onOpenMachine?.('feed_mill');
      return;
    }
    this.state.inventory[def.feed] -= count;
    as.fed = true; as.progress = 0;
    audio.playAnimal();
    this._spawnFloat(def.pasture.x, 2.5, def.pasture.z, `Fed! (${formatTimer(def.produceTime)})`, '#86efac');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  collectAnimal(type) {
    const def = ANIMALS[type];
    const as = this.state.animalState[type];
    if (!def || as.ready <= 0) return;
    if (!this.addToBarn(def.produce, as.ready)) return;
    const got = as.ready;
    as.ready = 0;
    this._addXP(def.xp * got);
    audio.playAnimal();
    this._haptic(14);
    this._spawnParticles(def.pasture.x, 1.4, def.pasture.z, 0xfef08a, 10);
    this._spawnFloat(def.pasture.x, 2.6, def.pasture.z, `+${got} ${def.produceEmoji}`, '#fef08a');
    for (let i = 0; i < Math.min(got, 4); i++) {
      this._flyFromWorld(new THREE.Vector3(def.pasture.x, 1.6, def.pasture.z), '#btn-barn-top', def.produceEmoji, i * 0.08);
    }
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  buyAnimal(type) {
    const def = ANIMALS[type];
    if (!def) return;
    if (this.state.level < def.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${def.name} unlocks at Lv ${def.unlockLevel}`, 'error'); return; }
    const cap = getAnimalCap(type, this.state.level);
    const cur = this.state.animals[type] || 0;
    if (cur >= cap) { this.cb.onToast?.(`Max ${cap} ${def.name}s at Lv ${this.state.level}!`, 'error'); return; }
    if (this.state.coins < def.cost) { audio.playError(); this.cb.onToast?.(`Need $${def.cost}`, 'error'); return; }
    this.state.coins -= def.cost;
    this.state.animals[type] = cur + 1;
    audio.playAnimal();
    this._syncAnimals();
    this.cb.onToast?.(`Bought ${def.emoji} ${def.name}! Feed it via Feed Mill.`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  // ---------- CLICKABLE 3D MACHINES ----------
  buyMachine(id) {
    const def = MACHINES[id];
    if (!def) return;
    if (this.state.level < def.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${def.name} unlocks at Lv ${def.unlockLevel}`, 'error'); return; }
    if (this.state.machines[id]?.owned) return;
    if (this.state.coins < def.buyCost) { audio.playError(); this.cb.onToast?.(`Need $${def.buyCost}`, 'error'); return; }
    this.state.coins -= def.buyCost;
    this.state.machines[id] = { owned: true, busy: null, progress: 0, ready: {} };
    audio.playLevelUp();
    this._syncMachines();
    this._spawnParticles(def.pos.x, 1.6, def.pos.z, 0xfde047, 14);
    this.cb.onToast?.(`Built ${def.emoji} ${def.name}! Click it anytime in 3D.`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  startCraft(machineId, recipeId) {
    const def = MACHINES[machineId];
    const ms = this.state.machines[machineId];
    if (!def || !ms?.owned || ms.busy) return;
    const rec = def.recipes.find((r) => r.id === recipeId);
    if (!rec) return;
    if (this.state.level < rec.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 Unlocks at Lv ${rec.unlockLevel}`, 'error'); return; }
    for (const [k, q] of Object.entries(rec.input)) {
      if ((this.state.inventory[k] || 0) < q) {
        audio.playError();
        this.cb.onToast?.(`Need ${q}× ${GOODS[k]?.name || k}!`, 'error');
        return;
      }
    }
    for (const [k, q] of Object.entries(rec.input)) this.state.inventory[k] -= q;
    ms.busy = rec.id; ms.progress = 0;
    const mm = this.machineMeshes.get(machineId); if (mm) this._bounce(mm, 0.14, 0.34);
    audio.playCraft();
    this.cb.onToast?.(`${def.emoji} Started ${rec.emoji} ${rec.name} (${formatTimer(rec.time)})`, 'info');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  collectAllFromMachine(machineId) {
    const def = MACHINES[machineId];
    const ms = this.state.machines[machineId];
    if (!def || !ms) return;
    let total = 0;
    for (const [outId, q] of Object.entries(ms.ready || {})) {
      if (q <= 0) continue;
      if (!this.addToBarn(outId, q)) break;
      const rec = def.recipes.find((r) => r.output === outId);
      if (rec) this._addXP(rec.xp * q);
      this._flyFromWorld(new THREE.Vector3(def.pos.x, 2.5, def.pos.z), '#btn-barn-top', GOODS[outId]?.emoji || def.emoji, total * 0.08);
      ms.ready[outId] = 0;
      total += q;
    }
    if (total > 0) {
      const mm = this.machineMeshes.get(machineId); if (mm) this._bounce(mm, 0.16, 0.35);
      audio.playHarvest(total);
      this._haptic(14);
      this._spawnFloat(def.pos.x, 3.2, def.pos.z, `+${total} Collected!`, '#fef08a');
      this.cb.onUpdate?.(this.state, this.getExtras());
    }
  }

  // ---------- INDEPENDENT BARN UPGRADE ----------
  upgradeBarn() {
    const cost = barnUpgradeCost(this.state.barnLevel);
    if (!cost) { this.cb.onToast?.('Barn is already MAX (200 space)!', 'info'); return; }
    if ((this.state.inventory.nail || 0) < cost.nail ||
        (this.state.inventory.log || 0) < cost.log ||
        (this.state.inventory.blueprint || 0) < cost.blueprint ||
        this.state.coins < cost.coins) {
      audio.playError();
      this.cb.onToast?.('Missing Barn upgrade materials or coins!', 'error');
      return;
    }
    this.state.inventory.nail -= cost.nail;
    this.state.inventory.log -= cost.log;
    this.state.inventory.blueprint -= cost.blueprint;
    this.state.coins -= cost.coins;
    this.state.barnLevel += 1;
    audio.playLevelUp();
    this._haptic(24);
    this._bounce(this.world.barn, 0.16, 0.45);
    this._spawnParticles(-1.5, 4.5, -14.2, 0xfde047, 16);
    this.cb.onToast?.(`🏚️ Barn Lv ${this.state.barnLevel}! Capacity: ${this.getBarnCap()} space`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  // ---------- TRUCK (3 SLOTS, 2m REFRESH, 10s RETURN) ----------
  deliverTruckSlot(slotIdx) {
    if (this.truckAnim.phase !== 'parked') { audio.playError(); this.cb.onToast?.('Truck is out delivering (10s)!', 'error'); return; }
    const slot = this.state.truckSlots[slotIdx];
    if (!slot?.order) return;
    for (const [k, q] of Object.entries(slot.order.needs)) {
      if ((this.state.inventory[k] || 0) < q) { audio.playError(); this.cb.onToast?.(`Need ${q}× ${GOODS[k]?.name || k}!`, 'error'); return; }
    }
    for (const [k, q] of Object.entries(slot.order.needs)) this.state.inventory[k] -= q;
    this.truckAnim.pendingOrder = slot.order;
    this.truckAnim.phase = 'leaving';
    this.truckAnim.timer = TRUCK_RETURN_SEC;
    if (this.world.truck.userData.cargo) this.world.truck.userData.cargo.visible = true;
    // Slot refreshes after 2 minutes!
    this.state.truckSlots[slotIdx] = { order: null, refreshIn: TRUCK_SLOT_REFRESH_SEC };
    this._bounce(this.world.truck, 0.15, 0.34);
    audio.playTruckHonk();
    this._haptic(18);
    this.cb.onToast?.(`🚚 Truck dispatched! Returns in 10s · Slot refreshes in 2m`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  // ---------- ONLINE BIKE (EVERY 2 MIN) ----------
  deliverOnlineOrder() {
    const ord = this.state.onlineOrder;
    if (!ord || this.bikeAnim.phase !== 'parked') return;
    for (const [k, q] of Object.entries(ord.needs)) {
      if ((this.state.inventory[k] || 0) < q) { audio.playError(); this.cb.onToast?.(`Need ${q}× ${GOODS[k]?.name || k}!`, 'error'); return; }
    }
    for (const [k, q] of Object.entries(ord.needs)) this.state.inventory[k] -= q;
    this.state.coins += ord.reward;
    this._addXP(ord.xp);
    audio.playBikeBell(); audio.playCoinBurst(4);
    this._haptic(16);
    this._bounce(this.world.bike, 0.14, 0.32);
    this._flyCoinBurst(new THREE.Vector3(this.world.bike.position.x, 1.8, 17.6), 4);
    this._spawnFloat(this.world.bike.position.x, 3.0, 17.6, `+$${ord.reward} Online!`, '#4ade80');
    this.cb.onToast?.(`🛵 ${ord.customer}'s order delivered! +$${ord.reward}`, 'success');
    this.state.onlineOrder = null;
    this.bikeAnim.phase = 'leaving';
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  // ---------- VIP GOLDEN CAR (LV 3, EVERY 5 MIN, DROPS NAILS/LOGS/BLUEPRINTS!) ----------
  deliverVipOrder() {
    const ord = this.state.vipOrder;
    if (!ord || this.vipAnim.phase !== 'parked') return;
    for (const [k, q] of Object.entries(ord.needs)) {
      if ((this.state.inventory[k] || 0) < q) { audio.playError(); this.cb.onToast?.(`Need ${q}× ${GOODS[k]?.name || k}!`, 'error'); return; }
    }
    for (const [k, q] of Object.entries(ord.needs)) this.state.inventory[k] -= q;
    this.state.coins += ord.coins;
    this.addToBarn(ord.material.item, ord.material.qty, true); // Always reward upgrade material!
    this._addXP(ord.xp);
    const matDef = MATERIALS[ord.material.item];
    audio.playLevelUp(); audio.playCoinBurst(5);
    this._haptic(22);
    this._bounce(this.world.vipCar, 0.16, 0.36);
    this._flyCoinBurst(new THREE.Vector3(this.world.vipCar.position.x, 2.0, 17.6), 5);
    this._flyFromWorld(new THREE.Vector3(this.world.vipCar.position.x, 2.3, 17.6), '#btn-barn-top', matDef.emoji, 0.1);
    this._spawnFloat(this.world.vipCar.position.x, 3.2, 17.6, `+${ord.material.qty} ${matDef.emoji} ${matDef.name}!`, '#fde047');
    this.cb.onToast?.(`👑 VIP Complete! +${ord.material.qty}× ${matDef.emoji} ${matDef.name} & +$${ord.coins}`, 'success');
    this.state.vipOrder = null;
    this.vipAnim.phase = 'leaving';
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  // ---------- LAND, SELL, GIFT, XP ----------
  unlockZone(zoneId) {
    if (this.state.unlockedZones.includes(zoneId)) return;
    const z = ZONES.find((i) => i.id === zoneId);
    if (!z) return;
    if (this.state.level < z.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${z.name} unlocks at Lv ${z.unlockLevel}`, 'error'); return; }
    if (this.state.coins < z.cost) { audio.playError(); this.cb.onToast?.(`Need $${z.cost}`, 'error'); return; }
    this.state.coins -= z.cost;
    this.state.unlockedZones.push(zoneId);
    this._addXP(18);
    audio.playLevelUp();
    this._haptic(20);
    for (let gz = z.gz0; gz < z.gz0 + z.rows; gz++) {
      for (let gx = z.gx0; gx < z.gx0 + z.cols; gx++) {
        const entry = this.plotMeshes.get(`${gx},${gz}`);
        if (entry) {
          entry.frame.material.color.setHex(0x8f6239);
          entry.soilMat.map = this.drySoilTex; entry.soilMat.color.setHex(0xffffff); entry.soilMat.needsUpdate = true;
          this._bounce(entry.bed, 0.22, 0.36);
        }
      }
    }
    const sign = this.lockedOverlays.get(zoneId);
    if (sign) { sign.el.remove(); this.lockedOverlays.delete(zoneId); }
    this.cb.onToast?.(`Unlocked ${z.name}! (+9 farm plots)`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  sellGood(itemId, qty = 1) {
    const have = this.state.inventory[itemId] || 0;
    const def = GOODS[itemId];
    if (!def || have < qty) return;
    this.state.inventory[itemId] -= qty;
    this.state.coins += def.sell * qty;
    audio.playCoinBurst(Math.min(5, Math.max(2, qty)));
    this._haptic(12);
    this._bounce(this.world.barn, 0.08, 0.28);
    this._flyCoinBurst(new THREE.Vector3(-1.5, 3.2, -14.2), Math.min(5, Math.max(2, qty)));
    this.cb.onToast?.(`Sold ${qty}× ${def.emoji} for $${def.sell * qty}`, 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  claimGift() {
    if (!this.state.giftReady) return;
    this.state.giftReady = false;
    this.state.coins += 120;
    this._addXP(40);
    audio.playCoinBurst(6);
    this._haptic(22);
    this._flyCoinBurst(new THREE.Vector3(0, 2.2, 0), 6);
    this.cb.onToast?.('🎁 Welcome Gift: +$120 & +40 XP!', 'success');
    this.cb.onUpdate?.(this.state, this.getExtras());
  }

  _addXP(amount) {
    if (this.state.level >= MAX_PLAYER_LEVEL) return;
    this.state.xp += amount;
    let leveled = false;
    while (this.state.level < MAX_PLAYER_LEVEL && this.state.xp >= xpForLevel(this.state.level)) {
      this.state.xp -= xpForLevel(this.state.level);
      this.state.level += 1;
      leveled = true;
      const bonus = 80 + this.state.level * 25;
      this.state.coins += bonus;
      let matMsg = '';
      // User rule: starting Lv 5, every level-up grants 1 random Barn material!
      if (this.state.level >= 5) {
        const drop = rollRandomMaterial();
        this.addToBarn(drop.item, 1, true);
        matMsg = ` · +1 ${MATERIALS[drop.item].emoji} ${MATERIALS[drop.item].name}`;
      }
      if (this.state.level === VIP_UNLOCK_LEVEL && this.vipAnim.phase === 'locked') {
        this.vipAnim.phase = 'waiting';
        this.vipAnim.timer = 4; // First VIP car arrives right away upon reaching Lv 3!
      }
      const unlocked = getUnlocksAtLevel(this.state.level);
      audio.playLevelUp();
      this._haptic(28);
      this._flyCoinBurst(new THREE.Vector3(0, 3.0, 0), 6);
      this.cb.onToast?.(`🎉 Level ${this.state.level}! +$${bonus}${matMsg}${unlocked.length ? ` · New: ${unlocked.join(', ')}` : ''}`, 'success');
    }
    if (leveled) { this._refreshLockSigns(); this.cb.onBuildDockRefresh?.(); }
  }

  setSeed(id) {
    const def = CROPS[id];
    if (!def) return false;
    if (this.state.level < def.unlockLevel) { audio.playError(); this.cb.onToast?.(`🔒 ${def.name} unlocks at Lv ${def.unlockLevel}`, 'error'); return false; }
    this.selectedSeed = id; audio.playPop(); return true;
  }

  _haptic(ms = 12) {
    try { navigator.vibrate?.(ms); } catch { /* ignore */ }
  }

  _bounce(obj, amp = 0.16, dur = 0.32) {
    if (!obj) return;
    if (!obj.userData.baseScale) obj.userData.baseScale = obj.scale.clone();
    const existing = this.bounces.find((b) => b.obj === obj);
    if (existing) { existing.t = 0; existing.amp = amp; existing.dur = dur; }
    else this.bounces.push({ obj, t: 0, dur, amp });
  }

  _bumpHUD(elId) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.classList.remove('hud-bump');
    void el.offsetWidth;
    el.classList.add('hud-bump');
  }

  _flyFromWorld(worldPos, targetSelector, emoji = '🪙', delay = 0) {
    const target = document.querySelector(targetSelector);
    if (!target) return;
    const sp = this._proj(worldPos);
    if (!sp.visible) return;
    const tr = target.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'fly-icon';
    el.textContent = emoji;
    el.style.opacity = '0';
    document.body.appendChild(el);
    this.flyers.push({
      el,
      sx: sp.x,
      sy: sp.y,
      cx: (sp.x + tr.left + tr.width / 2) / 2 + (Math.random() - 0.5) * 90,
      cy: Math.min(sp.y, tr.top) - 70 - Math.random() * 50,
      ex: tr.left + tr.width / 2,
      ey: tr.top + tr.height / 2,
      t: -delay,
      dur: 0.62,
      targetId: target.id,
    });
  }

  _flyCoinBurst(worldPos, count = 4) {
    const n = Math.min(6, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      this._flyFromWorld(
        worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.3, (Math.random() - 0.5) * 1.4)),
        '#hud-coins',
        '🪙',
        i * 0.065
      );
    }
  }

  _spawnParticles(x, y, z, color, count = 8) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mat.clone());
      m.position.set(x + (Math.random() - 0.5) * 1.4, y, z + (Math.random() - 0.5) * 1.4);
      this.scene.add(m);
      this.particles.push({ m, vx: (Math.random() - 0.5) * 2.8, vy: 2.2 + Math.random() * 2.4, vz: (Math.random() - 0.5) * 2.8, life: 0, max: 0.55 + Math.random() * 0.25 });
    }
  }

  _spawnFloat(x, y, z, text, color = '#fff') {
    const el = document.createElement('div');
    el.className = 'float-pop'; el.textContent = text; el.style.color = color;
    this.overlaysEl.appendChild(el);
    this.floats.push({ el, pos: new THREE.Vector3(x, y, z), life: 0, max: 1.5 });
  }

  _saveState() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch { /* ignore */ } }

  _loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d.coins === 'number') Object.assign(this.state, d);
      }
    } catch { /* fresh state */ }

    if (!this.state.plots || this.state.plots.length === 0) {
      this.state.plots = [];
      const starters = [
        { gx: 0, gz: 0, crop: 'wheat', progress: 1, stage: 4, watered: true },
        { gx: 1, gz: 0, crop: 'wheat', progress: 1, stage: 4, watered: true },
        { gx: 2, gz: 0, crop: 'wheat', progress: 0.72, stage: 3, watered: true },
      ];
      for (let gz = 0; gz < GRID_ROWS; gz++) {
        for (let gx = 0; gx < GRID_COLS; gx++) {
          this.state.plots.push(starters.find((s) => s.gx === gx && s.gz === gz) || { gx, gz, crop: null, progress: 0, watered: false, stage: 0 });
        }
      }
    }
    if (!this.state.truckSlots || this.state.truckSlots.length !== 3) {
      this.state.truckSlots = [0, 1, 2].map(() => ({ order: generateTruckOrder(this.state.level), refreshIn: 0 }));
    }
    if (this.state.level >= VIP_UNLOCK_LEVEL) {
      this.vipAnim.phase = 'waiting';
      this.vipAnim.timer = 5;
    }
  }

  resetFarm() { localStorage.removeItem(SAVE_KEY); window.location.reload(); }
  saveNow() { this._saveState(); audio.playCoin(); this.cb.onToast?.('Farm saved! 💾', 'success'); }

  _proj(vec3) {
    const v = vec3.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, visible: v.z >= -1 && v.z <= 1 };
  }

  _updateVehicles(dt) {
    const truck = this.world.truck;
    const bike = this.world.bike;
    const vip = this.world.vipCar;

    // 1. Truck Slots 2-minute refresh timers
    for (let i = 0; i < 3; i++) {
      const slot = this.state.truckSlots[i];
      if (!slot.order && slot.refreshIn > 0) {
        slot.refreshIn = Math.max(0, slot.refreshIn - dt);
        if (slot.refreshIn === 0) {
          slot.order = generateTruckOrder(this.state.level);
          this.cb.onToast?.('📋 New Truck Order arrived!', 'info');
        }
      }
    }

    // Truck 10-second delivery drive & return
    if (this.truckAnim.phase === 'leaving') {
      this.truckAnim.timer -= dt;
      truck.position.x = Math.min(62, truck.position.x + dt * 22);
      truck.userData.wheels.forEach((w) => (w.rotation.z -= dt * 11));
      if (this.truckAnim.timer <= 2.4) {
        this.truckAnim.phase = 'returning';
        truck.position.x = -52;
        if (truck.userData.cargo) truck.userData.cargo.visible = false;
      }
    } else if (this.truckAnim.phase === 'returning') {
      this.truckAnim.timer = Math.max(0, this.truckAnim.timer - dt);
      truck.position.x += dt * 24;
      truck.userData.wheels.forEach((w) => (w.rotation.z -= dt * 11));
      if (truck.position.x >= 6.8) {
        truck.position.x = 6.8;
        this.truckAnim.phase = 'parked';
        this.truckAnim.timer = 0;
        const ord = this.truckAnim.pendingOrder;
        this.truckAnim.pendingOrder = null;
        if (ord) {
          this.state.coins += ord.reward;
          this._addXP(ord.xp);
          audio.playCoinBurst(5);
          this._haptic(20);
          this._bounce(truck, 0.16, 0.34);
          this._flyCoinBurst(new THREE.Vector3(6.8, 2.0, 15.8), 5);
          this._spawnFloat(6.8, 3.2, 15.8, `+$${ord.reward} Truck!`, '#4ade80');
          this.cb.onToast?.(`💰 Truck returned! +$${ord.reward} · +${ord.xp}XP`, 'success');
        }
        this.cb.onUpdate?.(this.state, this.getExtras());
      }
    }

    // 2. Online Bike Rider (every 2 min!)
    if (this.bikeAnim.phase === 'waiting') {
      this.bikeAnim.timer -= dt;
      if (this.bikeAnim.timer <= 0) {
        this.state.onlineOrder = generateOnlineOrder(this.state.level);
        bike.visible = true; bike.position.set(-56, 0.04, 17.6);
        this.bikeAnim.phase = 'arriving';
        audio.playBikeBell();
      }
    } else if (this.bikeAnim.phase === 'arriving') {
      bike.position.x += dt * 18;
      bike.userData.wheels.forEach((w) => (w.rotation.z -= dt * 14));
      if (bike.position.x >= -2.2) {
        bike.position.x = -2.2; this.bikeAnim.phase = 'parked';
        this.cb.onUpdate?.(this.state, this.getExtras());
      }
    } else if (this.bikeAnim.phase === 'leaving') {
      bike.position.x += dt * 22;
      bike.userData.wheels.forEach((w) => (w.rotation.z -= dt * 16));
      if (bike.position.x > 62) {
        bike.visible = false;
        this.bikeAnim.phase = 'waiting';
        this.bikeAnim.timer = BIKE_INTERVAL_SEC; // Exact 2 min interval!
      }
    }

    // 3. Golden VIP Car (unlocks Lv 3, every 5 min!)
    if (this.state.level >= VIP_UNLOCK_LEVEL) {
      if (this.vipAnim.phase === 'locked') { this.vipAnim.phase = 'waiting'; this.vipAnim.timer = 4; }
      if (this.vipAnim.phase === 'waiting') {
        this.vipAnim.timer -= dt;
        if (this.vipAnim.timer <= 0) {
          this.state.vipOrder = generateVipOrder(this.state.level);
          vip.visible = true; vip.position.set(-56, 0.04, 17.6);
          this.vipAnim.phase = 'arriving';
          audio.playTruckHonk();
          this.cb.onToast?.('👑 Golden VIP Car is arriving with Barn materials!', 'success');
        }
      } else if (this.vipAnim.phase === 'arriving') {
        vip.position.x += dt * 16;
        vip.userData.wheels.forEach((w) => (w.rotation.z -= dt * 10));
        if (vip.position.x >= -8.8) {
          vip.position.x = -8.8; this.vipAnim.phase = 'parked';
          this.cb.onUpdate?.(this.state, this.getExtras());
        }
      } else if (this.vipAnim.phase === 'leaving') {
        vip.position.x += dt * 20;
        vip.userData.wheels.forEach((w) => (w.rotation.z -= dt * 12));
        if (vip.position.x > 62) {
          vip.visible = false;
          this.vipAnim.phase = 'waiting';
          this.vipAnim.timer = VIP_INTERVAL_SEC; // Exact 5 min interval!
        }
      }
      if (vip.visible && vip.userData.crown) vip.userData.crown.rotation.y += dt * 2.2;
    }

    // 3D Floating Badges for Barn, Shop, Truck, Bike, VIP
    const placeBadge = (el, v3, show, html) => {
      if (!show) { el.style.display = 'none'; return; }
      const p = this._proj(v3);
      if (html !== undefined) el.innerHTML = html;
      el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
      el.style.display = p.visible ? 'flex' : 'none';
    };
    placeBadge(this.barnBadge, new THREE.Vector3(-1.5, 4.6, -14.2), true, `🏚️ ${this.getBarnUsed()}/${this.getBarnCap()}`);
    placeBadge(this.shopBadge, new THREE.Vector3(-3.2, 4.2, 11.4), true, '🛒 Shop');
    const readyTruck = this.state.truckSlots.filter((s) => s.order && Object.entries(s.order.needs).every(([k, q]) => (this.state.inventory[k] || 0) >= q)).length;
    placeBadge(this.truckBadge, new THREE.Vector3(truck.position.x, 2.8, truck.position.z), this.truckAnim.phase === 'parked', readyTruck > 0 ? `🚚 ${readyTruck} Ready` : '🚚 Truck');
    if (this.bikeAnim.phase === 'parked' && this.state.onlineOrder) {
      const [gk, gq] = Object.entries(this.state.onlineOrder.needs)[0];
      this.bikeBadge.classList.remove('hidden');
      this.bikeBadge.classList.toggle('ready', (this.state.inventory[gk] || 0) >= gq);
      placeBadge(this.bikeBadge, new THREE.Vector3(bike.position.x, 2.9 + Math.sin(this.elapsed * 4) * 0.14, bike.position.z), true, `🛵 ${GOODS[gk].emoji}${gq} · $${this.state.onlineOrder.reward}`);
    } else this.bikeBadge.classList.add('hidden');
    if (this.vipAnim.phase === 'parked' && this.state.vipOrder) {
      const m = MATERIALS[this.state.vipOrder.material.item];
      this.vipBadge.classList.remove('hidden');
      placeBadge(this.vipBadge, new THREE.Vector3(vip.position.x, 3.3 + Math.sin(this.elapsed * 3.5) * 0.16, vip.position.z), true, `👑 VIP · ${this.state.vipOrder.material.qty}${m.emoji}`);
    } else this.vipBadge.classList.add('hidden');
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now; this.elapsed += dt;

    if (this.world.windmill?.userData.rotor) this.world.windmill.userData.rotor.rotation.z -= dt * 0.65;
    for (const c of this.world.clouds) { c.g.position.x += dt * c.speed; if (c.g.position.x > 65) c.g.position.x = -65; }

    // Crops grow (watered = 100% speed, dry = 25% speed)
    for (const p of this.state.plots) {
      if (!p.crop) continue;
      const def = CROPS[p.crop]; if (!def) continue;
      if (p.progress < 1) {
        p.progress = Math.min(1, p.progress + (dt / def.growTime) * (p.watered ? 1 : 0.25));
        const ns = p.progress >= 1 ? 4 : p.progress >= 0.62 ? 3 : p.progress >= 0.3 ? 2 : 1;
        if (ns !== p.stage) { p.stage = ns; this._renderCropStage(p); }
      }
      const cm = this.cropMeshes.get(`${p.gx},${p.gz}`);
      if (cm && cm.userData.popT < 1) {
        cm.userData.popT = Math.min(1, cm.userData.popT + dt * 3.4);
        const t = cm.userData.popT;
        cm.scale.set(1, Math.max(0.05, 1 + 1.4 * Math.pow(t - 1, 3) + 0.7 * Math.pow(t - 1, 2)), 1);
      }
      const k = `${p.gx},${p.gz}`;
      const b = this.plotBadges.get(k);
      if (p.progress >= 1) {
        let el = b;
        if (!el) {
          el = document.createElement('button'); el.className = 'world-badge ready-badge';
          el.addEventListener('click', (e) => { e.stopPropagation(); this._harvestPlot(p, plotToWorld(p.gx, p.gz)); });
          this.overlaysEl.appendChild(el); this.plotBadges.set(k, el);
        }
        el.textContent = def.emoji;
        const pos = plotToWorld(p.gx, p.gz);
        const s = this._proj(new THREE.Vector3(pos.x, 1.85 + Math.sin(this.elapsed * 4 + p.gx) * 0.12, pos.z));
        el.style.left = `${s.x}px`; el.style.top = `${s.y}px`; el.style.display = s.visible ? 'flex' : 'none';
      } else if (b) { b.remove(); this.plotBadges.delete(k); }
    }

    // Fruit Trees
    for (const [id, def] of Object.entries(TREES)) {
      const ts = this.state.trees[id]; if (!ts?.owned) continue;
      if (ts.progress < 1) ts.progress = Math.min(1, ts.progress + dt / def.growTime);
      const mesh = this.treeMeshes.get(id);
      if (mesh?.userData.fruits) mesh.userData.fruits.visible = ts.progress >= 1;
      const bi = this.treeBadges.get(id);
      if (bi) {
        if (ts.progress >= 1) {
          const s = this._proj(bi.pos); bi.el.innerHTML = `${def.emoji}`; bi.el.classList.remove('hidden');
          bi.el.style.left = `${s.x}px`; bi.el.style.top = `${s.y}px`; bi.el.style.display = s.visible ? 'flex' : 'none';
        } else bi.el.classList.add('hidden');
      }
    }

    // Machines crafting progress
    for (const [id, def] of Object.entries(MACHINES)) {
      const ms = this.state.machines[id]; if (!ms?.owned) continue;
      const mm = this.machineMeshes.get(id);
      if (mm?.userData.spin && ms.busy) mm.userData.spin.rotation.z -= dt * 3;
      if (ms.busy) {
        const rec = def.recipes.find((r) => r.id === ms.busy);
        if (rec) {
          ms.progress += dt / rec.time;
          if (ms.progress >= 1) {
            ms.busy = null; ms.progress = 0;
            ms.ready[rec.output] = (ms.ready[rec.output] || 0) + 1;
            this.cb.onToast?.(`${rec.emoji} ${rec.name} ready at ${def.name}!`, 'success');
          }
        }
      }
      const bi = this.machineBadges.get(id);
      if (bi) {
        const s = this._proj(bi.pos);
        const readyTotal = Object.values(ms.ready || {}).reduce((a, b) => a + b, 0);
        if (readyTotal > 0) bi.el.innerHTML = `${def.emoji} Collect ×${readyTotal}`;
        else if (ms.busy) {
          const rec = def.recipes.find((r) => r.id === ms.busy);
          bi.el.innerHTML = `${rec?.emoji || '⚙️'} ${formatTimer((1 - ms.progress) * (rec?.time || 60))}`;
        } else bi.el.innerHTML = `${def.emoji} ${def.name.split(' ')[0]}`;
        bi.el.classList.toggle('ready', readyTotal > 0);
        bi.el.style.left = `${s.x}px`; bi.el.style.top = `${s.y}px`; bi.el.style.display = s.visible ? 'flex' : 'none';
      }
    }

    // Feed-first Animals
    for (const [type, def] of Object.entries(ANIMALS)) {
      const count = this.state.animals[type] || 0; if (count <= 0) continue;
      const as = this.state.animalState[type];
      if (as.fed && as.ready <= 0) {
        as.progress += dt / def.produceTime;
        if (as.progress >= 1) { as.fed = false; as.progress = 0; as.ready = count; }
      }
      const bi = this.animalBubbles.get(type);
      if (bi) {
        const s = this._proj(bi.pos);
        if (as.ready > 0) bi.el.innerHTML = `${def.produceEmoji} ×${as.ready}`;
        else if (as.fed) bi.el.innerHTML = `⏳ ${formatTimer((1 - as.progress) * def.produceTime)}`;
        else bi.el.innerHTML = `🍽️ Feed ${def.emoji}`;
        bi.el.style.left = `${s.x}px`; bi.el.style.top = `${s.y}px`; bi.el.style.display = s.visible ? 'flex' : 'none';
      }
    }
    for (const a of this.animalAgents) {
      if (!a.mesh) continue;
      const p = ANIMALS[a.type].pasture;
      const dx = a.tx - a.mesh.position.x, dz = a.tz - a.mesh.position.z, dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        a.wait -= dt;
        if (a.wait <= 0) { a.tx = p.x + (Math.random() - 0.5) * (p.w - 2); a.tz = p.z + (Math.random() - 0.5) * (p.d - 2); a.wait = 1.6 + Math.random() * 2.8; }
      } else {
        a.mesh.position.x += (dx / dist) * a.speed * dt;
        a.mesh.position.z += (dz / dist) * a.speed * dt;
        a.mesh.rotation.y = Math.atan2(dx, dz);
        a.hop += dt * 6; a.mesh.position.y = 0.02 + Math.abs(Math.sin(a.hop)) * 0.05;
      }
    }

    for (const [, sign] of this.lockedOverlays.entries()) {
      const s = this._proj(sign.pos);
      sign.el.style.left = `${s.x}px`; sign.el.style.top = `${s.y}px`; sign.el.style.display = s.visible ? 'flex' : 'none';
    }

    this._updateVehicles(dt);

    // Particles & floats
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i]; pt.life += dt; const t = pt.life / pt.max;
      if (t >= 1) { this.scene.remove(pt.m); pt.m.geometry.dispose(); pt.m.material.dispose(); this.particles.splice(i, 1); continue; }
      pt.m.position.x += pt.vx * dt; pt.m.position.y += pt.vy * dt; pt.m.position.z += pt.vz * dt; pt.vy -= 7.5 * dt;
      pt.m.material.opacity = 0.9 * (1 - t);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.life += dt; const t = f.life / f.max;
      if (t >= 1) { f.el.remove(); this.floats.splice(i, 1); continue; }
      const s = this._proj(f.pos.clone().add(new THREE.Vector3(0, t * 1.9, 0)));
      f.el.style.left = `${s.x}px`; f.el.style.top = `${s.y}px`; f.el.style.opacity = String(1 - Math.pow(t, 1.8));
    }
    // Step 2: 3D squash-and-stretch bounce springs
    for (let i = this.bounces.length - 1; i >= 0; i--) {
      const b = this.bounces[i];
      b.t += dt;
      const p = Math.min(1, b.t / b.dur);
      const base = b.obj.userData.baseScale;
      if (p >= 1) {
        b.obj.scale.copy(base);
        this.bounces.splice(i, 1);
      } else {
        const wave = Math.sin(p * Math.PI * 2.5) * Math.pow(1 - p, 1.6) * b.amp;
        b.obj.scale.set(base.x * (1 - wave * 0.45), base.y * (1 + wave), base.z * (1 - wave * 0.45));
      }
    }
    // Step 2: Flying coins & crops arcing to top-bar HUD chips
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      f.t += dt;
      if (f.t < 0) continue;
      const p = Math.min(1, f.t / f.dur);
      const e = 1 - Math.pow(1 - p, 2.2);
      const inv = 1 - e;
      const x = inv * inv * f.sx + 2 * inv * e * f.cx + e * e * f.ex;
      const y = inv * inv * f.sy + 2 * inv * e * f.cy + e * e * f.ey;
      const sc = 0.8 + Math.sin(p * Math.PI) * 0.45;
      f.el.style.opacity = String(p > 0.88 ? (1 - p) / 0.12 : 1);
      f.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc})`;
      if (p >= 1) {
        f.el.remove();
        this.flyers.splice(i, 1);
        if (f.targetId) this._bumpHUD(f.targetId);
      }
    }

    this.uiTickTimer += dt;
    if (this.uiTickTimer >= 0.5) { this.uiTickTimer = 0; this.cb.onUpdate?.(this.state, this.getExtras()); }
    this.saveTimer += dt;
    if (this.saveTimer >= 12) { this.saveTimer = 0; this._saveState(); }

    this.controls.update();
    // Keep panning inside the lush valley while preserving fixed isometric angle
    const tx = this.controls.target.x;
    const tz = this.controls.target.z;
    const cx = Math.max(-26, Math.min(26, tx));
    const cz = Math.max(-20, Math.min(22, tz));
    if (cx !== tx || cz !== tz) {
      this.camera.position.x += cx - tx;
      this.camera.position.z += cz - tz;
      this.controls.target.x = cx;
      this.controls.target.z = cz;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
