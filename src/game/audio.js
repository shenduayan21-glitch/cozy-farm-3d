// Cozy procedural Web Audio sound engine (combo chimes, coin bursts, Truck Honk & Bike Bell!)
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

class FarmAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.breezeGain = null;
    this.started = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (!this.started && this.ctx) this._startBreeze();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.breezeGain && this.ctx) {
      this.breezeGain.gain.setTargetAtTime(this.muted ? 0 : 0.02, this.ctx.currentTime, 0.25);
    }
    return this.muted;
  }

  _startBreeze() {
    this.started = true;
    try {
      const len = this.ctx.sampleRate * 3;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.03;
        b1 = 0.98 * b1 + w * 0.04;
        d[i] = (b0 + b1) * 0.5;
      }
      const s = this.ctx.createBufferSource();
      s.buffer = buf; s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 380;
      this.breezeGain = this.ctx.createGain();
      this.breezeGain.gain.value = this.muted ? 0 : 0.02;
      s.connect(f).connect(this.breezeGain).connect(this.ctx.destination);
      s.start();
    } catch { /* ignore */ }
  }

  _tone(freq, dur, type = 'sine', vol = 0.07, delay = 0, end = null) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, end), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playClick() { this._tone(580, 0.045, 'triangle', 0.04, 0, 440); }
  playPop() { this._tone(360, 0.075, 'sine', 0.06, 0, 620); }
  playPlant(combo = 0) {
    const pitch = 1 + Math.min(8, combo) * 0.055;
    this._tone(240 * pitch, 0.085, 'triangle', 0.08, 0, 175 * pitch);
    this._tone(440 * pitch, 0.09, 'sine', 0.048, 0.032, 520 * pitch);
  }
  playWater(combo = 0) {
    const pitch = 1 + Math.min(8, combo) * 0.045;
    this._tone(470 * pitch, 0.1, 'sine', 0.05, 0, 740 * pitch);
    this._tone(640 * pitch, 0.1, 'sine', 0.038, 0.05, 890 * pitch);
  }
  playHarvest(combo = 0) {
    const root = PENTATONIC[combo % PENTATONIC.length];
    this._tone(root, 0.11, 'triangle', 0.07, 0);
    this._tone(root * 1.25, 0.12, 'triangle', 0.06, 0.048);
    this._tone(root * 1.5, 0.17, 'sine', 0.055, 0.095);
  }
  playCoin() { this._tone(987.77, 0.085, 'sine', 0.05, 0); this._tone(1318.51, 0.16, 'sine', 0.055, 0.055); }
  playCoinBurst(count = 3) {
    const n = Math.min(6, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      this._tone(980 + i * 95, 0.09, 'sine', 0.042, i * 0.055);
      this._tone(1320 + i * 115, 0.14, 'sine', 0.04, i * 0.055 + 0.035);
    }
  }
  playLevelUp() { [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => this._tone(f, 0.24, 'triangle', 0.07, i * 0.075)); }
  playAnimal() { this._tone(340, 0.12, 'triangle', 0.05, 0, 420); this._tone(480, 0.15, 'sine', 0.04, 0.08, 390); }
  playTruckHonk() {
    this._tone(220, 0.16, 'sawtooth', 0.03, 0);
    this._tone(277, 0.16, 'sawtooth', 0.025, 0);
    this._tone(220, 0.2, 'sawtooth', 0.03, 0.22);
    this._tone(277, 0.2, 'sawtooth', 0.025, 0.22);
  }
  playBikeBell() {
    this._tone(1568, 0.12, 'sine', 0.055, 0);
    this._tone(1568, 0.18, 'sine', 0.05, 0.14);
  }
  playCraft() {
    this._tone(392, 0.1, 'triangle', 0.055, 0);
    this._tone(523.25, 0.14, 'triangle', 0.055, 0.08);
  }
  playError() { this._tone(190, 0.12, 'square', 0.03, 0, 145); }
}

export const audio = new FarmAudio();
