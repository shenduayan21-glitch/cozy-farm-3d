// Cozy procedural Web Audio sound engine (zero external audio files)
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
      this.breezeGain.gain.setTargetAtTime(this.muted ? 0 : 0.025, this.ctx.currentTime, 0.25);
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
      this.breezeGain.gain.value = this.muted ? 0 : 0.025;
      s.connect(f).connect(this.breezeGain).connect(this.ctx.destination);
      s.start();
    } catch {
      // ignore
    }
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

  playClick() { this._tone(580, 0.045, 'triangle', 0.04, 0, 420); }
  playPlant() { this._tone(260, 0.09, 'triangle', 0.08, 0, 180); this._tone(440, 0.1, 'sine', 0.05, 0.04); }
  playWater() {
    this._tone(480, 0.11, 'sine', 0.05, 0, 720);
    this._tone(620, 0.11, 'sine', 0.04, 0.055, 860);
  }
  playHarvest() {
    this._tone(523.25, 0.11, 'triangle', 0.07, 0);
    this._tone(659.25, 0.12, 'triangle', 0.065, 0.055);
    this._tone(783.99, 0.18, 'sine', 0.06, 0.11);
  }
  playCoin() {
    this._tone(987.77, 0.09, 'sine', 0.05, 0);
    this._tone(1318.51, 0.18, 'sine', 0.055, 0.06);
  }
  playLevelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, 0.25, 'triangle', 0.07, i * 0.08));
  }
  playAnimal() { this._tone(340, 0.12, 'triangle', 0.05, 0, 420); this._tone(480, 0.15, 'sine', 0.04, 0.08, 390); }
  playError() { this._tone(190, 0.12, 'square', 0.03, 0, 145); }
}

export const audio = new FarmAudio();
