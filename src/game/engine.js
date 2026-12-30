import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  SAVE_KEY,
  CROPS,
  ANIMALS,
  GOODS,
  ZONES,
  GRID_COLS,
  GRID_ROWS,
  PLOT_SIZE,
  plotToWorld,
  getZoneForPlot,
  generateOrder,
  xpForLevel,
} from './constants.js';
import {
  buildCozyWorld,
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

    this.tool = 'smart'; // 'smart' | 'water' | 'harvest' | 'plant'
    this.selectedSeed = 'wheat';
    this.elapsed = 0;
    this.lastFrame = performance.now();
    this.saveTimer = 0;
    this.smokeTimer = 0;
    this.pointerDown = false;
    this.pointerMoved = false;
    this.downPos = { x: 0, y: 0 };

    // Persistent game state
    this.state = {
      coins: 280,
      xp: 0,
      level: 1,
      wateringLevel: 1, // Level 2 = 1.6x faster growth & auto-bonus water!
      unlockedZones: [0, 1],
      inventory: { wheat: 2, carrot: 0, corn: 0, tomato: 0, pumpkin: 0, egg: 1, wool: 0, truffle: 0, milk: 0 },
      plots: [], // { gx, gz, crop, progress (0..1), watered, stage }
      animals: { chicken: 2, sheep: 0, pig: 0, cow: 1 },
      animalTimers: { chicken: 6, sheep: 0, pig: 0, cow: 10 },
      animalReady: { chicken: 0, sheep: 0, pig: 0, cow: 0 },
      orders: [],
      stats: { harvested: 0, ordersDone: 0 },
    };

    // Scene registries
    this.plotMeshes = new Map();
    this.cropMeshes = new Map();
    this.plotBadges = new Map();
    this.lockedOverlays = new Map();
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
    this._syncAnimals();
    this._initInteraction();

    this.cb.onUpdate?.(this.state);

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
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
    this.scene.fog = new THREE.FogExp2(0xd6ecfa, 0.009);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 240);
    this.camera.position.set(16, 19, 25);
  }

  _initSkyAndLights() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(140, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(0x4ea3e3) },
          hor: { value: new THREE.Color(0xe6f4fb) },
        },
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform vec3 top,hor; varying vec3 vD; void main(){ float h=clamp(vD.y,0.,1.); gl_FragColor=vec4(mix(hor,top,pow(h,0.55)),1.); }`,
      })
    );
    this.scene.add(sky);

    const hemi = new THREE.HemisphereLight(0xdff3ff, 0x6f994a, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff4d6, 2.15);
    sun.position.set(22, 34, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const d = 28;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
    sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 5; sun.shadow.camera.far = 90;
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
    this.controls.target.set(0, 0.3, -1);
    this.controls.minDistance = 10;
    this.controls.maxDistance = 52;
    this.controls.maxPolarAngle = Math.PI * 0.44;
    this.controls.minPolarAngle = Math.PI * 0.16;
    this.controls.update();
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

        // Raised cozy timber bed frame + furrow soil top
        const bed = new THREE.Group();
        bed.position.set(pos.x, 0, pos.z);

        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(PLOT_SIZE, 0.16, PLOT_SIZE),
          new THREE.MeshStandardMaterial({ color: unlocked ? 0x8f6239 : 0x6b8f55, roughness: 0.9 })
        );
        frame.position.y = 0.08;
        frame.receiveShadow = true;
        frame.castShadow = true;
        bed.add(frame);

        const soilMat = new THREE.MeshStandardMaterial({
          map: unlocked ? (pData.watered ? this.wetSoilTex : this.drySoilTex) : null,
          roughness: pData.watered ? 0.55 : 0.95,
          color: unlocked ? 0xffffff : 0x5c9648,
        });
        const soil = new THREE.Mesh(new THREE.PlaneGeometry(PLOT_SIZE - 0.18, PLOT_SIZE - 0.18), soilMat);
        soil.rotation.x = -Math.PI / 2;
        soil.position.y = 0.175;
        soil.receiveShadow = true;
        soil.userData = { kind: 'plot', gx, gz, zoneId: zone.id };
        bed.add(soil);
        this.pickables.push(soil);

        this.plotsGroup.add(bed);
        this.plotMeshes.set(key, { bed, frame, soil, soilMat, zoneId: zone.id });

        if (pData.crop && unlocked) {
          this._renderCropStage(pData);
        }
      }
    }
  }

  _initLockedSigns() {
    for (const z of ZONES) {
      if (this.state.unlockedZones.includes(z.id)) continue;
      const p1 = plotToWorld(z.gx0, z.gz0);
      const p2 = plotToWorld(z.gx0 + z.cols - 1, z.gz0 + z.rows - 1);
      const cx = (p1.x + p2.x) / 2;
      const cz = (p1.z + p2.z) / 2;

      const el = document.createElement('button');
      el.className = 'world-badge lock-badge';
      el.innerHTML = `🔓 ${z.name}<br><span>$${z.cost}</span>`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.unlockZone(z.id);
      });
      this.overlaysEl.appendChild(el);
      this.lockedOverlays.set(z.id, { el, pos: new THREE.Vector3(cx, 1.35, cz) });
    }
  }

  _renderCropStage(pData) {
    const key = `${pData.gx},${pData.gz}`;
    const existing = this.cropMeshes.get(key);
    if (existing) {
      this.plotsGroup.remove(existing);
      this.cropMeshes.delete(key);
    }
    if (!pData.crop) return;

    const stage = Math.max(1, Math.min(4, pData.stage || 1));
    spawnCropModel(pData.crop, stage).then((mesh) => {
      // Ensure crop wasn't harvested while loading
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
    for (const a of this.animalAgents) this.scene.remove(a.mesh);
    this.animalAgents = [];

    for (const [type, def] of Object.entries(ANIMALS)) {
      const count = this.state.animals[type] || 0;
      const p = def.pasture;

      // Ensure produce collect bubble exists for unlocked animal types
      if (count > 0 && !this.animalBubbles.has(type)) {
        const el = document.createElement('button');
        el.className = 'world-badge produce-badge hidden';
        el.innerHTML = `${def.produceEmoji} Collect`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.collectAnimal(type);
        });
        this.overlaysEl.appendChild(el);
        this.animalBubbles.set(type, { el, pos: new THREE.Vector3(p.x, 2.35, p.z) });
      }

      for (let i = 0; i < count; i++) {
        const ax = p.x + (Math.random() - 0.5) * (p.w - 2.0);
        const az = p.z + (Math.random() - 0.5) * (p.d - 2.0);
        const agent = {
          type, mesh: null,
          tx: ax, tz: az, wait: 1 + Math.random() * 2,
          hop: Math.random() * Math.PI * 2,
          speed: type === 'chicken' ? 1.15 : 0.65,
        };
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

  _initInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    const updatePtr = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    const getPlotHit = () => {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickables, false);
      return hits.length ? hits[0].object.userData : null;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      updatePtr(e);
      if (this.pointerDown && Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) > 8) {
        this.pointerMoved = true;
      }
      const hit = getPlotHit();
      if (hit && this.state.unlockedZones.includes(hit.zoneId)) {
        const pos = plotToWorld(hit.gx, hit.gz);
        this.hoverRing.position.set(pos.x, 0.24, pos.z);
        this.hoverRing.visible = true;
      } else {
        this.hoverRing.visible = false;
      }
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
        const hit = getPlotHit();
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
    if (!this.state.unlockedZones.includes(zone.id)) {
      this.unlockZone(zone.id);
      return;
    }
    const pData = this.state.plots.find((p) => p.gx === gx && p.gz === gz);
    if (!pData) return;
    const pos = plotToWorld(gx, gz);

    // Harvest if ripe!
    if (pData.crop && pData.progress >= 1) {
      this._harvestPlot(pData, pos);
      return;
    }

    // Water if growing & dry!
    if (pData.crop && !pData.watered && (this.tool === 'smart' || this.tool === 'water')) {
      pData.watered = true;
      this._updatePlotSoilVisual(pData);
      audio.playWater();
      this._spawnParticles(pos.x, 0.55, pos.z, 0x38bdf8, 8);
      this._spawnFloat(pos.x, 1.5, pos.z, '💧 Watered!', '#7dd3fc');
      this.cb.onUpdate?.(this.state);
      return;
    }

    // Plant if empty!
    if (!pData.crop && (this.tool === 'smart' || this.tool === 'plant')) {
      const def = CROPS[this.selectedSeed];
      if (!def) return;
      if (this.state.coins < def.seedCost) {
        audio.playError();
        this.cb.onToast?.(`Need $${def.seedCost} for ${def.name}`, 'error');
        return;
      }
      this.state.coins -= def.seedCost;
      pData.crop = def.id;
      pData.progress = 0;
      pData.stage = 1;
      pData.watered = this.state.wateringLevel >= 3; // Auto-moist upgrade!
      this._updatePlotSoilVisual(pData);
      this._renderCropStage(pData);
      audio.playPlant();
      this._spawnParticles(pos.x, 0.4, pos.z, 0xb08454, 6);
      this._spawnFloat(pos.x, 1.4, pos.z, `-$${def.seedCost}`, '#fef08a');
      this.cb.onUpdate?.(this.state);
    } else if (pData.crop && pData.progress < 1) {
      const pct = Math.round(pData.progress * 100);
      this._spawnFloat(pos.x, 1.5, pos.z, pData.watered ? `${pct}% growing…` : '💧 Needs water!', '#e2e8f0');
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
    if (prev) {
      this.plotsGroup.remove(prev);
      this.cropMeshes.delete(key);
    }
    pData.crop = null;
    pData.progress = 0;
    pData.stage = 0;
    pData.watered = false;
    this._updatePlotSoilVisual(pData);

    audio.playHarvest();
    this._spawnParticles(pos.x, 0.9, pos.z, 0xfacc15, 10);
    this._spawnFloat(pos.x, 1.9, pos.z, `+1 ${def.emoji} ${def.name}`, '#fde047');
    this.cb.onUpdate?.(this.state);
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
    if (n > 0) {
      audio.playWater();
      this.cb.onToast?.(`Watered ${n} plot${n > 1 ? 's' : ''}! 💧`, 'success');
      this.cb.onUpdate?.(this.state);
    } else {
      this.cb.onToast?.('All planted crops are already watered!', 'info');
    }
  }

  harvestAll() {
    let n = 0;
    for (const p of this.state.plots) {
      if (p.crop && p.progress >= 1) {
        this._harvestPlot(p, plotToWorld(p.gx, p.gz));
        n++;
      }
    }
    if (n === 0) this.cb.onToast?.('No crops ready to harvest yet!', 'info');
  }

  collectAnimal(type) {
    const def = ANIMALS[type];
    const ready = this.state.animalReady[type] || 0;
    if (!def || ready <= 0) return;
    this.state.inventory[def.produce] = (this.state.inventory[def.produce] || 0) + ready;
    this.state.animalReady[type] = 0;
    this._addXP(def.xp * ready);
    audio.playAnimal();
    const p = def.pasture;
    this._spawnParticles(p.x, 1.4, p.z, 0xfef08a, 10);
    this._spawnFloat(p.x, 2.5, p.z, `+${ready} ${def.produceEmoji} ${def.produceName}`, '#fef08a');
    this.cb.onUpdate?.(this.state);
  }

  buyAnimal(type) {
    const def = ANIMALS[type];
    if (!def) return;
    const count = this.state.animals[type] || 0;
    if (count >= def.maxCount) {
      audio.playError();
      this.cb.onToast?.(`Max ${def.maxCount} ${def.name}s in pasture!`, 'error');
      return;
    }
    if (this.state.coins < def.cost) {
      audio.playError();
      this.cb.onToast?.(`Need $${def.cost}`, 'error');
      return;
    }
    this.state.coins -= def.cost;
    this.state.animals[type] = count + 1;
    audio.playAnimal();
    this._syncAnimals();
    this.cb.onToast?.(`Welcome new ${def.emoji} ${def.name}!`, 'success');
    this.cb.onUpdate?.(this.state);
  }

  upgradeWatering() {
    if (this.state.wateringLevel >= 3) return;
    const cost = this.state.wateringLevel === 1 ? 260 : 580;
    if (this.state.coins < cost) {
      audio.playError();
      this.cb.onToast?.(`Need $${cost}`, 'error');
      return;
    }
    this.state.coins -= cost;
    this.state.wateringLevel += 1;
    audio.playLevelUp();
    this.cb.onToast?.(
      this.state.wateringLevel === 2
        ? 'Super Watering Can! Crops grow 1.6× faster!'
        : 'Auto-Irrigator Unlocked! New seeds start watered!',
      'success'
    );
    this.cb.onUpdate?.(this.state);
  }

  unlockZone(zoneId) {
    if (this.state.unlockedZones.includes(zoneId)) return;
    const z = ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    if (this.state.coins < z.cost) {
      audio.playError();
      this.cb.onToast?.(`Need $${z.cost} to unlock ${z.name}`, 'error');
      return;
    }
    this.state.coins -= z.cost;
    this.state.unlockedZones.push(zoneId);
    this._addXP(40);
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
    if (sign) {
      sign.el.remove();
      this.lockedOverlays.delete(zoneId);
    }
    this.cb.onToast?.(`Unlocked ${z.name}! (+9 farm plots)`, 'success');
    this.cb.onUpdate?.(this.state);
  }

  sellGood(goodId, qty = 1) {
    const have = this.state.inventory[goodId] || 0;
    const def = GOODS[goodId];
    if (!def || have < qty) return;
    this.state.inventory[goodId] -= qty;
    const earn = def.sell * qty;
    this.state.coins += earn;
    audio.playCoin();
    this.cb.onToast?.(`Sold ${qty}× ${def.emoji} ${def.name} for $${earn}!`, 'success');
    this.cb.onUpdate?.(this.state);
  }

  completeOrder(orderId) {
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
    for (const [k, q] of Object.entries(order.needs)) {
      this.state.inventory[k] -= q;
    }
    this.state.coins += order.reward;
    this.state.stats.ordersDone += 1;
    this._addXP(order.xp);
    this.state.orders[idx] = generateOrder(this.state.level);
    audio.playCoin();
    this._spawnFloat(0, 3.2, 13.5, `+$${order.reward} Order!`, '#4ade80');
    this.cb.onToast?.(`${order.icon} ${order.title} delivered! +$${order.reward}`, 'success');
    this.cb.onUpdate?.(this.state);
  }

  _addXP(amount) {
    this.state.xp += amount;
    while (this.state.xp >= xpForLevel(this.state.level)) {
      this.state.xp -= xpForLevel(this.state.level);
      this.state.level += 1;
      const bonus = 100 + this.state.level * 40;
      this.state.coins += bonus;
      audio.playLevelUp();
      this.cb.onToast?.(`🎉 Level ${this.state.level}! Bonus +$${bonus}`, 'success');
    }
  }

  setSeed(id) { this.selectedSeed = id; audio.playClick(); }
  setTool(t) { this.tool = t; audio.playClick(); }

  _spawnParticles(x, y, z, color, count = 8) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), mat.clone());
      m.position.set(x + (Math.random() - 0.5) * 1.4, y, z + (Math.random() - 0.5) * 1.4);
      this.scene.add(m);
      this.particles.push({
        m,
        vx: (Math.random() - 0.5) * 2.8,
        vy: 2.2 + Math.random() * 2.4,
        vz: (Math.random() - 0.5) * 2.8,
        life: 0, max: 0.55 + Math.random() * 0.25,
      });
    }
  }

  _spawnFloat(x, y, z, text, color = '#fff') {
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.textContent = text;
    el.style.color = color;
    this.overlaysEl.appendChild(el);
    this.floats.push({ el, pos: new THREE.Vector3(x, y, z), life: 0, max: 1.35 });
  }

  _saveState() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore quota
    }
  }

  _loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d.coins === 'number') {
          Object.assign(this.state, d);
        }
      }
    } catch {
      // fallback fresh state
    }

    // Seed cozy starter farm if brand new!
    if (!this.state.plots || this.state.plots.length === 0) {
      this.state.plots = [];
      const starters = [
        { gx: 0, gz: 0, crop: 'wheat', progress: 1, stage: 4, watered: true },
        { gx: 1, gz: 0, crop: 'wheat', progress: 0.72, stage: 3, watered: true },
        { gx: 2, gz: 0, crop: 'carrot', progress: 0.45, stage: 2, watered: false },
        { gx: 3, gz: 0, crop: 'corn', progress: 0.85, stage: 3, watered: true },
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
        generateOrder(this.state.level),
        generateOrder(this.state.level),
        generateOrder(this.state.level),
      ];
    }
  }

  resetFarm() {
    localStorage.removeItem(SAVE_KEY);
    window.location.reload();
  }

  saveNow() {
    this._saveState();
    audio.playCoin();
    this.cb.onToast?.('Farm saved! 💾', 'success');
  }

  _projectToScreen(vec3) {
    const v = vec3.clone().project(this.camera);
    const visible = v.z >= -1 && v.z <= 1;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible,
    };
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.elapsed += dt;

    // Spin windmill & drift clouds
    if (this.world.windmill?.userData.rotor) {
      this.world.windmill.userData.rotor.rotation.z -= dt * 0.65;
    }
    for (const c of this.world.clouds) {
      c.g.position.x += dt * c.speed;
      if (c.g.position.x > 55) c.g.position.x = -55;
    }

    // Gentle farmhouse chimney smoke puff
    this.smokeTimer += dt;
    if (this.smokeTimer > 0.75) {
      this.smokeTimer = 0;
      const [sx, sy, sz] = this.world.smokePos;
      const sm = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 7, 7),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42 })
      );
      sm.position.set(sx, sy, sz);
      this.scene.add(sm);
      this.particles.push({ m: sm, vx: 0.45, vy: 1.4, vz: 0.1, life: 0, max: 2.2, smoke: true });
    }

    // Grow crops (watered grows fast; dry grows slowly so cozy never punishes!)
    const speedMult = this.state.wateringLevel >= 2 ? 1.6 : 1.0;
    let changedBadge = false;
    for (const p of this.state.plots) {
      if (!p.crop) continue;
      const def = CROPS[p.crop];
      if (!def) continue;
      const rate = (p.watered ? 1.0 : 0.25) * speedMult;
      if (p.progress < 1) {
        p.progress = Math.min(1, p.progress + (dt / def.growTime) * rate);
        const newStage = p.progress >= 1 ? 4 : p.progress >= 0.62 ? 3 : p.progress >= 0.3 ? 2 : 1;
        if (newStage !== p.stage) {
          p.stage = newStage;
          this._renderCropStage(p);
          if (newStage === 4) changedBadge = true;
        }
      }
      // Subtle sway / ripe pop bounce on crops
      const cm = this.cropMeshes.get(`${p.gx},${p.gz}`);
      if (cm) {
        if (cm.userData.popT !== undefined && cm.userData.popT < 1) {
          cm.userData.popT = Math.min(1, cm.userData.popT + dt * 3.4);
          const t = cm.userData.popT;
          cm.scale.set(1, Math.max(0.05, 1 + 1.4 * Math.pow(t - 1, 3) + 0.7 * Math.pow(t - 1, 2)), 1);
        }
        if (p.progress >= 1) {
          cm.rotation.z = Math.sin(this.elapsed * 3.2 + p.gx) * 0.04;
        }
      }
    }

    // Animal wandering & produce timers
    for (const [type, def] of Object.entries(ANIMALS)) {
      const count = this.state.animals[type] || 0;
      if (count <= 0) continue;
      this.state.animalTimers[type] = (this.state.animalTimers[type] || 0) + dt * (1 + (count - 1) * 0.4);
      if (this.state.animalTimers[type] >= def.interval) {
        this.state.animalTimers[type] -= def.interval;
        if ((this.state.animalReady[type] || 0) < count * 2) {
          this.state.animalReady[type] = (this.state.animalReady[type] || 0) + 1;
          changedBadge = true;
        }
      }
    }

    for (const a of this.animalAgents) {
      if (!a.mesh) continue;
      const def = ANIMALS[a.type];
      const p = def.pasture;
      const dx = a.tx - a.mesh.position.x;
      const dz = a.tz - a.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25) {
        a.wait -= dt;
        if (a.wait <= 0) {
          a.tx = p.x + (Math.random() - 0.5) * (p.w - 2.0);
          a.tz = p.z + (Math.random() - 0.5) * (p.d - 2.0);
          a.wait = 1.5 + Math.random() * 3.2;
        }
      } else {
        a.mesh.position.x += (dx / dist) * a.speed * dt;
        a.mesh.position.z += (dz / dist) * a.speed * dt;
        a.mesh.rotation.y = Math.atan2(dx, dz);
        a.hop += dt * 7;
        a.mesh.position.y = 0.02 + Math.abs(Math.sin(a.hop)) * 0.06;
      }
    }

    // Update 3D-projected harvest-ready crop badges & animal produce bubbles
    for (const p of this.state.plots) {
      const k = `${p.gx},${p.gz}`;
      const b = this.plotBadges.get(k);
      if (p.crop && p.progress >= 1) {
        let el = b;
        if (!el) {
          el = document.createElement('button');
          el.className = 'world-badge ready-badge';
          el.textContent = CROPS[p.crop].emoji;
          el.addEventListener('click', (e) => { e.stopPropagation(); this._harvestPlot(p, plotToWorld(p.gx, p.gz)); });
          this.overlaysEl.appendChild(el);
          this.plotBadges.set(k, el);
        }
        el.textContent = CROPS[p.crop].emoji;
        const pos = plotToWorld(p.gx, p.gz);
        const s = this._projectToScreen(new THREE.Vector3(pos.x, 1.9 + Math.sin(this.elapsed * 4 + p.gx) * 0.14, pos.z));
        el.style.left = `${s.x}px`; el.style.top = `${s.y}px`;
        el.style.display = s.visible ? 'flex' : 'none';
      } else if (b) {
        b.remove(); this.plotBadges.delete(k);
      }
    }

    for (const [type, info] of this.animalBubbles.entries()) {
      const ready = this.state.animalReady[type] || 0;
      const def = ANIMALS[type];
      if (ready > 0) {
        const s = this._projectToScreen(new THREE.Vector3(info.pos.x, info.pos.y + Math.sin(this.elapsed * 3.5) * 0.15, info.pos.z));
        info.el.innerHTML = `${def.produceEmoji} ×${ready}`;
        info.el.style.left = `${s.x}px`; info.el.style.top = `${s.y}px`;
        info.el.classList.remove('hidden');
        info.el.style.display = s.visible ? 'flex' : 'none';
      } else {
        info.el.classList.add('hidden');
      }
    }

    for (const [, sign] of this.lockedOverlays.entries()) {
      const s = this._projectToScreen(sign.pos);
      sign.el.style.left = `${s.x}px`; sign.el.style.top = `${s.y}px`;
      sign.el.style.display = s.visible ? 'flex' : 'none';
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      const t = pt.life / pt.max;
      if (t >= 1) { this.scene.remove(pt.m); pt.m.geometry.dispose(); pt.m.material.dispose(); this.particles.splice(i, 1); continue; }
      pt.m.position.x += pt.vx * dt;
      pt.m.position.y += pt.vy * dt;
      pt.m.position.z += pt.vz * dt;
      if (!pt.smoke) pt.vy -= 7.5 * dt;
      else pt.m.scale.setScalar(1 + t * 2.2);
      pt.m.material.opacity = (pt.smoke ? 0.36 : 0.9) * (1 - t);
    }

    // Floats
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life += dt;
      const t = f.life / f.max;
      if (t >= 1) { f.el.remove(); this.floats.splice(i, 1); continue; }
      const s = this._projectToScreen(f.pos.clone().add(new THREE.Vector3(0, t * 1.8, 0)));
      f.el.style.left = `${s.x}px`; f.el.style.top = `${s.y}px`;
      f.el.style.opacity = String(1 - Math.pow(t, 1.8));
    }

    // Auto-save every 10s
    this.saveTimer += dt;
    if (this.saveTimer >= 10) {
      this.saveTimer = 0;
      this._saveState();
    }

    if (changedBadge) this.cb.onUpdate?.(this.state);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
