import * as THREE from 'three';

function mk(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalize(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function makeRealisticGrass() {
  const { c, ctx } = mk(512, 512);
  ctx.fillStyle = '#5a9a43';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 18 + Math.random() * 56;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, Math.random() > 0.45 ? 'rgba(138,194,88,0.28)' : 'rgba(54,108,44,0.24)');
    g.addColorStop(1, 'rgba(90,154,67,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.55 ? 'rgba(160,208,98,0.26)' : 'rgba(48,96,38,0.22)';
    ctx.fillRect(x, y, 2, 4);
  }
  // Tiny sunlit wildflowers scattered in meadow
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,200,0.45)' : 'rgba(255,205,130,0.4)';
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalize(c, 18, 18);
}

export function makeBarnWoodTexture() {
  const { c, ctx } = mk(256, 256);
  ctx.fillStyle = '#a83126';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 24) {
    const shade = (Math.random() - 0.5) * 18;
    ctx.fillStyle = `rgb(${168 + shade}, ${48 + shade * 0.4}, ${38 + shade * 0.3})`;
    ctx.fillRect(x + 1, 0, 22, 256);
    ctx.fillStyle = 'rgba(50,12,8,0.45)';
    ctx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 16);
  }
  return finalize(c, 2, 1);
}

export function makeShingleRoofTexture(base = '#4a352c') {
  const { c, ctx } = mk(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    const off = (y / 24) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < 256; x += 32) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x + off, y + 1, 30, 21);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x + off, y + 22, 32, 2);
    }
  }
  return finalize(c, 2, 2);
}

export function makeCobbleTexture() {
  const { c, ctx } = mk(256, 256);
  ctx.fillStyle = '#9c9284';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 28) {
    const off = (y / 28) % 2 === 0 ? 0 : 18;
    for (let x = -18; x < 256; x += 36) {
      const t = 148 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgb(${t},${t - 6},${t - 16})`;
      ctx.fillRect(x + off + 2, y + 2, 32, 24);
    }
  }
  return finalize(c, 3, 2);
}

export function makeSoilTexture(wet = false) {
  const { c, ctx } = mk(256, 256);
  ctx.fillStyle = wet ? '#472a18' : '#8e5d38';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = wet ? 'rgba(28,14,6,0.52)' : 'rgba(78,46,24,0.42)';
    ctx.fillRect(0, y, 256, 13);
    ctx.fillStyle = wet ? 'rgba(112,72,42,0.22)' : 'rgba(182,130,82,0.28)';
    ctx.fillRect(0, y + 13, 256, 11);
  }
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,190,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  return finalize(c, 1, 1);
}

export function makeBrickTexture() {
  const { c, ctx } = mk(256, 256);
  ctx.fillStyle = '#c8bfb2';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    const off = (y / 22) % 2 === 0 ? 0 : 20;
    for (let x = -20; x < 256; x += 40) {
      const t = Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${176 + t},${82 + t * 0.4},${62 + t * 0.3})`;
      ctx.fillRect(x + off + 2, y + 2, 36, 18);
    }
  }
  return finalize(c, 1.5, 1.5);
}

export function makeDirtRoadTexture() {
  const { c, ctx } = mk(256, 256);
  ctx.fillStyle = '#b48f5f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(128,96,58,0.25)';
  ctx.fillRect(0, 48, 256, 44);
  ctx.fillRect(0, 164, 256, 44);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(235,205,155,0.18)' : 'rgba(92,66,38,0.2)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  return finalize(c, 10, 1);
}
