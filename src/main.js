import {
  CROPS, CROP_ORDER, ANIMALS, ANIMAL_ORDER, MACHINES, MACHINE_ORDER,
  GOODS, ZONES, xpForLevel,
} from './game/constants.js';
import { CozyFarmEngine } from './game/engine.js';
import { audio } from './game/audio.js';

const $ = (id) => document.getElementById(id);

let engine = null;
let openTab = null; // 'orders' | 'online' | 'craft' | 'barn' | 'shop' | null
let lastExtras = { truckBusy: false, bikeHere: false };

function toast(msg, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('toast-wrap').appendChild(el);
  setTimeout(() => el.remove(), 3100);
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
      : `<span class="em">${c.emoji}</span><span class="nm">${c.name}</span><span class="co">$${c.seedCost} · ${c.growTime}s</span>`;
    btn.addEventListener('click', () => {
      audio.unlock();
      if (engine.setSeed(id)) {
        document.querySelectorAll('.seed-btn').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
        $('tip-pill').textContent = `${c.emoji} ${c.name}: $${c.seedCost} seed → $${c.sellPrice} sell · +${c.xp} XP (${c.growTime}s watered)`;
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

  if (openTab === 'orders') {
    $('panel-title').textContent = '🚚 Farm Truck Orders';
    const statusBar = lastExtras.truckBusy
      ? `<div class="card" style="border-color:#facc15"><div class="card-sub" style="color:#fef08a">🚚 Truck is out delivering on the village road! It will return with coins soon.</div></div>`
      : '';
    body.innerHTML =
      statusBar +
      state.orders
        .map((o) => {
          const canDo = !lastExtras.truckBusy && Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q);
          const needs = Object.entries(o.needs)
            .map(([k, q]) => {
              const have = state.inventory[k] || 0;
              return `<span class="need-chip ${have >= q ? 'ok' : ''}">${GOODS[k]?.emoji || ''} ${have}/${q} ${GOODS[k]?.name || k}</span>`;
            })
            .join('');
          return `
            <div class="card">
              <div class="card-row">
                <div class="card-title">${o.icon} ${o.title}</div>
                <div class="card-sub" style="color:#fde047;font-weight:700">$${o.reward} · +${o.xp}XP</div>
              </div>
              <div class="needs-row">${needs}</div>
              <button class="pbtn" data-truck="${o.id}" ${canDo ? '' : 'disabled'}>${lastExtras.truckBusy ? 'Truck Away…' : 'Send Truck 🚚'}</button>
            </div>
          `;
        })
        .join('');
    body.querySelectorAll('[data-truck]').forEach((b) =>
      b.addEventListener('click', () => engine.deliverTruckOrder(b.dataset.truck))
    );
  } else if (openTab === 'online') {
    $('panel-title').textContent = '🛵 Online Bike Delivery';
    const ord = state.onlineOrder;
    if (!ord || !lastExtras.bikeHere) {
      body.innerHTML = `
        <div class="card">
          <div class="card-title">📱 Waiting for Rider…</div>
          <div class="card-sub">A delivery boy on a bike arrives every ~15 seconds with high-paying online orders (1.78× bonus)!</div>
        </div>
      `;
    } else {
      const canDo = Object.entries(ord.needs).every(([k, q]) => (state.inventory[k] || 0) >= q);
      const needs = Object.entries(ord.needs)
        .map(([k, q]) => {
          const have = state.inventory[k] || 0;
          return `<span class="need-chip ${have >= q ? 'ok' : ''}">${GOODS[k]?.emoji || ''} ${have}/${q} ${GOODS[k]?.name || k}</span>`;
        })
        .join('');
      body.innerHTML = `
        <div class="card" style="border-color:#34d399">
          <div class="card-row">
            <div class="card-title">🛵 Order from ${ord.customer}</div>
            <div class="card-sub" style="color:#4ade80;font-weight:700">$${ord.reward} · +${ord.xp}XP</div>
          </div>
          <div class="card-sub">Express rider parked outside the Market Stall!</div>
          <div class="needs-row">${needs}</div>
          <button class="pbtn" id="btn-send-bike" ${canDo ? '' : 'disabled'}>Hand to Delivery Boy 🛵</button>
        </div>
      `;
      $('btn-send-bike')?.addEventListener('click', () => engine.deliverOnlineOrder());
    }
  } else if (openTab === 'craft') {
    $('panel-title').textContent = '🥖 Production Machines';
    body.innerHTML = MACHINE_ORDER.map((id) => {
      const m = MACHINES[id];
      const ms = state.machines[id];
      const locked = state.level < m.unlockLevel;
      const inputStr = Object.entries(m.input)
        .map(([k, q]) => `${q}× ${GOODS[k]?.emoji || ''} ${GOODS[k]?.name || k}`)
        .join(' + ');
      if (locked) {
        return `<div class="card locked-card"><div class="card-row"><div><div class="card-title">🔒 ${m.emoji} ${m.name}</div><div class="card-sub">Makes ${m.outputEmoji} ${m.outputName} · Unlocks at Level ${m.unlockLevel}</div></div><span class="lock-pill">Lv ${m.unlockLevel}</span></div></div>`;
      }
      if (!ms?.owned) {
        return `<div class="card"><div class="card-row"><div><div class="card-title">${m.emoji} ${m.name}</div><div class="card-sub">${inputStr} → ${m.outputEmoji} ${m.outputName}</div></div><button class="pbtn gold" data-buy-m="${id}" ${state.coins < m.buyCost ? 'disabled' : ''}>$${m.buyCost}</button></div></div>`;
      }
      const canCraft = !ms.busy && Object.entries(m.input).every(([k, q]) => (state.inventory[k] || 0) >= q);
      return `
        <div class="card">
          <div class="card-row">
            <div>
              <div class="card-title">${m.emoji} ${m.name}</div>
              <div class="card-sub">${inputStr} → ${m.outputEmoji} ${m.outputName} (${m.craftTime}s)</div>
            </div>
            ${ms.ready > 0 ? `<button class="pbtn" data-col-m="${id}">Collect ×${ms.ready}</button>` : ''}
          </div>
          ${ms.busy ? `<div class="card-sub" style="color:#fde047">⏳ Crafting… ${Math.round(ms.progress * 100)}%</div>` : `<button class="pbtn gold" data-craft-m="${id}" ${canCraft ? '' : 'disabled'}>Make ${m.outputEmoji} ${m.outputName}</button>`}
        </div>
      `;
    }).join('');
    body.querySelectorAll('[data-buy-m]').forEach((b) => b.addEventListener('click', () => engine.buyMachine(b.dataset.buyM)));
    body.querySelectorAll('[data-craft-m]').forEach((b) => b.addEventListener('click', () => engine.startCraft(b.dataset.craftM)));
    body.querySelectorAll('[data-col-m]').forEach((b) => b.addEventListener('click', () => engine.collectMachine(b.dataset.colM)));
  } else if (openTab === 'barn') {
    $('panel-title').textContent = '🧺 Barn Storage';
    body.innerHTML = Object.entries(GOODS)
      .map(([id, g]) => {
        const have = state.inventory[id] || 0;
        return `<div class="card"><div class="card-row"><div><div class="card-title">${g.emoji} ${g.name} <span style="color:#fde047">×${have}</span></div><div class="card-sub">Sell value: $${g.sell}</div></div><div style="display:flex;gap:5px"><button class="pbtn gold" data-sell="${id}" data-qty="1" ${have < 1 ? 'disabled' : ''}>Sell 1</button><button class="pbtn" data-sell="${id}" data-qty="${have}" ${have < 2 ? 'disabled' : ''}>All</button></div></div></div>`;
      })
      .join('');
    body.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => engine.sellGood(b.dataset.sell, Number(b.dataset.qty))));
  } else if (openTab === 'shop') {
    $('panel-title').textContent = '🛒 Farm Shop (Level Unlocks)';
    const wLvl = state.wateringLevel;
    const wReq = wLvl === 1 ? 4 : 11;
    const wCost = wLvl === 1 ? 260 : 580;
    const wLocked = wLvl < 3 && state.level < wReq;

    const animalsHtml = ANIMAL_ORDER.map((id) => {
      const a = ANIMALS[id];
      const count = state.animals[id] || 0;
      const locked = state.level < a.unlockLevel;
      const maxed = count >= a.maxCount;
      if (locked) {
        return `<div class="card locked-card"><div class="card-row"><div><div class="card-title">🔒 ${a.emoji} ${a.name}</div><div class="card-sub">Produces ${a.produceEmoji} ${a.produceName} · Unlocks at Lv ${a.unlockLevel}</div></div><span class="lock-pill">Lv ${a.unlockLevel}</span></div></div>`;
      }
      return `<div class="card"><div class="card-row"><div><div class="card-title">${a.emoji} ${a.name} (${count}/${a.maxCount})</div><div class="card-sub">Makes ${a.produceEmoji} ${a.produceName} ($${a.sellPrice})</div></div><button class="pbtn gold" data-animal="${id}" ${maxed || state.coins < a.cost ? 'disabled' : ''}>${maxed ? 'Full' : '$' + a.cost}</button></div></div>`;
    }).join('');

    const zonesHtml = ZONES.filter((z) => !state.unlockedZones.includes(z.id))
      .map((z) => {
        const locked = state.level < z.unlockLevel;
        return `<div class="card ${locked ? 'locked-card' : ''}"><div class="card-row"><div><div class="card-title">${locked ? '🔒' : '🔓'} ${z.name}</div><div class="card-sub">+9 farm plots · ${locked ? `Requires Lv ${z.unlockLevel}` : 'Ready to buy!'}</div></div><button class="pbtn" data-zone="${z.id}" ${locked || state.coins < z.cost ? 'disabled' : ''}>${locked ? 'Lv ' + z.unlockLevel : '$' + z.cost}</button></div></div>`;
      })
      .join('');

    body.innerHTML = `
      <div class="card ${wLocked ? 'locked-card' : ''}">
        <div class="card-row">
          <div>
            <div class="card-title">💧 Watering Can (Lv ${wLvl}/3)</div>
            <div class="card-sub">${wLvl >= 3 ? 'Auto-Irrigator Active!' : wLocked ? `Unlocks at Farm Lv ${wReq}` : wLvl === 1 ? '1.6× Faster Crop Growth' : 'Auto-Water New Seeds'}</div>
          </div>
          <button class="pbtn" id="btn-upg-water" ${wLvl >= 3 || wLocked || state.coins < wCost ? 'disabled' : ''}>${wLvl >= 3 ? 'Max' : wLocked ? 'Lv ' + wReq : '$' + wCost}</button>
        </div>
      </div>
      ${animalsHtml}
      ${zonesHtml}
      <div class="card"><div class="card-row"><div class="card-sub">Start fresh at Level 1?</div><button class="pbtn" id="btn-reset-farm" style="background:#ef4444;color:#fff">Reset</button></div></div>
    `;
    body.querySelectorAll('[data-animal]').forEach((b) => b.addEventListener('click', () => engine.buyAnimal(b.dataset.animal)));
    body.querySelectorAll('[data-zone]').forEach((b) => b.addEventListener('click', () => engine.unlockZone(Number(b.dataset.zone))));
    $('btn-upg-water')?.addEventListener('click', () => engine.upgradeWatering());
    $('btn-reset-farm')?.addEventListener('click', () => engine.resetFarm());
  }
}

