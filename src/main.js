import { CROPS, CROP_ORDER, ANIMALS, ANIMAL_ORDER, GOODS, ZONES, xpForLevel } from './game/constants.js';
import { CozyFarmEngine } from './game/engine.js';
import { audio } from './game/audio.js';

const $ = (id) => document.getElementById(id);

let engine = null;
let openTab = null; // 'orders' | 'barn' | 'shop' | null

function toast(msg, kind = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('toast-wrap').appendChild(el);
  setTimeout(() => el.remove(), 2650);
}

function buildSeedDock() {
  const dock = $('seed-dock');
  dock.innerHTML = '';
  for (const id of CROP_ORDER) {
    const c = CROPS[id];
    const btn = document.createElement('button');
    btn.className = `seed-btn ${engine?.selectedSeed === id || (!engine && id === 'wheat') ? 'active' : ''}`;
    btn.dataset.id = id;
    btn.innerHTML = `<span class="em">${c.emoji}</span><span class="nm">${c.name}</span><span class="co">$${c.seedCost} · ${c.growTime}s</span>`;
    btn.addEventListener('click', () => {
      audio.unlock();
      engine.setSeed(id);
      document.querySelectorAll('.seed-btn').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
      $('tip-pill').textContent = `${c.emoji} ${c.name}: $${c.seedCost} seed → $${c.sellPrice} sell (${c.growTime}s watered)`;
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
    $('panel-title').textContent = '📋 Village Orders';
    body.innerHTML = state.orders
      .map((o) => {
        const canDo = Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q);
        const needsHtml = Object.entries(o.needs)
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
            <div class="needs-row">${needsHtml}</div>
            <button class="pbtn" data-order="${o.id}" ${canDo ? '' : 'disabled'}>Deliver Order</button>
          </div>
        `;
      })
      .join('');
    body.querySelectorAll('[data-order]').forEach((btn) =>
      btn.addEventListener('click', () => engine.completeOrder(btn.dataset.order))
    );
  } else if (openTab === 'barn') {
    $('panel-title').textContent = '🧺 Barn Storage & Market';
    const items = Object.entries(GOODS);
    body.innerHTML = items
      .map(([id, g]) => {
        const have = state.inventory[id] || 0;
        return `
          <div class="card">
            <div class="card-row">
              <div>
                <div class="card-title">${g.emoji} ${g.name} <span style="color:#fde047">×${have}</span></div>
                <div class="card-sub">Market price: $${g.sell} each</div>
              </div>
              <div style="display:flex;gap:5px">
                <button class="pbtn gold" data-sell="${id}" data-qty="1" ${have < 1 ? 'disabled' : ''}>Sell 1</button>
                <button class="pbtn" data-sell="${id}" data-qty="${have}" ${have < 2 ? 'disabled' : ''}>All</button>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
    body.querySelectorAll('[data-sell]').forEach((btn) =>
      btn.addEventListener('click', () => engine.sellGood(btn.dataset.sell, Number(btn.dataset.qty)))
    );
  } else if (openTab === 'shop') {
    $('panel-title').textContent = '🛒 Farm Shop & Upgrades';
    const upgCost = state.wateringLevel === 1 ? 260 : 580;
    const upgText =
      state.wateringLevel >= 3
        ? 'Max Level — Auto-Irrigator Active!'
        : state.wateringLevel === 1
        ? 'Upgrade: 1.6× Faster Crop Growth ($260)'
        : 'Upgrade: Auto-Water New Seeds ($580)';

    const animalsHtml = ANIMAL_ORDER.map((id) => {
      const a = ANIMALS[id];
      const count = state.animals[id] || 0;
      const maxed = count >= a.maxCount;
      return `
        <div class="card">
          <div class="card-row">
            <div>
              <div class="card-title">${a.emoji} ${a.name} (${count}/${a.maxCount})</div>
              <div class="card-sub">Makes ${a.produceEmoji} ${a.produceName} ($${a.sellPrice}) every ${a.interval}s</div>
            </div>
            <button class="pbtn gold" data-animal="${id}" ${maxed || state.coins < a.cost ? 'disabled' : ''}>${maxed ? 'Full' : '$' + a.cost}</button>
          </div>
        </div>
      `;
    }).join('');

    const zonesHtml = ZONES.filter((z) => !state.unlockedZones.includes(z.id))
      .map(
        (z) => `
          <div class="card">
            <div class="card-row">
              <div>
                <div class="card-title">🔓 ${z.name}</div>
                <div class="card-sub">Unlock +9 farm soil plots</div>
              </div>
              <button class="pbtn" data-zone="${z.id}" ${state.coins < z.cost ? 'disabled' : ''}>$${z.cost}</button>
            </div>
          </div>
        `
      )
      .join('');

    body.innerHTML = `
      <div class="card">
        <div class="card-row">
          <div>
            <div class="card-title">💧 Watering Can (Lv ${state.wateringLevel}/3)</div>
            <div class="card-sub">${upgText}</div>
          </div>
          <button class="pbtn" id="btn-upg-water" ${state.wateringLevel >= 3 || state.coins < upgCost ? 'disabled' : ''}>${state.wateringLevel >= 3 ? 'Max' : '$' + upgCost}</button>
        </div>
      </div>
      ${animalsHtml}
      ${zonesHtml}
      <div class="card" style="margin-top:4px">
        <div class="card-row">
          <div class="card-sub">Start fresh?</div>
          <button class="pbtn" id="btn-reset-farm" style="background:#ef4444;color:#fff">Reset Farm</button>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-animal]').forEach((b) =>
      b.addEventListener('click', () => engine.buyAnimal(b.dataset.animal))
    );
    body.querySelectorAll('[data-zone]').forEach((b) =>
      b.addEventListener('click', () => engine.unlockZone(Number(b.dataset.zone)))
    );
    $('btn-upg-water')?.addEventListener('click', () => engine.upgradeWatering());
    $('btn-reset-farm')?.addEventListener('click', () => engine.resetFarm());
  }
}

function updateHUD(state) {
  $('hud-coins').textContent = state.coins.toLocaleString();
  $('hud-lvl').textContent = `Lv ${state.level}`;
  const pct = Math.min(100, Math.round((state.xp / xpForLevel(state.level)) * 100));
  $('hud-xp').style.width = `${pct}%`;

  const readyOrders = state.orders.filter((o) =>
    Object.entries(o.needs).every(([k, q]) => (state.inventory[k] || 0) >= q)
  ).length;
  const badge = $('order-badge');
  badge.textContent = String(readyOrders);
  badge.classList.toggle('hidden', readyOrders === 0);

  if (openTab) renderPanel(state);
}

function toggleTab(tab) {
  audio.unlock();
  audio.playClick();
  openTab = openTab === tab ? null : tab;
  ['orders', 'barn', 'shop'].forEach((t) => $(`btn-${t}`).classList.toggle('active', openTab === t));
  renderPanel(engine.state);
}

function init() {
  buildSeedDock();
  engine = new CozyFarmEngine($('farm-canvas'), $('world-overlays'), {
    onUpdate: updateHUD,
    onToast: toast,
  });

  $('btn-water-all').addEventListener('click', () => engine.waterAll());
  $('btn-harvest-all').addEventListener('click', () => engine.harvestAll());
  $('btn-orders').addEventListener('click', () => toggleTab('orders'));
  $('btn-barn').addEventListener('click', () => toggleTab('barn'));
  $('btn-shop').addEventListener('click', () => toggleTab('shop'));
  $('panel-close').addEventListener('click', () => {
    openTab = null;
    ['orders', 'barn', 'shop'].forEach((t) => $(`btn-${t}`).classList.remove('active'));
    $('side-panel').classList.add('hidden');
  });
  $('btn-save').addEventListener('click', () => engine.saveNow());
  $('btn-mute').addEventListener('click', () => {
    const m = audio.toggleMute();
    $('btn-mute').textContent = m ? '🔇' : '🔊';
  });

  // Register lightweight PWA service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
