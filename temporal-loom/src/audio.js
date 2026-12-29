/**
 * Zero-dependency Web Audio synthesizer for authentic retro CRT hum,
 * tactile switch clicks, branch chimes, Redline klaxons, and Reset Charge sweeps.
 */

export class TvaAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.humGain = null;
    this.humOscA = null;
    this.humOscB = null;
    this.lastAlertAt = 0;
  }

  /**
   * Enables or disables synthesized CRT audio.
   * Should be called from or after a user gesture for browser autoplay compliance.
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.enabled) {
      this._ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.humGain && this.ctx) {
        this.humGain.gain.setTargetAtTime(0.015, this.ctx.currentTime, 0.08);
      }
    } else if (this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    // Subtle dual-harmonic 60Hz/120Hz analog CRT transformer hum
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0;
    this.humGain.connect(this.ctx.destination);

    this.humOscA = this.ctx.createOscillator();
    this.humOscA.type = 'sine';
    this.humOscA.frequency.value = 60;

    this.humOscB = this.ctx.createOscillator();
    this.humOscB.type = 'triangle';
    this.humOscB.frequency.value = 120;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    this.humOscA.connect(filter);
    this.humOscB.connect(filter);
    filter.connect(this.humGain);

    this.humOscA.start();
    this.humOscB.start();
  }

  playClick() {
    if (!this.enabled) return;
    this._ensureContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.028);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.035);
  }

  playBranchSpawn(isHighSeverity = false) {
    if (!this.enabled) return;
    this._ensureContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isHighSeverity ? 520 : 380, t);
    osc.frequency.exponentialRampToValueAtTime(isHighSeverity ? 880 : 620, t + 0.14);
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  playRedlineAlert() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastAlertAt < 1400) return;
    this.lastAlertAt = nowMs;

    this._ensureContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    [0, 0.16].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx === 0 ? 740 : 590, t + offset);
      gain.gain.setValueAtTime(0.045, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.13);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1800;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.14);
    });
  }

  playPruneSweep() {
    if (!this.enabled) return;
    this._ensureContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.34);
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  dispose() {
    if (this.humOscA) {
      try { this.humOscA.stop(); } catch (_) {}
    }
    if (this.humOscB) {
      try { this.humOscB.stop(); } catch (_) {}
    }
    if (this.ctx) {
      try { this.ctx.close(); } catch (_) {}
    }
    this.ctx = null;
  }
}