function updateHUD(state, extras = lastExtras) {
  lastExtras = extras;
  if ($('hud-coins')) $('hud-coins').textContent = state.coins.toLocaleString();
  if ($('hud-lvl')) $('hud-lvl').textContent = `Lv ${state.level}`;
  if ($('hud-xp')) $('hud-xp').style.width = `${Math.min(100, Math.round((state.xp / xpForLevel(state.level)) * 100))}%`;
  if ($('btn-gift')) $('btn-gift').style.display = state.giftReady ? 'inline-flex' : 'none';

  const readyTruck = state.orders.filter((o) =>
    Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q)
  ).length;
  if ($('order-badge')) {
    $('order-badge').textContent = String(readyTruck);
    $('order-badge').classList.toggle('hidden', readyTruck === 0);
  }

  $('online-badge')?.classList.toggle('hidden', !(extras.bikeHere && state.onlineOrder));
  if (openTab) renderPanel(state);
}

function openTabNamed(tab) {
  audio.unlock();
  audio.playClick();
  openTab = openTab === tab ? null : tab;
  ['orders', 'online', 'craft', 'barn', 'shop'].forEach((t) => $(`btn-${t}`)?.classList.toggle('active', openTab === t));
  renderPanel(engine.state);
}

function init() {
  engine = new CozyFarmEngine($('farm-canvas'), $('world-overlays'), {
    onUpdate: updateHUD,
    onToast: toast,
    onBuildDockRefresh: buildSeedDock,
    onOpenTab: (t) => { openTab = null; openTabNamed(t); },
  });
  buildSeedDock();

  $('btn-gift')?.addEventListener('click', () => engine.claimGift());
  $('btn-water-all')?.addEventListener('click', () => engine.waterAll());
  $('btn-harvest-all')?.addEventListener('click', () => engine.harvestAll());
  $('btn-orders')?.addEventListener('click', () => openTabNamed('orders'));
  $('btn-online')?.addEventListener('click', () => openTabNamed('online'));
  $('btn-craft')?.addEventListener('click', () => openTabNamed('craft'));
  $('btn-barn')?.addEventListener('click', () => openTabNamed('barn'));
  $('btn-shop')?.addEventListener('click', () => openTabNamed('shop'));
  $('panel-close')?.addEventListener('click', () => {
    openTab = null;
    ['orders', 'online', 'craft', 'barn', 'shop'].forEach((t) => $(`btn-${t}`)?.classList.remove('active'));
    $('side-panel')?.classList.add('hidden');
  });
  $('btn-save')?.addEventListener('click', () => engine.saveNow());
  $('btn-mute')?.addEventListener('click', () => {
    const m = audio.toggleMute();
    if ($('btn-mute')) $('btn-mute').textContent = m ? '🔇' : '🔊';
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js?v=2').catch(() => {});
}

init();
