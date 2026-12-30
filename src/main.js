import {
  CROPS, CROP_ORDER, TREES, TREE_ORDER, ANIMALS, ANIMAL_ORDER, MACHINES, MACHINE_ORDER,
  GOODS, MATERIALS, ZONES, VIP_UNLOCK_LEVEL, xpForLevel, getAnimalCap, formatTimer,
} from './game/constants.js';
import { CozyFarmEngine } from './game/engine.js';
import { audio } from './game/audio.js';

const $ = (id) => document.getElementById(id);

let engine = null;
let openTab = null; // 'barn' | 'orders' | 'online' | 'vip' | 'machines' | 'machine:<id>' | 'shop' | null
let lastExtras = { barnUsed: 0, barnCap: 30, barnUpgradeCost: null, truckBusy: false, truckReturnIn: 0, bikeHere: false, bikeNextIn: 0, vipUnlocked: false, vipHere: false, vipNextIn: 0 };

function toast(msg, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`; el.textContent = msg;
  $('toast-wrap').appendChild(el);
  setTimeout(() => el.remove(), 3300);
}

function buildSeedDock() {
  const dock = $('seed-dock');
  const lvl = engine?.state.level || 1;
  dock.innerHTML = '';
  for (const id of CROP_ORDER) {
    const c = CROPS[id];
    const locked = lvl < c.unlockLevel;
    const btn = document.createElement('button');
    btn.className = `seed-btn ${locked ? 'locked' : ''} ${!locked && (engine?.selectedSeed === id || (!engine && id === 'wheat')) ? 'active' : ''}`;
    btn.dataset.id = id;
    btn.innerHTML = locked
      ? `<span class="em" style="opacity:0.45">${c.emoji}</span><span class="nm">${c.name}</span><span class="lock-txt">🔒 Lv ${c.unlockLevel}</span>`
      : `<span class="em">${c.emoji}</span><span class="nm">${c.name}</span><span class="co">$${c.seedCost} · ${formatTimer(c.growTime)}</span>`;
    btn.addEventListener('click', () => {
      audio.unlock();
      if (engine.setSeed(id)) {
        document.querySelectorAll('.seed-btn').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
        $('tip-pill').textContent = `${c.emoji} ${c.name}: $${c.seedCost} seed · ${formatTimer(c.growTime)} watered · +${c.xp} XP`;
      }
    });
    dock.appendChild(btn);
  }
}

function renderPanel(state) {
  const panel = $('side-panel');
  if (!openTab) { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');
  const body = $('panel-body');

  if (openTab === 'barn') {
    $('panel-title').textContent = `🏚️ Barn (${lastExtras.barnUsed}/${lastExtras.barnCap})`;
    const cost = lastExtras.barnUpgradeCost;
    const upgHtml = cost
      ? (() => {
          const hn = state.inventory.nail || 0;
          const hl = state.inventory.log || 0;
          const hb = state.inventory.blueprint || 0;
          const can = hn >= cost.nail && hl >= cost.log && hb >= cost.blueprint && state.coins >= cost.coins;
          return `
            <div class="card" style="border-color:#fca5a5">
              <div class="card-row">
                <div class="card-title">Barn Lv ${state.barnLevel} → Lv ${state.barnLevel + 1}</div>
                <div class="card-sub" style="color:#15803d;font-weight:800">${lastExtras.barnCap} → ${Math.min(200, lastExtras.barnCap + 20)}</div>
              </div>
              <div class="mat-row">
                <span class="mat-chip ${hn >= cost.nail ? 'ok' : ''}">🔩 ${hn}/${cost.nail}</span>
                <span class="mat-chip ${hl >= cost.log ? 'ok' : ''}">🪵 ${hl}/${cost.log}</span>
                <span class="mat-chip ${hb >= cost.blueprint ? 'ok' : ''}">🗺️ ${hb}/${cost.blueprint}</span>
                <span class="mat-chip ${state.coins >= cost.coins ? 'ok' : ''}">🪙 ${cost.coins}</span>
              </div>
              <div class="card-sub">Materials drop from VIP Orders (Lv 3+) &amp; Level-Ups (Lv 5+)!</div>
              <button class="pbtn gold" id="btn-upg-barn" ${can ? '' : 'disabled'}>Upgrade Barn</button>
            </div>
          `;
        })()
      : `<div class="card"><div class="card-title">🏆 Barn MAX Level (200 Space)</div></div>`;

    const owned = Object.entries(GOODS).filter(([id]) => (state.inventory[id] || 0) > 0);
    const listHtml = owned.length
      ? owned.map(([id, g]) => {
          const q = state.inventory[id];
          return `<div class="card"><div class="card-row"><div><div class="card-title">${g.emoji} ${g.name} <span style="color:#b45309">×${q}</span></div><div class="card-sub">Sell value: $${g.sell}</div></div><div style="display:flex;gap:5px"><button class="pbtn gold" data-sell="${id}" data-qty="1">Sell 1</button>${q > 1 ? `<button class="pbtn" data-sell="${id}" data-qty="${q}">All</button>` : ''}</div></div></div>`;
        }).join('')
      : `<div class="card"><div class="card-sub">Barn is empty. Harvest crops or craft items!</div></div>`;

    body.innerHTML = `${upgHtml}<div class="sec-lbl">Stored Items</div>${listHtml}`;
    $('btn-upg-barn')?.addEventListener('click', () => engine.upgradeBarn());
    body.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => engine.sellGood(b.dataset.sell, Number(b.dataset.qty))));
  } else if (openTab === 'orders') {
    $('panel-title').textContent = '🚚 Farm Truck Orders (3)';
    const banner = lastExtras.truckBusy
      ? `<div class="card" style="border-color:#f59e0b;background:#fefce8"><div class="card-sub" style="color:#92400e">🚚 Truck delivering! Returns in <b>${formatTimer(lastExtras.truckReturnIn)}</b></div></div>`
      : '';
    body.innerHTML =
      banner +
      state.truckSlots.map((slot, idx) => {
        if (!slot.order) {
          return `<div class="card locked-card"><div class="card-row"><div class="card-title">⏳ New Order Coming</div><span class="lock-pill">${formatTimer(slot.refreshIn)}</span></div><div class="card-sub">Completed orders refresh after 2 minutes.</div></div>`;
        }
        const o = slot.order;
        const ok = !lastExtras.truckBusy && Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q);
        const needs = Object.entries(o.needs).map(([k, q]) => `<span class="need-chip ${(state.inventory[k] || 0) >= q ? 'ok' : ''}">${GOODS[k]?.emoji || ''} ${state.inventory[k] || 0}/${q} ${GOODS[k]?.name || k}</span>`).join('');
        return `<div class="card"><div class="card-row"><div class="card-title">${o.icon} ${o.title}</div><div class="card-sub" style="color:#b45309;font-weight:800">$${o.reward} · +${o.xp}XP</div></div><div class="needs-row">${needs}</div><button class="pbtn" data-truck="${idx}" ${ok ? '' : 'disabled'}>${lastExtras.truckBusy ? 'Truck Away…' : 'Send Truck 🚚'}</button></div>`;
      }).join('');
    body.querySelectorAll('[data-truck]').forEach((b) => b.addEventListener('click', () => engine.deliverTruckSlot(Number(b.dataset.truck))));
  } else if (openTab === 'online') {
    $('panel-title').textContent = '🛵 Online Bike Delivery';
    if (!lastExtras.bikeHere || !state.onlineOrder) {
      body.innerHTML = `<div class="card"><div class="card-title">📱 Next Rider in ${formatTimer(lastExtras.bikeNextIn)}</div><div class="card-sub">Delivery boy on a bike arrives every 2 minutes with high-bonus orders!</div></div>`;
    } else {
      const o = state.onlineOrder;
      const ok = Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q);
      const needs = Object.entries(o.needs).map(([k, q]) => `<span class="need-chip ${(state.inventory[k] || 0) >= q ? 'ok' : ''}">${GOODS[k]?.emoji || ''} ${state.inventory[k] || 0}/${q} ${GOODS[k]?.name || k}</span>`).join('');
      body.innerHTML = `<div class="card" style="border-color:#22c55e"><div class="card-row"><div class="card-title">🛵 ${o.customer}</div><div class="card-sub" style="color:#15803d;font-weight:800">$${o.reward} · +${o.xp}XP</div></div><div class="needs-row">${needs}</div><button class="pbtn" id="btn-send-bike" ${ok ? '' : 'disabled'}>Give to Bike Rider</button></div>`;
      $('btn-send-bike')?.addEventListener('click', () => engine.deliverOnlineOrder());
    }
  } else if (openTab === 'vip') {
    $('panel-title').textContent = '👑 VIP Golden Car Orders';
    if (!lastExtras.vipUnlocked) {
      body.innerHTML = `<div class="card locked-card"><div class="card-title">🔒 Unlocks at Player Level ${VIP_UNLOCK_LEVEL}</div><div class="card-sub">Every 5 min, a Golden VIP Car brings rare Barn upgrade materials: 🔩 Nails, 🪵 Logs &amp; 🗺️ Blueprints!</div></div>`;
    } else if (!lastExtras.vipHere || !state.vipOrder) {
      body.innerHTML = `<div class="card"><div class="card-title">⏳ Next VIP Car in ${formatTimer(lastExtras.vipNextIn)}</div><div class="card-sub">VIP arrives every 5 minutes rewarding 1–2 Nails, 1–2 Blueprints, or 2–4 Logs.</div></div>`;
    } else {
      const o = state.vipOrder;
      const m = MATERIALS[o.material.item];
      const ok = Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q);
      const needs = Object.entries(o.needs).map(([k, q]) => `<span class="need-chip ${(state.inventory[k] || 0) >= q ? 'ok' : ''}">${GOODS[k]?.emoji || ''} ${state.inventory[k] || 0}/${q} ${GOODS[k]?.name || k}</span>`).join('');
      body.innerHTML = `<div class="card" style="border-color:#f59e0b;background:#fefce8"><div class="card-row"><div class="card-title">👑 ${o.guest}</div><div class="card-sub" style="color:#b45309;font-weight:800">+${o.material.qty} ${m.emoji} ${m.name}</div></div><div class="card-sub">Plus $${o.coins} &amp; +${o.xp} XP!</div><div class="needs-row">${needs}</div><button class="pbtn gold" id="btn-send-vip" ${ok ? '' : 'disabled'}>Complete VIP Order</button></div>`;
      $('btn-send-vip')?.addEventListener('click', () => engine.deliverVipOrder());
    }
  } else if (openTab.startsWith('machine:')) {
    const id = openTab.split(':')[1];
    const def = MACHINES[id];
    const ms = state.machines[id];
    $('panel-title').textContent = `${def.emoji} ${def.name}`;
    const readyTotal = Object.values(ms?.ready || {}).reduce((a, b) => a + b, 0);
    const collectHtml = readyTotal > 0 ? `<button class="pbtn" id="btn-col-mach">Collect Ready (×${readyTotal})</button>` : '';
    const busyHtml = ms?.busy ? `<div class="card" style="border-color:#f59e0b;background:#fefce8"><div class="card-sub" style="color:#92400e">⏳ Crafting ${def.recipes.find((r) => r.id === ms.busy)?.name || ''}… ${Math.round(ms.progress * 100)}%</div></div>` : '';
    const recs = def.recipes.map((r) => {
      const locked = state.level < r.unlockLevel;
      const can = !locked && !ms?.busy && Object.entries(r.input).every(([k, q]) => (state.inventory[k] || 0) >= q);
      const inp = Object.entries(r.input).map(([k, q]) => `${q}× ${GOODS[k]?.emoji || ''} ${GOODS[k]?.name || k}`).join(' + ');
      return `<div class="card ${locked ? 'locked-card' : ''}"><div class="card-row"><div><div class="card-title">${locked ? '🔒 ' : ''}${r.emoji} ${r.name}</div><div class="card-sub">${inp} → ${formatTimer(r.time)} · +${r.xp}XP</div></div>${locked ? `<span class="lock-pill">Lv ${r.unlockLevel}</span>` : `<button class="pbtn gold" data-craft="${r.id}" ${can ? '' : 'disabled'}>Make</button>`}</div></div>`;
    }).join('');
    body.innerHTML = `${collectHtml}${busyHtml}${recs}<button id="btn-all-mach" style="margin-top:4px;background:#f3ebd3;border:2px solid #e5d8b8;color:#3c2a1a;font-weight:800;padding:8px;border-radius:12px;cursor:pointer;font-family:inherit">← All Machines</button>`;
    $('btn-col-mach')?.addEventListener('click', () => engine.collectAllFromMachine(id));
    $('btn-all-mach')?.addEventListener('click', () => openTabNamed('machines'));
    body.querySelectorAll('[data-craft]').forEach((b) => b.addEventListener('click', () => engine.startCraft(id, b.dataset.craft)));
  } else if (openTab === 'machines') {
    $('panel-title').textContent = '⚙️ 3D Farm Machines';
    body.innerHTML = MACHINE_ORDER.map((id) => {
      const m = MACHINES[id];
      const ms = state.machines[id];
      const locked = state.level < m.unlockLevel;
      if (locked) return `<div class="card locked-card"><div class="card-row"><div><div class="card-title">🔒 ${m.emoji} ${m.name}</div><div class="card-sub">${m.desc}</div></div><span class="lock-pill">Lv ${m.unlockLevel}</span></div></div>`;
      if (!ms?.owned) return `<div class="card"><div class="card-row"><div><div class="card-title">${m.emoji} ${m.name}</div><div class="card-sub">${m.desc}</div></div><button class="pbtn gold" data-buy-m="${id}" ${state.coins < m.buyCost ? 'disabled' : ''}>$${m.buyCost}</button></div></div>`;
      const rt = Object.values(ms.ready || {}).reduce((a, b) => a + b, 0);
      return `<div class="card"><div class="card-row"><div><div class="card-title">${m.emoji} ${m.name}</div><div class="card-sub">${rt > 0 ? `Ready: ×${rt}` : ms.busy ? `Crafting ${Math.round(ms.progress * 100)}%` : 'Ready — click 3D building!'}</div></div><button class="pbtn" data-open-m="${id}">Open</button></div></div>`;
    }).join('');
    body.querySelectorAll('[data-buy-m]').forEach((b) => b.addEventListener('click', () => engine.buyMachine(b.dataset.buyM)));
    body.querySelectorAll('[data-open-m]').forEach((b) => b.addEventListener('click', () => { openTab = `machine:${b.dataset.openM}`; renderPanel(engine.state); }));
  } else if (openTab === 'shop') {
    $('panel-title').textContent = '🛒 Outside Farm Shop';
    const animalsHtml = ANIMAL_ORDER.map((id) => {
      const a = ANIMALS[id];
      const locked = state.level < a.unlockLevel;
      const cap = getAnimalCap(id, state.level);
      const cur = state.animals[id] || 0;
      if (locked) return `<div class="card locked-card"><div class="card-row"><div><div class="card-title">🔒 ${a.emoji} ${a.name}</div><div class="card-sub">Feed: ${GOODS[a.feed].name} → ${a.produceEmoji} ${a.produceName} (${formatTimer(a.produceTime)})</div></div><span class="lock-pill">Lv ${a.unlockLevel}</span></div></div>`;
      return `<div class="card"><div class="card-row"><div><div class="card-title">${a.emoji} ${a.name} (${cur}/${cap})</div><div class="card-sub">1 → 1 ${a.produceEmoji} (${formatTimer(a.produceTime)}) · Feed req.</div></div><button class="pbtn gold" data-animal="${id}" ${cur >= cap || state.coins < a.cost ? 'disabled' : ''}>${cur >= cap ? 'Max' : '$' + a.cost}</button></div></div>`;
    }).join('');

    const treesHtml = TREE_ORDER.map((id) => {
      const t = TREES[id];
      const locked = state.level < t.unlockLevel;
      const owned = state.trees[id]?.owned;
      return `<div class="card ${locked ? 'locked-card' : ''}"><div class="card-row"><div><div class="card-title">${locked ? '🔒 ' : ''}${t.emoji} ${t.name}</div><div class="card-sub">${formatTimer(t.growTime)} harvest · +${t.xp}XP</div></div>${owned ? '<span class="need-chip ok">Owned</span>' : locked ? `<span class="lock-pill">Lv ${t.unlockLevel}</span>` : `<button class="pbtn gold" data-tree="${id}" ${state.coins < t.cost ? 'disabled' : ''}>$${t.cost}</button>`}</div></div>`;
    }).join('');

    const zonesHtml = ZONES.filter((z) => !state.unlockedZones.includes(z.id)).map((z) => {
      const locked = state.level < z.unlockLevel;
      return `<div class="card ${locked ? 'locked-card' : ''}"><div class="card-row"><div><div class="card-title">${locked ? '🔒' : '🔓'} ${z.name}</div><div class="card-sub">+9 farm plots</div></div><button class="pbtn" data-zone="${z.id}" ${locked || state.coins < z.cost ? 'disabled' : ''}>${locked ? 'Lv ' + z.unlockLevel : '$' + z.cost}</button></div></div>`;
    }).join('');

    body.innerHTML = `<div class="sec-lbl">Animals (Feed Required)</div>${animalsHtml}<div class="sec-lbl">Fruit Trees</div>${treesHtml}<div class="sec-lbl">Expand Land</div>${zonesHtml}<div class="card"><div class="card-row"><div class="card-sub">Reset save to Lv 1?</div><button class="pbtn" id="btn-reset" style="background:#ef4444;color:#fff">Reset</button></div></div>`;
    body.querySelectorAll('[data-animal]').forEach((b) => b.addEventListener('click', () => engine.buyAnimal(b.dataset.animal)));
    body.querySelectorAll('[data-tree]').forEach((b) => b.addEventListener('click', () => engine.buyTree(b.dataset.tree)));
    body.querySelectorAll('[data-zone]').forEach((b) => b.addEventListener('click', () => engine.unlockZone(Number(b.dataset.zone))));
    $('btn-reset')?.addEventListener('click', () => engine.resetFarm());
  }
}

function updateHUD(state, extras = lastExtras) {
  lastExtras = extras;
  const needXP = xpForLevel(state.level);
  if ($('hud-coins')) $('hud-coins').textContent = state.coins.toLocaleString();
  if ($('hud-lvl')) $('hud-lvl').textContent = `Lv ${state.level}`;
  if ($('hud-xp')) $('hud-xp').style.width = `${Math.min(100, Math.round((state.xp / needXP) * 100))}%`;
  if ($('hud-xp-txt')) $('hud-xp-txt').textContent = `${state.xp}/${needXP} XP`;
  if ($('hud-barn')) $('hud-barn').textContent = `${extras.barnUsed}/${extras.barnCap}`;
  $('btn-barn-top')?.classList.toggle('full', extras.barnUsed >= extras.barnCap);
  if ($('btn-gift')) $('btn-gift').style.display = state.giftReady ? 'inline-flex' : 'none';

  const readyTruck = state.truckSlots.filter((s) => s.order && Object.entries(s.order.needs).every(([k, q]) => (state.inventory[k] || 0) >= q)).length;
  if ($('order-badge')) { $('order-badge').textContent = String(readyTruck); $('order-badge').classList.toggle('hidden', readyTruck === 0); }
  $('online-badge')?.classList.toggle('hidden', !(extras.bikeHere && state.onlineOrder));
  $('vip-badge')?.classList.toggle('hidden', !(extras.vipHere && state.vipOrder));
  if (openTab) renderPanel(state);
}

function openTabNamed(tab) {
  audio.unlock(); audio.playClick();
  openTab = openTab === tab ? null : tab;
  ['orders', 'online', 'vip', 'machines', 'shop'].forEach((t) => $(`btn-${t}`)?.classList.toggle('active', openTab === t));
  renderPanel(engine.state);
}

function init() {
  engine = new CozyFarmEngine($('farm-canvas'), $('world-overlays'), {
    onUpdate: updateHUD,
    onToast: toast,
    onBuildDockRefresh: buildSeedDock,
    onOpenTab: (t) => { openTab = null; openTabNamed(t); },
    onOpenMachine: (id) => { openTab = `machine:${id}`; renderPanel(engine.state); },
  });
  buildSeedDock();

  $('btn-barn-top')?.addEventListener('click', () => openTabNamed('barn'));
  $('btn-gift')?.addEventListener('click', () => engine.claimGift());
  $('btn-water-all')?.addEventListener('click', () => engine.waterAll());
  $('btn-harvest-all')?.addEventListener('click', () => engine.harvestAll());
  $('btn-orders')?.addEventListener('click', () => openTabNamed('orders'));
  $('btn-online')?.addEventListener('click', () => openTabNamed('online'));
  $('btn-vip')?.addEventListener('click', () => openTabNamed('vip'));
  $('btn-machines')?.addEventListener('click', () => openTabNamed('machines'));
  $('btn-shop')?.addEventListener('click', () => openTabNamed('shop'));
  $('panel-close')?.addEventListener('click', () => {
    openTab = null;
    ['orders', 'online', 'vip', 'machines', 'shop'].forEach((t) => $(`btn-${t}`)?.classList.remove('active'));
    $('side-panel')?.classList.add('hidden');
  });
  $('btn-save')?.addEventListener('click', () => engine.saveNow());
  $('btn-mute')?.addEventListener('click', () => {
    const m = audio.toggleMute();
    if ($('btn-mute')) $('btn-mute').textContent = m ? '🔇' : '🔊';
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js?v=4').catch(() => {});
}

init();
