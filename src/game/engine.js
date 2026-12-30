import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  SAVE_KEY,
  CROPS,
  ANIMALS,
  MACHINES,
  GOODS,
  ZONES,
  GRID_COLS,
  GRID_ROWS,
  PLOT_SIZE,
  plotToWorld,
  getZoneForPlot,
  generateTruckOrder,
  generateOnlineOrder,
  xpForLevel,
  getUnlocksAtLevel,
} from './constants.js';
import {
  buildCozyWorld,
  buildMachineMesh,
  makeSoilTexture,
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
    this.smokeTimer = 0;
    this.dustTimer = 0;
    this.pointerDown = false;
    this.pointerMoved = false;
    this.downPos = { x: 0, y: 0 };

    // Animated delivery truck state
    this.truckAnim = { phase: 'parked', x: 6.2, pendingOrder: null, waitTimer: 0 };
    // Animated Online Order delivery boy on bike state
    this.bikeAnim = { phase: 'waiting_spawn', x: -42, timer: 2.5 };

    // Clean Level-1 Progression State (Everything locked until its level!)
    this.state = {
      coins: 180,
      xp: 0,
      level: 1,
      wateringLevel: 1,
      unlockedZones: [0], // Only Front Field (9 plots) at Lv 1!
      inventory: {
        wheat: 2, corn: 0, carrot: 0, tomato: 0, pumpkin: 0,
        bread: 0, juice: 0, egg: 0, milk: 0, cheese: 0, wool: 0, truffle: 0,
      },
      plots: [],
      animals: { chicken: 0, cow: 0, sheep: 0, pig: 0 }, // Chicken unlocks Lv 10!
      animalTimers: { chicken: 0, cow: 0, sheep: 0, pig: 0 },
      animalReady: { chicken: 0, cow: 0, sheep: 0, pig: 0 },
      machines: {}, // { bakery: { owned:true, busy:false, progress:0, ready:0 }, ... }
      orders: [],
      onlineOrder: null,
      giftReady: true,
      stats: { harvested: 0, truckDone: 0, bikeDone: 0 },
    };

    // Scene registries
    this.plotMeshes = new Map();
    this.cropMeshes = new Map();
    this.plotBadges = new Map();
    this.lockedOverlays = new Map();
    this.machineMeshes = new Map();
    this.machineBadges = new Map();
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
    this._initDeliveryBadges();
    this._syncAnimals();
    this._syncMachines();
    this._initInteraction();

    this.cb.onUpdate?.(this.state, this._getUIExtras());
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _getUIExtras() {
    return {
      truckBusy: this.truckAnim.phase !== 'parked',
      bikeHere: this.bikeAnim.phase === 'parked',
    };
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd6ecfa, 0.0085);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 240);
    // Framed so the front country delivery road, truck & bike sit cleanly above the bottom seed dock!
    this.camera.position.set(19, 25, 37);
  }

  _initSkyAndLights() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(140, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { top: { value: new THREE.Color(0x4ea3e3) }, hor: { value: new THREE.Color(0xe6f4fb) } },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top,hor; varying vec3 vD; void main(){ float h=clamp(vD.y,0.,1.); gl_FragColor=vec4(mix(hor,top,pow(h,0.55)),1.); }`,
      })
    );
    this.scene.add(sky);
    this.scene.add(new THREE.HemisphereLight(0xdff3ff, 0x6f994a, 0.96));

    const sun = new THREE.DirectionalLight(0xfff4d6, 2.15);
    sun.position.set(22, 34, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const d = 30;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
    sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 5; sun.shadow.camera.far = 92;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(1.18, 1.38, 4),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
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
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 0.2, 4.2);
    this.controls.minDistance = 10;
    this.controls.maxDistance = 62;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.update();
  }

  _initDeliveryBadges() {
    // 3D floating Truck Orders sign above the Order Board / Truck
    this.truckBadge = document.createElement('button');
    this.truckBadge.className = 'world-badge truck-badge';
    this.truckBadge.innerHTML = '🚚 Orders';
    this.truckBadge.addEventListener('click', (e) => { e.stopPropagation(); this.cb.onOpenTab?.('orders'); });
    this.overlaysEl.appendChild(this.truckBadge);

    // 3D floating Online Delivery Bike bubble when rider arrives!
    this.bikeBadge = document.createElement('button');
    this.bikeBadge.className = 'world-badge bike-badge hidden';
    this.bikeBadge.innerHTML = '🛵 Online!';
    this.bikeBadge.addEventListener('click', (e) => { e.stopPropagation(); this.cb.onOpenTab?.('online'); });
    this.overlaysEl.appendChild(this.bikeBadge);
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
        soil.userData = { kind: 'plot', gx, gz, zoneId: zone.id };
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
      const lvlOk = this.state.level >= z.unlockLevel;
      sign.el.innerHTML = lvlOk
        ? `🔓 ${z.name}<br><span>$${z.cost}</span>`
        : `🔒 Lv ${z.unlockLevel} · ${z.name}<br><span>$${z.cost}</span>`;
      sign.el.classList.toggle('lvl-locked', !lvlOk);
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
        el.className = 'world-badge produce-badge hidden';
        el.addEventListener('click', (e) => { e.stopPropagation(); this.collectAnimal(type); });
        this.overlaysEl.appendChild(el);
        this.animalBubbles.set(type, { el, pos: new THREE.Vector3(p.x, 2.35, p.z) });
      }
      for (let i = 0; i < count; i++) {
        const ax = p.x + (Math.random() - 0.5) * (p.w - 2.0);
        const az = p.z + (Math.random() - 0.5) * (p.d - 2.0);
        const agent = { type, mesh: null, tx: ax, tz: az, wait: 1 + Math.random() * 2, hop: Math.random() * Math.PI * 2, speed: type === 'chicken' ? 1.15 : 0.65 };
        this.animalAgents.push(agent);
        spawnAnimalModel(type).then((mesh) => {
          if (!this.animalAgents.includes(agent)) return;
          mesh.position.set(ax, 0.02, az);
          mesh.rotation.y = Math.random() * Math.PI * 2;
          this.scene.add(mesh);
          agent.mesh = mesh;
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
        el.className = 'world-badge produce-badge hidden';
        el.addEventListener('click', (e) => { e.stopPropagation(); this.collectMachine(id); });
        this.overlaysEl.appendChild(el);
        this.machineBadges.set(id, { el, pos: new THREE.Vector3(def.pos.x, 3.1, def.pos.z) });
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
    const getHit = () => {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const h = this.raycaster.intersectObjects(this.pickables, false);
      return h.length ? h[0].object.userData : null;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      updatePtr(e);
      if (this.pointerDown && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) > 8) this.pointerMoved = true;
      const hit = getHit();
      if (hit && this.state.unlockedZones.includes(hit.zoneId)) {
        const pos = plotToWorld(hit.gx, hit.gz);
        this.hoverRing.position.set(pos.x, 0.24, pos.z);
        this.hoverRing.visible = true;
      } else this.hoverRing.visible = false;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      updatePtr(e);
      this.pointerDown = true;
      this.pointerMoved = false;
      this.downPos = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.pointerDown) return;
      if (!this.pointerMoved) {
        updatePtr(e);
        const hit = getHit();
        if (hit) this._interactPlot(hit.gx, hit.gz);
      }
      this.pointerDown = false;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _interactPlot(gx, gz) {
    const zone = getZoneForPlot(gx, gz);
    if (!this.state.unlockedZones.includes(zone.id)) { this.unlockZone(zone.id); return; }
    const pData = this.state.plots.find((p) => p.gx === gx && p.gz === gz);
    if (!pData) return;
    const pos = plotToWorld(gx, gz);

    if (pData.crop && pData.progress >= 1) { this._harvestPlot(pData, pos); return; }
    if (pData.crop && !pData.watered) {
      pData.watered = true;
      this._updatePlotSoilVisual(pData);
      audio.playWater();
      this._spawnParticles(pos.x, 0.55, pos.z, 0x38bdf8, 8);
      this._spawnFloat(pos.x, 1.5, pos.z, '💧 Watered!', '#7dd3fc');
      this.cb.onUpdate?.(this.state, this._getUIExtras());
      return;
    }
    if (!pData.crop) {
      const def = CROPS[this.selectedSeed];
      if (!def) return;
      if (this.state.level < def.unlockLevel) {
        audio.playError();
        this.cb.onToast?.(`🔒 ${def.name} unlocks at Level ${def.unlockLevel}!`, 'error');
        return;
      }
      if (this.state.coins < def.seedCost) {
        audio.playError();
        this.cb.onToast?.(`Need $${def.seedCost} for ${def.name}`, 'error');
        return;
      }
      this.state.coins -= def.seedCost;
      pData.crop = def.id; pData.progress = 0; pData.stage = 1;
      pData.watered = this.state.wateringLevel >= 3;
      this._updatePlotSoilVisual(pData);
      this._renderCropStage(pData);
      audio.playPlant();
      this._spawnParticles(pos.x, 0.4, pos.z, 0xb08454, 6);
      this._spawnFloat(pos.x, 1.4, pos.z, `-$${def.seedCost}`, '#fef08a');
      this.cb.onUpdate?.(this.state, this._getUIExtras());
    } else {
      this._spawnFloat(pos.x, 1.5, pos.z, `${Math.round(pData.progress * 100)}%`, '#e2e8f0');
    }
  }

  _harvestPlot(pData, pos) {
    const def = CROPS[pData.crop];
    if (!def) return;
    this.state.inventory[def.id] = (this.state.inventory[def.id] || 0) + 1;
    this.state.stats.harvested += 1;
    this._addXP(def.xp);

    const key = `${pData.gx},${pData.gz}`;
    const prev = this.cropMeshes.get(key);
    if (prev) { this.plotsGroup.remove(prev); this.cropMeshes.delete(key); }
    pData.crop = null; pData.progress = 0; pData.stage = 0; pData.watered = false;
    this._updatePlotSoilVisual(pData);

    audio.playHarvest();
    this._spawnParticles(pos.x, 0.9, pos.z, 0xfacc15, 10);
    this._spawnFloat(pos.x, 1.9, pos.z, `+1 ${def.emoji} +${def.xp}XP`, '#fde047');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  waterAll() {
    let n = 0;
    for (const p of this.state.plots) {
      if (p.crop && !p.watered && p.progress < 1) {
        p.watered = true;
        this._updatePlotSoilVisual(p);
        const pos = plotToWorld(p.gx, p.gz);
        this._spawnParticles(pos.x, 0.55, pos.z, 0x38bdf8, 4);
        n++;
      }
    }
    if (n > 0) { audio.playWater(); this.cb.onToast?.(`Watered ${n} plot${n > 1 ? 's' : ''}! 💧`, 'success'); }
    else this.cb.onToast?.('All planted crops are already watered!', 'info');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  harvestAll() {
    let n = 0;
    for (const p of this.state.plots) {
      if (p.crop && p.progress >= 1) { this._harvestPlot(p, plotToWorld(p.gx, p.gz)); n++; }
    }
    if (n === 0) this.cb.onToast?.('No crops ready yet!', 'info');
  }

  // ---------- HAY DAY TRUCK ORDERS ----------
  deliverTruckOrder(orderId) {
    if (this.truckAnim.phase !== 'parked') {
      audio.playError();
      this.cb.onToast?.('Truck is out delivering! Wait a moment 🚚', 'error');
      return;
    }
    const idx = this.state.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return;
    const order = this.state.orders[idx];
    for (const [k, q] of Object.entries(order.needs)) {
      if ((this.state.inventory[k] || 0) < q) {
        audio.playError();
        this.cb.onToast?.(`Missing ${GOODS[k]?.name || k}!`, 'error');
        return;
      }
    }
    for (const [k, q] of Object.entries(order.needs)) this.state.inventory[k] -= q;
    this.state.orders[idx] = generateTruckOrder(this.state.level);

    // Load wooden crates onto the pickup truck & send it down the road!
    this.truckAnim.phase = 'leaving';
    this.truckAnim.pendingOrder = order;
    if (this.world.truck?.userData.cargo) this.world.truck.userData.cargo.visible = true;
    audio.playTruckHonk();
    this._spawnFloat(this.world.truck.position.x, 2.8, 17.0, '🚚 Delivering Order!', '#fef08a');
    this.cb.onToast?.(`🚚 Truck left with ${order.title}!`, 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  // ---------- ONLINE ORDER — DELIVERY BOY ON BIKE ----------
  deliverOnlineOrder() {
    const order = this.state.onlineOrder;
    if (!order || this.bikeAnim.phase !== 'parked') {
      audio.playError();
      this.cb.onToast?.('No delivery rider waiting right now!', 'error');
      return;
    }
    for (const [k, q] of Object.entries(order.needs)) {
      if ((this.state.inventory[k] || 0) < q) {
        audio.playError();
        this.cb.onToast?.(`Need ${q}× ${GOODS[k]?.name || k}!`, 'error');
        return;
      }
    }
    for (const [k, q] of Object.entries(order.needs)) this.state.inventory[k] -= q;
    this.state.coins += order.reward;
    this.state.stats.bikeDone += 1;
    this._addXP(order.xp);
    audio.playBikeBell();
    audio.playCoin();
    this._spawnFloat(this.world.bike.position.x, 3.0, 18.8, `+$${order.reward} Online!`, '#4ade80');
    this.cb.onToast?.(`🛵 ${order.customer}'s order sent! +$${order.reward} · +${order.xp}XP`, 'success');

    this.state.onlineOrder = null;
    this.bikeAnim.phase = 'leaving';
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  // ---------- ANIMALS, MACHINES, LAND & UPGRADES ----------
  collectAnimal(type) {
    const def = ANIMALS[type];
    const ready = this.state.animalReady[type] || 0;
    if (!def || ready <= 0) return;
    this.state.inventory[def.produce] = (this.state.inventory[def.produce] || 0) + ready;
    this.state.animalReady[type] = 0;
    this._addXP(def.xp * ready);
    audio.playAnimal();
    this._spawnParticles(def.pasture.x, 1.4, def.pasture.z, 0xfef08a, 10);
    this._spawnFloat(def.pasture.x, 2.5, def.pasture.z, `+${ready} ${def.produceEmoji}`, '#fef08a');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  buyAnimal(type) {
    const def = ANIMALS[type];
    if (!def) return;
    if (this.state.level < def.unlockLevel) {
      audio.playError();
      this.cb.onToast?.(`🔒 ${def.name} unlocks at Level ${def.unlockLevel}!`, 'error');
      return;
    }
    const count = this.state.animals[type] || 0;
    if (count >= def.maxCount) { this.cb.onToast?.(`Pasture full (${def.maxCount})`, 'error'); return; }
    if (this.state.coins < def.cost) { audio.playError(); this.cb.onToast?.(`Need $${def.cost}`, 'error'); return; }
    this.state.coins -= def.cost;
    this.state.animals[type] = count + 1;
    audio.playAnimal();
    this._syncAnimals();
    this.cb.onToast?.(`Welcome ${def.emoji} ${def.name}!`, 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  buyMachine(id) {
    const def = MACHINES[id];
    if (!def) return;
    if (this.state.level < def.unlockLevel) {
      audio.playError();
      this.cb.onToast?.(`🔒 ${def.name} unlocks at Level ${def.unlockLevel}!`, 'error');
      return;
    }
    if (this.state.machines[id]?.owned) return;
    if (this.state.coins < def.buyCost) { audio.playError(); this.cb.onToast?.(`Need $${def.buyCost}`, 'error'); return; }
    this.state.coins -= def.buyCost;
    this.state.machines[id] = { owned: true, busy: false, progress: 0, ready: 0 };
    audio.playLevelUp();
    this._syncMachines();
    this._spawnParticles(def.pos.x, 1.5, def.pos.z, 0xfde047, 14);
    this.cb.onToast?.(`Built ${def.emoji} ${def.name}!`, 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  startCraft(id) {
    const def = MACHINES[id];
    const ms = this.state.machines[id];
    if (!def || !ms?.owned || ms.busy) return;
    for (const [k, q] of Object.entries(def.input)) {
      if ((this.state.inventory[k] || 0) < q) {
        audio.playError();
        this.cb.onToast?.(`Need ${q}× ${GOODS[k]?.name || k}!`, 'error');
        return;
      }
    }
    for (const [k, q] of Object.entries(def.input)) this.state.inventory[k] -= q;
    ms.busy = true; ms.progress = 0;
    audio.playCraft();
    this.cb.onToast?.(`Crafting ${def.outputEmoji} ${def.outputName}…`, 'info');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  collectMachine(id) {
    const def = MACHINES[id];
    const ms = this.state.machines[id];
    if (!def || !ms || ms.ready <= 0) return;
    this.state.inventory[def.output] = (this.state.inventory[def.output] || 0) + ms.ready;
    this._addXP(def.xp * ms.ready);
    ms.ready = 0;
    audio.playHarvest();
    this._spawnFloat(def.pos.x, 3.2, def.pos.z, `+1 ${def.outputEmoji} ${def.outputName}`, '#fef08a');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  upgradeWatering() {
    if (this.state.wateringLevel >= 3) return;
    const reqLvl = this.state.wateringLevel === 1 ? 4 : 11;
    const cost = this.state.wateringLevel === 1 ? 260 : 580;
    if (this.state.level < reqLvl) { audio.playError(); this.cb.onToast?.(`🔒 Unlocks at Level ${reqLvl}!`, 'error'); return; }
    if (this.state.coins < cost) { audio.playError(); this.cb.onToast?.(`Need $${cost}`, 'error'); return; }
    this.state.coins -= cost;
    this.state.wateringLevel += 1;
    audio.playLevelUp();
    this.cb.onToast?.(this.state.wateringLevel === 2 ? '💧 Faster Growth (1.6×) Unlocked!' : '💧 Auto-Water New Seeds Unlocked!', 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  unlockZone(zoneId) {
    if (this.state.unlockedZones.includes(zoneId)) return;
    const z = ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    if (this.state.level < z.unlockLevel) {
      audio.playError();
      this.cb.onToast?.(`🔒 ${z.name} unlocks at Level ${z.unlockLevel}!`, 'error');
      return;
    }
    if (this.state.coins < z.cost) { audio.playError(); this.cb.onToast?.(`Need $${z.cost}`, 'error'); return; }
    this.state.coins -= z.cost;
    this.state.unlockedZones.push(zoneId);
    this._addXP(38);
    audio.playLevelUp();
    for (let gz = z.gz0; gz < z.gz0 + z.rows; gz++) {
      for (let gx = z.gx0; gx < z.gx0 + z.cols; gx++) {
        const entry = this.plotMeshes.get(`${gx},${gz}`);
        if (entry) {
          entry.frame.material.color.setHex(0x8f6239);
          entry.soilMat.map = this.drySoilTex;
          entry.soilMat.color.setHex(0xffffff);
          entry.soilMat.needsUpdate = true;
        }
      }
    }
    const sign = this.lockedOverlays.get(zoneId);
    if (sign) { sign.el.remove(); this.lockedOverlays.delete(zoneId); }
    this.cb.onToast?.(`Unlocked ${z.name}! (+9 farm plots)`, 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  claimGift() {
    if (!this.state.giftReady) return;
    this.state.giftReady = false;
    this.state.coins += 90;
    this._addXP(24);
    audio.playCoin();
    this.cb.onToast?.('🎁 Daily Farm Gift: +$90 & +24 XP!', 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  sellGood(goodId, qty = 1) {
    const have = this.state.inventory[goodId] || 0;
    const def = GOODS[goodId];
    if (!def || have < qty) return;
    this.state.inventory[goodId] -= qty;
    const earn = def.sell * qty;
    this.state.coins += earn;
    audio.playCoin();
    this.cb.onToast?.(`Sold ${qty}× ${def.emoji} for $${earn}!`, 'success');
    this.cb.onUpdate?.(this.state, this._getUIExtras());
  }

  _addXP(amount) {
    this.state.xp += amount;
    let leveled = false;
    while (this.state.xp >= xpForLevel(this.state.level)) {
      this.state.xp -= xpForLevel(this.state.level);
      this.state.level += 1;
      leveled = true;
      const bonus = 80 + this.state.level * 30;
      this.state.coins += bonus;
      const unlocked = getUnlocksAtLevel(this.state.level);
      audio.playLevelUp();
      const extra = unlocked.length ? ` · Unlocked: ${unlocked.join(', ')}` : '';
      this.cb.onLevelUp?.(this.state.level, bonus, unlocked);
      this.cb.onToast?.(`🎉 Level ${this.state.level}! +$${bonus}${extra}`, 'success');
    }
    if (leveled) {
      this._refreshLockSigns();
      this.cb.onBuildDockRefresh?.();
    }
  }

  setSeed(id) {
    const def = CROPS[id];
    if (!def) return;
    if (this.state.level < def.unlockLevel) {
      audio.playError();
      this.cb.onToast?.(`🔒 ${def.name} unlocks at Level ${def.unlockLevel}!`, 'error');
      return false;
    }
    this.selectedSeed = id;
    audio.playClick();
    return true;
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
    el.className = 'float-pop';
    el.textContent = text;
    el.style.color = color;
    this.overlaysEl.appendChild(el);
    this.floats.push({ el, pos: new THREE.Vector3(x, y, z), life: 0, max: 1.5 });
  }

  _saveState() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
  }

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
      // Level 1 starter: ONLY Wheat planted on Front Field!
      const starters = [
        { gx: 0, gz: 0, crop: 'wheat', progress: 1, stage: 4, watered: true },
        { gx: 1, gz: 0, crop: 'wheat', progress: 0.72, stage: 3, watered: true },
        { gx: 2, gz: 0, crop: 'wheat', progress: 0.35, stage: 2, watered: false },
      ];
      for (let gz = 0; gz < GRID_ROWS; gz++) {
        for (let gx = 0; gx < GRID_COLS; gx++) {
          const st = starters.find((s) => s.gx === gx && s.gz === gz);
          this.state.plots.push(st || { gx, gz, crop: null, progress: 0, watered: false, stage: 0 });
        }
      }
    }
    if (!this.state.orders || this.state.orders.length === 0) {
      this.state.orders = [
        generateTruckOrder(this.state.level),
        generateTruckOrder(this.state.level),
        generateTruckOrder(this.state.level),
      ];
    }
    if (!this.state.machines) this.state.machines = {};
  }

  resetFarm() { localStorage.removeItem(SAVE_KEY); window.location.reload(); }
  saveNow() { this._saveState(); audio.playCoin(); this.cb.onToast?.('Farm saved! 💾', 'success'); }

  _projectToScreen(vec3) {
    const v = vec3.clone().project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z >= -1 && v.z <= 1,
    };
  }

  _updateDeliveries(dt) {
    const truck = this.world.truck;
    const bike = this.world.bike;

    // Small Farm Pickup Truck Delivery Animation!
    if (this.truckAnim.phase === 'leaving') {
      truck.position.x += dt * 16;
      truck.userData.wheels.forEach((w) => (w.rotation.z -= dt * 10));
      this.dustTimer += dt;
      if (this.dustTimer > 0.14) {
        this.dustTimer = 0;
        this._spawnParticles(truck.position.x - 1.9, 0.35, truck.position.z, 0xd8c3a0, 2);
      }
      if (truck.position.x > 46) {
        this.truckAnim.phase = 'away';
        this.truckAnim.waitTimer = 1.6;
        truck.position.x = -46;
        if (truck.userData.cargo) truck.userData.cargo.visible = false;
      }
    } else if (this.truckAnim.phase === 'away') {
      this.truckAnim.waitTimer -= dt;
      if (this.truckAnim.waitTimer <= 0) this.truckAnim.phase = 'returning';
    } else if (this.truckAnim.phase === 'returning') {
      truck.position.x += dt * 16;
      truck.userData.wheels.forEach((w) => (w.rotation.z -= dt * 10));
      if (truck.position.x >= 6.2) {
        truck.position.x = 6.2;
        this.truckAnim.phase = 'parked';
        const ord = this.truckAnim.pendingOrder;
        this.truckAnim.pendingOrder = null;
        if (ord) {
          this.state.coins += ord.reward;
          this.state.stats.truckDone += 1;
          this._addXP(ord.xp);
          audio.playCoin();
          this._spawnFloat(6.2, 3.0, 17.0, `+$${ord.reward} Truck!`, '#4ade80');
          this.cb.onToast?.(`💰 Truck returned! +$${ord.reward} & +${ord.xp}XP`, 'success');
        }
        this.cb.onUpdate?.(this.state, this._getUIExtras());
      }
    }

    // Online Order Delivery Boy on Bike Animation!
    if (this.bikeAnim.phase === 'waiting_spawn') {
      this.bikeAnim.timer -= dt;
      if (this.bikeAnim.timer <= 0) {
        this.state.onlineOrder = generateOnlineOrder(this.state.level);
        bike.visible = true;
        bike.position.set(-42, 0.05, 18.8);
        this.bikeAnim.phase = 'arriving';
        audio.playBikeBell();
        this.cb.onToast?.(`🛵 Online rider ${this.state.onlineOrder.customer} is arriving!`, 'info');
      }
    } else if (this.bikeAnim.phase === 'arriving') {
      bike.position.x += dt * 15;
      bike.userData.wheels.forEach((w) => (w.rotation.z -= dt * 14));
      if (bike.position.x >= -1.8) {
        bike.position.x = -1.8;
        this.bikeAnim.phase = 'parked';
        this.cb.onUpdate?.(this.state, this._getUIExtras());
      }
    } else if (this.bikeAnim.phase === 'leaving') {
      bike.position.x += dt * 19;
      bike.userData.wheels.forEach((w) => (w.rotation.z -= dt * 16));
      if (bike.position.x > 46) {
        bike.visible = false;
        this.bikeAnim.phase = 'waiting_spawn';
        this.bikeAnim.timer = 14;
      }
    }

    // Update 3D floating Truck & Bike bubbles
    const tb = this._projectToScreen(new THREE.Vector3(truck.position.x, 2.75, truck.position.z));
    this.truckBadge.style.left = `${tb.x}px`;
    this.truckBadge.style.top = `${tb.y}px`;
    this.truckBadge.style.display = tb.visible && this.truckAnim.phase === 'parked' ? 'flex' : 'none';
    const readyTruckCount = this.state.orders.filter((o) =>
      Object.entries(o.needs).every(([k, q]) => (this.state.inventory[k] || 0) >= q)
    ).length;
    this.truckBadge.innerHTML = readyTruckCount > 0 ? `🚚 ${readyTruckCount} Ready!` : '🚚 Orders';

    if (this.bikeAnim.phase === 'parked' && this.state.onlineOrder) {
      const bb = this._projectToScreen(new THREE.Vector3(bike.position.x, 2.8 + Math.sin(this.elapsed * 4.5) * 0.14, bike.position.z));
      const ord = this.state.onlineOrder;
      const [gk, gq] = Object.entries(ord.needs)[0];
      const ok = (this.state.inventory[gk] || 0) >= gq;
      this.bikeBadge.innerHTML = `🛵 ${GOODS[gk]?.emoji || ''} ${gq} · $${ord.reward}`;
      this.bikeBadge.classList.remove('hidden');
      this.bikeBadge.classList.toggle('ready', ok);
      this.bikeBadge.style.left = `${bb.x}px`;
      this.bikeBadge.style.top = `${bb.y}px`;
      this.bikeBadge.style.display = bb.visible ? 'flex' : 'none';
    } else {
      this.bikeBadge.classList.add('hidden');
    }
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.elapsed += dt;

    if (this.world.windmill?.userData.rotor) this.world.windmill.userData.rotor.rotation.z -= dt * 0.65;
    for (const c of this.world.clouds) {
      c.g.position.x += dt * c.speed;
      if (c.g.position.x > 55) c.g.position.x = -55;
    }

    // Farmhouse chimney smoke
    this.smokeTimer += dt;
    if (this.smokeTimer > 0.78) {
      this.smokeTimer = 0;
      const [sx, sy, sz] = this.world.smokePos;
      const sm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 7), new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42 }));
      sm.position.set(sx, sy, sz);
      this.scene.add(sm);
      this.particles.push({ m: sm, vx: 0.45, vy: 1.4, vz: 0.1, life: 0, max: 2.2, smoke: true });
    }

    // Grow crops
    const speedMult = this.state.wateringLevel >= 2 ? 1.6 : 1.0;
    let badgeDirty = false;
    for (const p of this.state.plots) {
      if (!p.crop) continue;
      const def = CROPS[p.crop];
      if (!def) continue;
      if (p.progress < 1) {
        p.progress = Math.min(1, p.progress + (dt / def.growTime) * (p.watered ? 1 : 0.25) * speedMult);
        const ns = p.progress >= 1 ? 4 : p.progress >= 0.62 ? 3 : p.progress >= 0.3 ? 2 : 1;
        if (ns !== p.stage) { p.stage = ns; this._renderCropStage(p); if (ns === 4) badgeDirty = true; }
      }
      const cm = this.cropMeshes.get(`${p.gx},${p.gz}`);
      if (cm) {
        if (cm.userData.popT !== undefined && cm.userData.popT < 1) {
          cm.userData.popT = Math.min(1, cm.userData.popT + dt * 3.4);
          const t = cm.userData.popT;
          cm.scale.set(1, Math.max(0.05, 1 + 1.4 * Math.pow(t - 1, 3) + 0.7 * Math.pow(t - 1, 2)), 1);
        }
        if (p.progress >= 1) cm.rotation.z = Math.sin(this.elapsed * 3.2 + p.gx) * 0.04;
      }
    }

    // Crafting machines progress
    for (const [id, def] of Object.entries(MACHINES)) {
      const ms = this.state.machines[id];
      if (ms?.owned && ms.busy) {
        ms.progress += dt / def.craftTime;
        if (ms.progress >= 1) {
          ms.busy = false; ms.progress = 0; ms.ready += 1;
          badgeDirty = true;
          this.cb.onToast?.(`${def.outputEmoji} ${def.outputName} is ready!`, 'success');
        }
      }
      const info = this.machineBadges.get(id);
      if (info && ms?.ready > 0) {
        const s = this._projectToScreen(new THREE.Vector3(info.pos.x, info.pos.y + Math.sin(this.elapsed * 3.5) * 0.14, info.pos.z));
        info.el.innerHTML = `${def.outputEmoji} ×${ms.ready}`;
        info.el.classList.remove('hidden');
        info.el.style.left = `${s.x}px`; info.el.style.top = `${s.y}px`;
        info.el.style.display = s.visible ? 'flex' : 'none';
      } else if (info) info.el.classList.add('hidden');
    }

    // Animals
    for (const [type, def] of Object.entries(ANIMALS)) {
      const count = this.state.animals[type] || 0;
      if (count <= 0) continue;
      this.state.animalTimers[type] = (this.state.animalTimers[type] || 0) + dt * (1 + (count - 1) * 0.4);
      if (this.state.animalTimers[type] >= def.interval) {
        this.state.animalTimers[type] -= def.interval;
        if ((this.state.animalReady[type] || 0) < count * 2) {
          this.state.animalReady[type] = (this.state.animalReady[type] || 0) + 1;
          badgeDirty = true;
        }
      }
    }
    for (const a of this.animalAgents) {
      if (!a.mesh) continue;
      const p = ANIMALS[a.type].pasture;
      const dx = a.tx - a.mesh.position.x; const dz = a.tz - a.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        a.wait -= dt;
        if (a.wait <= 0) {
          a.tx = p.x + (Math.random() - 0.5) * (p.w - 2.0);
          a.tz = p.z + (Math.random() - 0.5) * (p.d - 2.0);
          a.wait = 1.5 + Math.random() * 3.0;
        }
      } else {
        a.mesh.position.x += (dx / dist) * a.speed * dt;
        a.mesh.position.z += (dz / dist) * a.speed * dt;
        a.mesh.rotation.y = Math.atan2(dx, dz);
        a.hop += dt * 7;
        a.mesh.position.y = 0.02 + Math.abs(Math.sin(a.hop)) * 0.06;
      }
    }

    // 3D crop & animal badges
    for (const p of this.state.plots) {
      const k = `${p.gx},${p.gz}`;
      const b = this.plotBadges.get(k);
      if (p.crop && p.progress >= 1) {
        let el = b;
        if (!el) {
          el = document.createElement('button');
          el.className = 'world-badge ready-badge';
          el.addEventListener('click', (e) => { e.stopPropagation(); this._harvestPlot(p, plotToWorld(p.gx, p.gz)); });
          this.overlaysEl.appendChild(el);
          this.plotBadges.set(k, el);
        }
        el.textContent = CROPS[p.crop].emoji;
        const pos = plotToWorld(p.gx, p.gz);
        const s = this._projectToScreen(new THREE.Vector3(pos.x, 1.9 + Math.sin(this.elapsed * 4 + p.gx) * 0.14, pos.z));
        el.style.left = `${s.x}px`; el.style.top = `${s.y}px`;
        el.style.display = s.visible ? 'flex' : 'none';
      } else if (b) { b.remove(); this.plotBadges.delete(k); }
    }
    for (const [type, info] of this.animalBubbles.entries()) {
      const ready = this.state.animalReady[type] || 0;
      if (ready > 0) {
        const s = this._projectToScreen(new THREE.Vector3(info.pos.x, info.pos.y + Math.sin(this.elapsed * 3.5) * 0.15, info.pos.z));
        info.el.innerHTML = `${ANIMALS[type].produceEmoji} ×${ready}`;
        info.el.style.left = `${s.x}px`; info.el.style.top = `${s.y}px`;
        info.el.classList.remove('hidden');
        info.el.style.display = s.visible ? 'flex' : 'none';
      } else info.el.classList.add('hidden');
    }
    for (const [, sign] of this.lockedOverlays.entries()) {
      const s = this._projectToScreen(sign.pos);
      sign.el.style.left = `${s.x}px`; sign.el.style.top = `${s.y}px`;
      sign.el.style.display = s.visible ? 'flex' : 'none';
    }

    this._updateDeliveries(dt);

    // Particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      const t = pt.life / pt.max;
      if (t >= 1) { this.scene.remove(pt.m); pt.m.geometry.dispose(); pt.m.material.dispose(); this.particles.splice(i, 1); continue; }
      pt.m.position.x += pt.vx * dt; pt.m.position.y += pt.vy * dt; pt.m.position.z += pt.vz * dt;
      if (!pt.smoke) pt.vy -= 7.5 * dt;
      else pt.m.scale.setScalar(1 + t * 2.2);
      pt.m.material.opacity = (pt.smoke ? 0.36 : 0.9) * (1 - t);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life += dt;
      const t = f.life / f.max;
      if (t >= 1) { f.el.remove(); this.floats.splice(i, 1); continue; }
      const s = this._projectToScreen(f.pos.clone().add(new THREE.Vector3(0, t * 1.9, 0)));
      f.el.style.left = `${s.x}px`; f.el.style.top = `${s.y}px`;
      f.el.style.opacity = String(1 - Math.pow(t, 1.8));
    }

    this.saveTimer += dt;
    if (this.saveTimer >= 10) { this.saveTimer = 0; this._saveState(); }
    if (badgeDirty) this.cb.onUpdate?.(this.state, this._getUIExtras());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
