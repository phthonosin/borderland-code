/**
 * Vulnix Temporal Monitor v2.0.0 - Zero-Dependency Standalone Bundle
 * Works via <script src="..."> on both HTTP and local file:// origins,
 * and exposes window.TemporalMonitorElement alongside <temporal-monitor>.
 */
(function (global) {
  'use strict';

// ---- src\themes.js ----
/**
 * TVA Temporal Monitor visual themes inspired by Loki Seasons 1 & 2.
 * Each theme defines phosphor palettes, grid ink, Sacred Timeline colors,
 * Redline alerts, and CRT casing accents.
 */

const THEMES = {
  'tva-amber': {
    id: 'tva-amber',
    name: 'TVA Amber (S1)',
    designation: 'DEPT. OF TEMPORAL MONITORING // S1',
    bgInner: '#1c1208',
    bgOuter: '#080502',
    gridColor: 'rgba(246, 166, 55, 0.09)',
    gridMajorColor: 'rgba(246, 166, 55, 0.22)',
    primary: '#f59e0b',
    primaryBright: '#ffd580',
    primaryDim: 'rgba(245, 158, 11, 0.42)',
    primaryGlow: 'rgba(255, 176, 46, 0.55)',
    sacredCore: '#fff7de',
    sacredGlow: '#ffae34',
    branchSafe: '#f7b944',
    branchWarn: '#ff7b24',
    branchCritical: '#ff2b2b',
    pruneFlash: '#b47cff',
    redlineColor: '#ff3329',
    redlineGlow: 'rgba(255, 45, 36, 0.72)',
    textPrimary: '#ffe6b0',
    textMuted: 'rgba(245, 185, 92, 0.65)',
    panelBg: 'rgba(28, 16, 6, 0.76)',
    panelBorder: 'rgba(245, 168, 52, 0.35)',
    bezelAccent: '#d98a2b',
    missMinutes: '#ff7f1f',
  },
  'loom-emerald': {
    id: 'loom-emerald',
    name: 'Loom Sub-Level (S2)',
    designation: 'R&D TEMPORAL LOOM // SUB-LEVEL 09',
    bgInner: '#081b15',
    bgOuter: '#020907',
    gridColor: 'rgba(72, 219, 158, 0.085)',
    gridMajorColor: 'rgba(72, 219, 158, 0.21)',
    primary: '#42e39c',
    primaryBright: '#b8ffdf',
    primaryDim: 'rgba(66, 227, 156, 0.38)',
    primaryGlow: 'rgba(56, 240, 162, 0.5)',
    sacredCore: '#e8fff5',
    sacredGlow: '#48f5a8',
    branchSafe: '#ffd166',
    branchWarn: '#ff8533',
    branchCritical: '#ff2b3d',
    pruneFlash: '#9a7dff',
    redlineColor: '#ff323e',
    redlineGlow: 'rgba(255, 50, 62, 0.75)',
    textPrimary: '#cbffea',
    textMuted: 'rgba(110, 222, 173, 0.65)',
    panelBg: 'rgba(5, 22, 16, 0.78)',
    panelBorder: 'rgba(66, 227, 156, 0.34)',
    bezelAccent: '#48b885',
    missMinutes: '#ff922e',
  },
  'tempad-copper': {
    id: 'tempad-copper',
    name: 'TemPad Tactical',
    designation: 'FIELD UNIT // TEMPAD MK-IV',
    bgInner: '#21140d',
    bgOuter: '#090402',
    gridColor: 'rgba(255, 132, 66, 0.095)',
    gridMajorColor: 'rgba(255, 132, 66, 0.24)',
    primary: '#ff8040',
    primaryBright: '#ffd0b3',
    primaryDim: 'rgba(255, 128, 64, 0.4)',
    primaryGlow: 'rgba(255, 124, 56, 0.55)',
    sacredCore: '#fff1e6',
    sacredGlow: '#ff8642',
    branchSafe: '#ffaa5c',
    branchWarn: '#ff5e2b',
    branchCritical: '#ff1f38',
    pruneFlash: '#c68aff',
    redlineColor: '#ff2638',
    redlineGlow: 'rgba(255, 38, 56, 0.75)',
    textPrimary: '#ffd9c2',
    textMuted: 'rgba(255, 160, 112, 0.66)',
    panelBg: 'rgba(30, 14, 8, 0.78)',
    panelBorder: 'rgba(255, 132, 66, 0.38)',
    bezelAccent: '#e06c38',
    missMinutes: '#ff7726',
  },
  'critical-crimson': {
    id: 'critical-crimson',
    name: 'Redline Alert',
    designation: 'EMERGENCY OVERRIDE // CODE 00',
    bgInner: '#24070a',
    bgOuter: '#090103',
    gridColor: 'rgba(255, 64, 72, 0.1)',
    gridMajorColor: 'rgba(255, 64, 72, 0.26)',
    primary: '#ff4754',
    primaryBright: '#ffd1d5',
    primaryDim: 'rgba(255, 71, 84, 0.42)',
    primaryGlow: 'rgba(255, 58, 74, 0.6)',
    sacredCore: '#fff0f2',
    sacredGlow: '#ff5260',
    branchSafe: '#ff9c54',
    branchWarn: '#ff5c38',
    branchCritical: '#ff1728',
    pruneFlash: '#d69eff',
    redlineColor: '#ff1728',
    redlineGlow: 'rgba(255, 23, 40, 0.85)',
    textPrimary: '#ffd9dd',
    textMuted: 'rgba(255, 138, 148, 0.7)',
    panelBg: 'rgba(34, 6, 10, 0.8)',
    panelBorder: 'rgba(255, 71, 84, 0.42)',
    bezelAccent: '#d93644',
    missMinutes: '#ff8a38',
  },
};

/**
 * Resolves a theme by name, falling back safely to 'tva-amber'.
 * @param {string} name
 */
function getTheme(name) {
  return THEMES[name] || THEMES['tva-amber'];
}

// ---- src\audio.js ----
/**
 * Zero-dependency Web Audio synthesizer for authentic retro CRT hum,
 * tactile switch clicks, branch chimes, Redline klaxons, and Reset Charge sweeps.
 */

class TvaAudioEngine {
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

// ---- src\renderers\crt-effects.js ----
/**
 * Shared high-DPI canvas primitives, TVA seal vector rendering,
 * phosphor grid systems, and CRT scanline/vignette effects.
 */

const FONT_MONO = '"IBM Plex Mono", "JetBrains Mono", "Cascadia Mono", "Consolas", "Courier New", monospace';
const FONT_DISPLAY = '"Space Grotesk", "Eurostile", "Segoe UI", system-ui, sans-serif';

/**
 * Draws a crisp retro-futuristic TVA geometric seal emblem.
 */
function drawTvaLogo(ctx, x, y, width, height, color, glowColor) {
  ctx.save();
  ctx.translate(x, y);

  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = Math.max(4, height * 0.25);
  }

  // Outer double pill/frame
  const r = Math.min(4, height * 0.18);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, height * 0.065);
  roundRectPath(ctx, 0, 0, width, height, r);
  ctx.stroke();

  // Inner top and bottom rules
  const padX = width * 0.1;
  const padY = height * 0.16;
  ctx.lineWidth = Math.max(1, height * 0.04);
  ctx.beginPath();
  ctx.moveTo(padX, padY);
  ctx.lineTo(width - padX, padY);
  ctx.moveTo(padX, height - padY);
  ctx.lineTo(width - padX, height - padY);
  ctx.stroke();

  // Bold geometric TVA lettering
  ctx.fillStyle = color;
  ctx.font = `800 ${Math.round(height * 0.56)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TVA', width / 2, height / 2 + height * 0.03);

  ctx.restore();
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawCornerBrackets(ctx, x, y, w, h, len, color, lineWidth = 1.5) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // Top-right
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // Bottom-right
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  // Bottom-left
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
  ctx.restore();
}

function drawCrtBackdrop(ctx, w, h, theme) {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const radius = Math.hypot(w, h) * 0.62;
  const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  bgGrad.addColorStop(0, theme.bgInner);
  bgGrad.addColorStop(0.72, theme.bgOuter);
  bgGrad.addColorStop(1, '#030201');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);
}

function drawCrispGrid(ctx, w, h, theme, opts = {}) {
  const stepX = opts.stepX || Math.max(36, Math.round(w / 18));
  const stepY = opts.stepY || Math.max(32, Math.round(h / 12));
  const topPad = opts.topPad || 0;
  const bottomPad = opts.bottomPad || 0;

  ctx.save();
  ctx.lineWidth = 1;

  // Minor grid
  ctx.strokeStyle = theme.gridColor;
  ctx.beginPath();
  for (let x = stepX; x < w; x += stepX) {
    const px = Math.round(x) + 0.5;
    ctx.moveTo(px, topPad);
    ctx.lineTo(px, h - bottomPad);
  }
  for (let y = topPad + stepY; y < h - bottomPad; y += stepY) {
    const py = Math.round(y) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
  }
  ctx.stroke();

  // Major crosshairs every 3 cells
  ctx.strokeStyle = theme.gridMajorColor;
  ctx.beginPath();
  for (let x = stepX * 3; x < w; x += stepX * 3) {
    const px = Math.round(x) + 0.5;
    for (let y = topPad + stepY * 2; y < h - bottomPad; y += stepY * 2) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(px - 4, py);
      ctx.lineTo(px + 4, py);
      ctx.moveTo(px, py - 4);
      ctx.lineTo(px, py + 4);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Truncates text with an ellipsis so it fits cleanly inside maxWidth.
 */
function fitText(ctx, text, maxWidth) {
  if (maxWidth <= 8) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out.length > 0 ? `${out}…` : '';
}

function drawHeaderStrip(ctx, w, theme, state, modeTitle) {
  const h = Math.max(32, Math.min(46, Math.round(w * 0.044)));
  ctx.save();

  ctx.fillStyle = theme.panelBg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, h + 0.5);
  ctx.lineTo(w, h + 0.5);
  ctx.stroke();

  const pad = Math.max(10, Math.round(w * 0.018));
  const logoH = Math.round(h * 0.6);
  const logoW = Math.round(logoH * 1.85);
  drawTvaLogo(ctx, pad, (h - logoH) / 2, logoW, logoH, theme.primaryBright, theme.primaryGlow);

  const compact = w < 560;
  const fontSize = Math.max(9, Math.min(13, Math.round(w * 0.0125)));

  // Right status pill measured first so left title never overlaps it
  const hasCritical = state.branches.some((b) => !b.pruning && b.amplitude >= state.redline) || state.loomLoad > 100;
  const statusText = hasCritical
    ? (compact ? 'CRITICAL' : 'NEXUS CRITICAL')
    : state.branches.some((b) => !b.pruning)
      ? (compact ? 'VARIANCE' : 'VARIANCE DETECTED')
      : (compact ? 'NOMINAL' : 'TIMELINE NOMINAL');
  const statusColor = hasCritical ? theme.redlineColor : theme.primaryBright;

  ctx.font = `700 ${Math.max(8, fontSize - 1)}px ${FONT_MONO}`;
  const statusLabel = `● ${statusText}`;
  const tcLabel = `TC ${formatTimecode(state.time)}`;
  const statusW = ctx.measureText(statusLabel).width;
  ctx.font = `500 ${Math.max(8, fontSize - 2)}px ${FONT_MONO}`;
  const tcW = ctx.measureText(tcLabel).width;
  const rightReserved = Math.max(statusW, tcW) + pad + 14;

  const titleX = pad + logoW + 10;
  const maxLeftW = Math.max(40, w - titleX - rightReserved);

  ctx.save();
  ctx.beginPath();
  ctx.rect(titleX, 0, maxLeftW, h);
  ctx.clip();

  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 ${fontSize}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, modeTitle, maxLeftW), titleX, h * 0.36);

  ctx.fillStyle = theme.textMuted;
  ctx.font = `500 ${Math.max(8, fontSize - 2)}px ${FONT_MONO}`;
  const subText = compact ? state.unitId : `${state.unitId}  //  ${state.timelineId}`;
  ctx.fillText(fitText(ctx, subText, maxLeftW), titleX, h * 0.72);
  ctx.restore();

  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.max(8, fontSize - 1)}px ${FONT_MONO}`;
  const blinkOn = !hasCritical || Math.floor(state.time * 4.5) % 2 === 0;

  if (blinkOn) {
    ctx.fillStyle = statusColor;
    if (hasCritical) {
      ctx.shadowColor = theme.redlineGlow;
      ctx.shadowBlur = 10;
    }
    ctx.fillText(statusLabel, w - pad, h * 0.36);
  }

  ctx.shadowBlur = 0;
  ctx.fillStyle = theme.textMuted;
  ctx.font = `500 ${Math.max(8, fontSize - 2)}px ${FONT_MONO}`;
  ctx.fillText(tcLabel, w - pad, h * 0.72);

  ctx.restore();
  return h;
}

function drawScanlinesAndVignette(ctx, w, h, scanlineIntensity, curvature, time, theme) {
  ctx.save();

  if (scanlineIntensity > 0.01) {
    const alpha = Math.min(0.45, scanlineIntensity * 0.38);
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    const step = w > 1800 ? 4 : 3;
    for (let y = 0; y < h; y += step) {
      ctx.fillRect(0, y, w, 1);
    }

    // Subtle rolling CRT vertical retrace beam
    const scanY = ((time * 54) % (h + 120)) - 60;
    const beam = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    beam.addColorStop(0, 'rgba(255,255,255,0)');
    beam.addColorStop(0.5, theme.primaryDim.replace(/[\d.]+\)$/, '0.07)'));
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, scanY - 40, w, 80);
  }

  if (curvature) {
    // CRT glass edge darkening / vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.36,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.56
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.75, 'rgba(0, 0, 0, 0.16)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // Subtle upper-left curved CRT glass sheen
    const sheen = ctx.createLinearGradient(0, 0, w * 0.45, h * 0.35);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.012)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

function formatTimecode(seconds) {
  const totalFrames = Math.floor(seconds * 24);
  const ff = String(totalFrames % 24).padStart(2, '0');
  const s = Math.floor(seconds) % 60;
  const m = Math.floor(seconds / 60) % 60;
  const hh = String(Math.floor(seconds / 3600) % 99).padStart(2, '0');
  return `${hh}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${ff}`;
}

// ---- src\renderers\sacred-timeline.js ----
/**
 * Evaluates a point along the gently undulating Sacred Timeline baseline.
 */
function sacredWaveY(x, w, centerY, time, instability = 0) {
  const nx = x / w;
  const amp = 3.2 + instability * 5.5;
  return (
    centerY +
    Math.sin(nx * Math.PI * 5 - time * 1.45) * amp +
    Math.cos(nx * Math.PI * 11 - time * 2.3) * (amp * 0.38)
  );
}

/**
 * Renders Mode 1: Season 1 TVA Sacred Timeline & Redline Branch Monitor.
 * Returns interactive hit regions for branches and prune actions.
 */
function renderSacredTimeline(ctx, w, h, theme, state) {
  const hitRegions = [];
  drawCrtBackdrop(ctx, w, h, theme);

  const headerH = drawHeaderStrip(
    ctx,
    w,
    theme,
    state,
    'SACRED TIMELINE // BRANCHING MONITOR'
  );
  const footerH = Math.max(34, Math.min(48, Math.round(h * 0.095)));
  const plotTop = headerH + 6;
  const plotBottom = h - footerH - 6;
  const plotH = Math.max(80, plotBottom - plotTop);
  const centerY = plotTop + plotH * 0.48;
  const maxSpan = Math.max(32, plotH * 0.365);

  drawCrispGrid(ctx, w, h, theme, { topPad: headerH, bottomPad: footerH });

  const redlineOffset = maxSpan * state.redline;
  const upperRedY = centerY - redlineOffset;
  const lowerRedY = centerY + redlineOffset;

  // Compute global instability from non-pruning branches
  const activeBranches = state.branches.filter((b) => !b.pruning);
  const maxAmp = activeBranches.reduce((m, b) => Math.max(m, b.amplitude), 0);
  const instability = Math.min(1, maxAmp / Math.max(0.2, state.redline));

  // 1. Redline Threshold Danger Zones + Regimented TVA Indicator Bars
  drawRedlineBands(ctx, w, upperRedY, lowerRedY, plotTop, plotBottom, theme, state);

  // 2. Time-slice vertical markers & bottom ruler
  drawTimeRuler(ctx, w, plotBottom, theme, state);

  // 3. Sacred Timeline Stream (dual-filament golden/phosphor weave + chronon particles)
  drawSacredStream(ctx, w, centerY, theme, state, instability);

  // 4. Branches + Sub-twigs + Reset Charge Pruning + Telemetry Tags
  const sortedBranches = [...state.branches].sort((a, b) => (a.selected ? 1 : 0) - (b.selected ? 1 : 0));
  for (const branch of sortedBranches) {
    const regions = drawTimelineBranch(
      ctx,
      w,
      centerY,
      maxSpan,
      plotTop,
      plotBottom,
      theme,
      state,
      branch,
      instability
    );
    hitRegions.push(...regions);
  }

  // 5. Bottom TVA Telemetry Footer Strip
  drawFooterTelemetry(ctx, w, h, footerH, theme, state, activeBranches, maxAmp);

  // 6. Crisp CRT Scanlines & Glass Vignette
  drawScanlinesAndVignette(ctx, w, h, state.scanlines, state.curvature, state.time, theme);

  return hitRegions;
}

function drawRedlineBands(ctx, w, upperRedY, lowerRedY, plotTop, plotBottom, theme, state) {
  ctx.save();

  // Subtle danger wash past redline
  const upperGrad = ctx.createLinearGradient(0, plotTop, 0, upperRedY);
  upperGrad.addColorStop(0, 'rgba(255, 35, 35, 0.14)');
  upperGrad.addColorStop(1, 'rgba(255, 35, 35, 0.015)');
  ctx.fillStyle = upperGrad;
  ctx.fillRect(0, plotTop, w, Math.max(0, upperRedY - plotTop));

  const lowerGrad = ctx.createLinearGradient(0, lowerRedY, 0, plotBottom);
  lowerGrad.addColorStop(0, 'rgba(255, 35, 35, 0.015)');
  lowerGrad.addColorStop(1, 'rgba(255, 35, 35, 0.14)');
  ctx.fillStyle = lowerGrad;
  ctx.fillRect(0, lowerRedY, w, Math.max(0, plotBottom - lowerRedY));

  // Crisp Redline horizontal boundary lines
  ctx.strokeStyle = theme.redlineColor;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, Math.round(upperRedY) + 0.5);
  ctx.lineTo(w, Math.round(upperRedY) + 0.5);
  ctx.moveTo(0, Math.round(lowerRedY) + 0.5);
  ctx.lineTo(w, Math.round(lowerRedY) + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Regimented TVA threshold pill segments across width
  const segCount = Math.max(18, Math.min(34, Math.floor(w / 30)));
  const marginX = 24;
  const usableW = w - marginX * 2;
  const step = usableW / segCount;
  const barW = Math.max(6, step * 0.52);
  const barH = 4;
  const hardBlink = Math.floor(state.time * 7.5) % 2 === 0;

  for (let i = 0; i < segCount; i++) {
    const bx = marginX + i * step + (step - barW) * 0.5;
    const normX = (bx + barW * 0.5) / w;

    for (const dir of [-1, 1]) {
      const by = dir === -1 ? upperRedY - 10 : lowerRedY + 6;
      // Find closest active branch on this hemisphere near normX
      let maxProximity = 0;
      for (const b of state.branches) {
        if (b.pruning || b.direction !== dir) continue;
        const tipX = Math.min(0.95, b.originX + b.reachX);
        const dist = Math.abs(normX - tipX);
        if (dist < 0.14) {
          const proximity = (b.amplitude / state.redline) * (1 - dist / 0.14);
          maxProximity = Math.max(maxProximity, proximity);
        }
      }

      if (maxProximity >= 0.92) {
        ctx.fillStyle = hardBlink ? theme.redlineColor : 'rgba(255, 45, 40, 0.2)';
        ctx.shadowColor = hardBlink ? theme.redlineGlow : 'transparent';
        ctx.shadowBlur = hardBlink ? 8 : 0;
      } else if (maxProximity >= 0.62) {
        ctx.fillStyle = theme.branchWarn;
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = theme.primaryDim;
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(bx, by, barW, barH);
    }
  }

  ctx.shadowBlur = 0;
  const compact = w < 540;
  const sigmaLimit = (state.redline * 5.0).toFixed(2);
  const labelFont = Math.max(8, Math.min(11, Math.round(w * 0.011)));
  ctx.font = `700 ${labelFont}px ${FONT_MONO}`;
  ctx.fillStyle = theme.redlineColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    compact ? `▲ REDLINE +${sigmaLimit}σ` : `▲ REDLINE THRESHOLD (+${sigmaLimit}σ)`,
    12,
    Math.max(plotTop + labelFont + 2, upperRedY - 13)
  );

  ctx.textBaseline = 'top';
  ctx.fillText(
    compact ? `▼ REDLINE -${sigmaLimit}σ` : `▼ REDLINE THRESHOLD (-${sigmaLimit}σ)`,
    12,
    Math.min(plotBottom - 28, lowerRedY + 13)
  );

  ctx.restore();
}

function drawTimeRuler(ctx, w, plotBottom, theme, state) {
  ctx.save();
  const compact = w < 540;
  const labels = compact
    ? ['T-04.0', 'PRESENT // 0.0', 'T+04.0']
    : ['T-06.0', 'T-04.0', 'T-02.0', 'PRESENT // 0.0', 'T+02.0', 'T+04.0', 'T+06.0'];
  const midIdx = Math.floor(labels.length / 2);
  const fontSize = Math.max(8, Math.min(10, Math.round(w * 0.0095)));
  ctx.font = `500 ${fontSize}px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  for (let i = 0; i < labels.length; i++) {
    const t = (i + 0.5) / labels.length;
    const x = w * t;
    ctx.fillStyle = i === midIdx ? theme.primaryBright : theme.textMuted;
    ctx.fillText(labels[i], x, plotBottom - 1);

    ctx.strokeStyle = i === midIdx ? theme.primary : theme.gridMajorColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, plotBottom - 14);
    ctx.lineTo(Math.round(x) + 0.5, plotBottom - 10);
    ctx.stroke();
  }

  // Subtle sweeping temporal scanner marker
  const scanX = ((state.time * 0.085) % 1) * w;
  ctx.strokeStyle = theme.primaryDim;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(scanX, plotBottom - 18);
  ctx.lineTo(scanX, plotBottom - 10);
  ctx.stroke();

  ctx.restore();
}

function drawSacredStream(ctx, w, centerY, theme, state, instability) {
  ctx.save();
  const segments = Math.max(80, Math.round(w / 8));

  const traceMain = (phaseOffset = 0, ampScale = 1) => {
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const x = (i / segments) * w;
      let y = sacredWaveY(x, w, centerY, state.time, instability);
      if (ampScale !== 0) {
        y += Math.sin((x / w) * Math.PI * 14 - state.time * 2.8 + phaseOffset) * (2.6 * ampScale);
      }
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  };

  // Outer phosphor bloom
  ctx.strokeStyle = theme.sacredGlow;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 12;
  traceMain(0, 0);
  ctx.stroke();

  // Secondary harmonic weave strand
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = theme.primary;
  traceMain(1.6, 1.0);
  ctx.stroke();

  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = theme.primaryBright;
  traceMain(4.1, -0.8);
  ctx.stroke();

  // Inner bright Sacred Timeline core
  ctx.globalAlpha = 1;
  ctx.shadowColor = theme.sacredGlow;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = theme.sacredCore;
  ctx.lineWidth = 2.6;
  traceMain(0, 0);
  ctx.stroke();

  // Flowing chronon particles along the Sacred Timeline
  ctx.shadowBlur = 8;
  for (let p = 0; p < 16; p++) {
    const px = (((p / 16) + state.time * (0.045 + (p % 3) * 0.012)) % 1) * w;
    const py = sacredWaveY(px, w, centerY, state.time, instability);
    const rad = 1.4 + (p % 3) * 0.6;
    ctx.fillStyle = p % 4 === 0 ? '#ffffff' : theme.primaryBright;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTimelineBranch(
  ctx,
  w,
  centerY,
  maxSpan,
  plotTop,
  plotBottom,
  theme,
  state,
  branch,
  instability
) {
  const regions = [];
  ctx.save();

  const ox = branch.originX * w;
  const oy = sacredWaveY(ox, w, centerY, state.time, instability);
  const reachPx = Math.max(70, branch.reachX * w);
  const tipX = Math.min(w - 18, ox + reachPx);
  const deviation = branch.amplitude * maxSpan * branch.direction;
  const liveWobble = Math.sin(state.time * 3.2 + branch.phase) * 3.5;
  const tipY = Math.max(plotTop + 18, Math.min(plotBottom - 22, oy + deviation + liveWobble));

  const ratio = branch.amplitude / Math.max(0.1, state.redline);
  const isCritical = ratio >= 1.0;
  const isWarn = ratio >= 0.72 && !isCritical;
  const baseColor = branch.pruning
    ? theme.pruneFlash
    : isCritical
      ? theme.branchCritical
      : isWarn
        ? theme.branchWarn
        : theme.branchSafe;

  const alpha = branch.pruning ? Math.max(0, 1 - branch.pruneProgress) : 1;
  ctx.globalAlpha = alpha;

  // Compute organic multi-point cubic curve
  const pts = [];
  const steps = 26;
  const ctrl1X = ox + (tipX - ox) * 0.34;
  const ctrl1Y = oy + deviation * 0.14;
  const ctrl2X = ox + (tipX - ox) * 0.62;
  const ctrl2Y = tipY - deviation * 0.08;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (branch.pruning && t > 1 - branch.pruneProgress) break;
    const mt = 1 - t;
    let px =
      mt * mt * mt * ox +
      3 * mt * mt * t * ctrl1X +
      3 * mt * t * t * ctrl2X +
      t * t * t * tipX;
    let py =
      mt * mt * mt * oy +
      3 * mt * mt * t * ctrl1Y +
      3 * mt * t * t * ctrl2Y +
      t * t * t * tipY;
    // Organic living energy ripple (zero at origin, growing toward tip)
    py += Math.sin(t * 9 - state.time * 4.2 + branch.phase) * (2.6 * t);
    pts.push({ x: px, y: py });
  }

  if (pts.length > 1) {
    // Outer glow
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = branch.selected ? 9 : 6.5;
    ctx.globalAlpha = alpha * (isCritical ? 0.36 : 0.24);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // Main branch strand
    ctx.globalAlpha = alpha;
    ctx.shadowColor = baseColor;
    ctx.shadowBlur = branch.selected ? 16 : 10;
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = branch.selected ? 3.2 : 2.3;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // Bright hot inner line
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isCritical ? '#ffd6d9' : theme.sacredCore;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // Sub-twigs sprouting off main branch when amplitude >= 0.45
    if (branch.amplitude > 0.45 && pts.length > 14 && !branch.pruning) {
      const forkIdx = Math.floor(pts.length * 0.56);
      const fp = pts[forkIdx];
      const subEndX = Math.min(w - 14, fp.x + reachPx * 0.34);
      const subEndY = Math.max(
        plotTop + 14,
        Math.min(plotBottom - 16, fp.y + branch.direction * maxSpan * 0.16)
      );
      ctx.strokeStyle = baseColor;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = alpha * 0.72;
      ctx.beginPath();
      ctx.moveTo(fp.x, fp.y);
      ctx.quadraticCurveTo(fp.x + reachPx * 0.16, fp.y, subEndX, subEndY);
      ctx.stroke();
    }

    const endPt = pts[pts.length - 1];

    // Origin anchor node
    ctx.globalAlpha = alpha;
    ctx.fillStyle = theme.sacredCore;
    ctx.beginPath();
    ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Tip node / Reset Charge disintegration ring
    if (branch.pruning) {
      ctx.shadowColor = theme.pruneFlash;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      const ringR = 5 + Math.sin(branch.pruneProgress * Math.PI) * 14;
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, ringR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const pulse = 1 + Math.sin(state.time * (isCritical ? 10 : 4) + branch.phase) * 0.35;
      ctx.fillStyle = baseColor;
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, (branch.selected ? 5.2 : 4) * pulse, 0, Math.PI * 2);
      ctx.fill();

      if (isCritical || branch.selected) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = isCritical ? theme.redlineColor : theme.primaryBright;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, 10 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Floating Branch Telemetry Tag
      const cardW = Math.min(182, Math.max(138, Math.round(w * 0.18)));
      const cardH = branch.selected || isCritical ? 44 : 32;
      let cardX = endPt.x + 12;
      if (cardX + cardW > w - 10) cardX = endPt.x - cardW - 12;
      cardX = Math.max(8, cardX);

      let cardY = endPt.y - cardH / 2;
      cardY = Math.max(plotTop + 18, Math.min(plotBottom - cardH - 18, cardY));

      // Connector leader line
      ctx.shadowBlur = 0;
      ctx.strokeStyle = baseColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(endPt.x, endPt.y);
      ctx.lineTo(cardX > endPt.x ? cardX : cardX + cardW, cardY + cardH / 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.panelBg;
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 3);
      ctx.fill();

      ctx.strokeStyle = branch.selected ? theme.primaryBright : baseColor;
      ctx.lineWidth = branch.selected ? 1.6 : 1;
      ctx.stroke();

      const sigma = (branch.amplitude * 5.0 * branch.direction).toFixed(2);
      const pct = Math.round(ratio * 100);
      const fSize = Math.max(9, Math.min(11, Math.round(w * 0.0105)));

      ctx.fillStyle = baseColor;
      ctx.font = `700 ${fSize}px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(branch.label, cardX + 7, cardY + 5);

      ctx.fillStyle = theme.textPrimary;
      ctx.textAlign = 'right';
      ctx.fillText(`${pct}%`, cardX + cardW - 7, cardY + 5);

      ctx.fillStyle = theme.textMuted;
      ctx.font = `500 ${Math.max(8, fSize - 1)}px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, `${branch.realityCode}  ${sigma}σ`, cardW - 14), cardX + 7, cardY + 18);

      // Clickable branch region
      regions.push({
        id: branch.id,
        type: 'branch',
        x: cardX,
        y: cardY,
        w: cardW,
        h: cardH,
        data: branch,
      });
      // Also allow clicking near branch tip directly
      regions.push({
        id: branch.id,
        type: 'branch',
        x: endPt.x - 16,
        y: endPt.y - 16,
        w: 32,
        h: 32,
        data: branch,
      });

      if ((branch.selected || isCritical) && state.interactive) {
        const btnW = 54;
        const btnH = 14;
        const btnX = cardX + cardW - btnW - 6;
        const btnY = cardY + cardH - btnH - 4;
        ctx.fillStyle = isCritical ? 'rgba(255, 45, 45, 0.25)' : 'rgba(245, 168, 52, 0.2)';
        ctx.strokeStyle = isCritical ? theme.redlineColor : theme.primary;
        ctx.lineWidth = 1;
        roundRectPath(ctx, btnX, btnY, btnW, btnH, 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = theme.textPrimary;
        ctx.font = `700 8px ${FONT_MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('PRUNE', btnX + btnW / 2, btnY + btnH / 2 + 0.5);

        regions.push({
          id: branch.id,
          type: 'prune-btn',
          x: btnX,
          y: btnY,
          w: btnW,
          h: btnH,
          data: branch,
        });
      }
    }
  }

  ctx.restore();
  return regions;
}

function drawFooterTelemetry(ctx, w, h, footerH, theme, state, activeBranches, maxAmp) {
  ctx.save();
  const y = h - footerH;
  ctx.fillStyle = theme.panelBg;
  ctx.fillRect(0, y, w, footerH);

  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y + 0.5);
  ctx.lineTo(w, y + 0.5);
  ctx.stroke();

  const integrity = Math.max(0, Math.min(100, 100 - activeBranches.reduce((s, b) => s + b.amplitude * 18, 0)));
  const critCount = activeBranches.filter((b) => b.amplitude >= state.redline).length;
  const peakSigma = (maxAmp * 5.0).toFixed(2);

  const compact = w < 540;
  const cells = compact
    ? [
        { label: 'INTEGRITY', value: `${integrity.toFixed(1)}%`, alert: integrity < 55 },
        { label: 'BRANCHES', value: `${activeBranches.length} (${critCount}C)`, alert: critCount > 0 },
        { label: 'VARIANCE', value: `±${peakSigma}σ`, alert: maxAmp >= state.redline },
        { label: 'PRUNED', value: `${state.prunedCount}`, alert: false },
      ]
    : [
        { label: 'SACRED INTEGRITY', value: `${integrity.toFixed(1)}%`, alert: integrity < 55 },
        { label: 'NEXUS BRANCHES', value: `${activeBranches.length} ACTIVE (${critCount} CRIT)`, alert: critCount > 0 },
        { label: 'PEAK VARIANCE', value: `±${peakSigma}σ`, alert: maxAmp >= state.redline },
        { label: 'RESET CHARGES', value: `${state.prunedCount} DETONATED`, alert: false },
      ];

  const cellW = w / cells.length;
  const fLabel = Math.max(7, Math.min(10, Math.round(w * 0.0092)));
  const fVal = Math.max(9, Math.min(13, Math.round(w * 0.012)));

  cells.forEach((cell, idx) => {
    const cx = idx * cellW;
    if (idx > 0) {
      ctx.strokeStyle = theme.panelBorder;
      ctx.beginPath();
      ctx.moveTo(Math.round(cx) + 0.5, y + 6);
      ctx.lineTo(Math.round(cx) + 0.5, h - 6);
      ctx.stroke();
    }

    drawCornerBrackets(ctx, cx + 5, y + 4, cellW - 10, footerH - 8, 4, theme.primaryDim, 1);

    const maxCellTextW = Math.max(24, cellW - 22);
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${fLabel}px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fitText(ctx, cell.label, maxCellTextW), cx + 11, y + 6);

    ctx.fillStyle = cell.alert ? theme.redlineColor : theme.primaryBright;
    ctx.font = `700 ${fVal}px ${FONT_MONO}`;
    ctx.fillText(fitText(ctx, cell.value, maxCellTextW), cx + 11, y + 17);
  });

  ctx.restore();
}

// ---- src\renderers\temporal-loom.js ----
/**
 * Renders Mode 2: Season 2 TVA Engineering / Temporal Loom Monitor.
 * Displays raw multiverse strands feeding into concentric Loom aperture rings,
 * braided Sacred Timeline output, radiation gauges, and throughput multiplier.
 */
function renderTemporalLoom(ctx, w, h, theme, state) {
  const hitRegions = [];
  drawCrtBackdrop(ctx, w, h, theme);

  const headerH = drawHeaderStrip(
    ctx,
    w,
    theme,
    state,
    'TEMPORAL LOOM // THROUGHPUT & CONTAINMENT'
  );
  const footerH = Math.max(36, Math.min(48, Math.round(h * 0.095)));
  const top = headerH + 8;
  const bottom = h - footerH - 8;
  const areaH = Math.max(100, bottom - top);

  drawCrispGrid(ctx, w, h, theme, { topPad: headerH, bottomPad: footerH });

  const activeCount = state.branches.filter((b) => !b.pruning).length;
  const effectiveLoad = Math.min(160, state.loomLoad + activeCount * 9);
  const isOverload = effectiveLoad > 100;
  const strain = Math.min(1.5, effectiveLoad / 100);

  // Side Telemetry Panels
  const sideW = Math.max(96, Math.min(190, Math.round(w * 0.23)));
  const centerX = w * 0.5;
  const centerY = top + areaH * 0.5;
  const loomRadius = Math.max(36, Math.min(areaH * 0.37, (w - sideW * 2) * 0.23));

  // 1. Raw Multiverse Threads entering from the left -> Loom Core -> Braided Timeline exiting right
  const intakeStartX = sideW + 14;
  const intakeEndX = centerX - loomRadius * 0.65;
  const outStartX = centerX + loomRadius * 0.65;
  const outEndX = w - sideW - 14;

  const strandCount = Math.max(7, Math.min(26, 7 + activeCount * 3 + Math.floor(effectiveLoad / 12)));
  drawLoomThreads(
    ctx,
    intakeStartX,
    intakeEndX,
    outStartX,
    outEndX,
    centerY,
    areaH,
    strandCount,
    strain,
    isOverload,
    theme,
    state
  );

  // 2. Concentric Temporal Loom Rings & Aperture Blades
  drawLoomRings(ctx, centerX, centerY, loomRadius, strain, isOverload, theme, state);

  // 3. Left & Right Engineering Telemetry Columns
  drawLeftLoomPanel(ctx, 12, top, sideW - 16, areaH, effectiveLoad, isOverload, theme, state);
  const purgeBtn = drawRightLoomPanel(
    ctx,
    w - sideW + 4,
    top,
    sideW - 16,
    areaH,
    effectiveLoad,
    activeCount,
    isOverload,
    theme,
    state
  );
  if (purgeBtn) hitRegions.push(purgeBtn);

  // 4. Overload Banner if exceeding 100%
  if (isOverload) {
    const blink = Math.floor(state.time * 6) % 2 === 0;
    if (blink) {
      ctx.save();
      const bw = Math.min(340, w * 0.44);
      const bh = 24;
      const bx = centerX - bw / 2;
      const by = top + 6;
      ctx.fillStyle = 'rgba(255, 24, 34, 0.24)';
      ctx.strokeStyle = theme.redlineColor;
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, bx, by, bw, bh, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffdce0';
      ctx.font = `700 ${Math.max(9, Math.min(11, Math.round(w * 0.011)))}px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚠ LOOM CAPACITY EXCEEDED — TEMPORAL RADIATION CRITICAL', centerX, by + bh / 2);
      ctx.restore();
    }
  }

  // 5. Bottom Loom Summary Bar
  drawLoomFooter(ctx, w, h, footerH, effectiveLoad, isOverload, theme, state);

  drawScanlinesAndVignette(ctx, w, h, state.scanlines, state.curvature, state.time, theme);
  return hitRegions;
}

function drawLoomThreads(
  ctx,
  inStartX,
  inEndX,
  outStartX,
  outEndX,
  centerY,
  areaH,
  strandCount,
  strain,
  isOverload,
  theme,
  state
) {
  ctx.save();
  const spreadH = areaH * (0.44 + Math.min(0.42, strain * 0.28));

  // Incoming raw multiverse strands (left -> Loom throat)
  for (let i = 0; i < strandCount; i++) {
    const norm = strandCount === 1 ? 0 : (i / (strandCount - 1)) * 2 - 1;
    const startY = centerY + norm * spreadH * 0.52;
    const endY = centerY + norm * 8 * strain;

    const paletteIdx = i % 4;
    const color = isOverload && i % 3 === 0
      ? theme.redlineColor
      : paletteIdx === 0
        ? theme.primaryBright
        : paletteIdx === 1
          ? theme.primary
          : paletteIdx === 2
            ? theme.branchSafe
            : theme.branchWarn;

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45 + (i % 3) * 0.16;
    ctx.lineWidth = i % 5 === 0 ? 1.8 : 1.1;

    ctx.beginPath();
    const steps = 22;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = inStartX + (inEndX - inStartX) * t;
      const funnel = Math.pow(1 - t, 1.35);
      const jitter =
        Math.sin(t * 7.5 - state.time * (2.6 + (i % 4) * 0.5) + i * 0.9) *
        (8 + strain * 10) *
        funnel;
      const y = centerY + (startY - centerY) * funnel + (endY - centerY) * (1 - funnel) + jitter;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Outgoing woven Sacred Timeline (Loom exit -> right)
  const outSteps = 28;
  const traceOut = (offset) => {
    ctx.beginPath();
    for (let s = 0; s <= outSteps; s++) {
      const t = s / outSteps;
      const x = outStartX + (outEndX - outStartX) * t;
      const expand = Math.min(1, t * 2.2);
      const wobble =
        Math.sin(t * 10 - state.time * (3.4 + strain * 2) + offset) *
        (isOverload ? 11 : 4.2) *
        expand;
      const y = centerY + wobble;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  };

  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = isOverload ? theme.redlineColor : theme.sacredGlow;
  ctx.lineWidth = 10;
  traceOut(0);
  ctx.stroke();

  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = 2.2;
  traceOut(1.8);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.shadowColor = isOverload ? theme.redlineGlow : theme.sacredGlow;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = theme.sacredCore;
  ctx.lineWidth = 2.8;
  traceOut(0);
  ctx.stroke();

  ctx.restore();
}

function drawLoomRings(ctx, cx, cy, r, strain, isOverload, theme, state) {
  ctx.save();

  const shakeX = isOverload ? Math.sin(state.time * 43) * 1.8 : 0;
  const shakeY = isOverload ? Math.cos(state.time * 37) * 1.4 : 0;
  ctx.translate(cx + shakeX, cy + shakeY);

  // Core plasma aura
  const coreGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15);
  coreGlow.addColorStop(0, isOverload ? 'rgba(255, 110, 90, 0.72)' : theme.primaryGlow);
  coreGlow.addColorStop(0.45, theme.primaryDim);
  coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Outer calibrated degree ring
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  const tickCount = 36;
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2 + state.time * 0.14;
    const inner = i % 3 === 0 ? r - 9 : r - 5;
    ctx.strokeStyle = i % 3 === 0 ? theme.primaryBright : theme.primaryDim;
    ctx.lineWidth = i % 3 === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // Middle segmented rotating containment arcs
  const midR = r * 0.74;
  const spinSpeed = 0.65 + strain * 1.1;
  ctx.lineWidth = 4;
  for (let seg = 0; seg < 6; seg++) {
    const a0 = state.time * spinSpeed + (seg * Math.PI) / 3;
    const a1 = a0 + Math.PI / 4.4;
    ctx.strokeStyle = isOverload && seg % 2 === 0 ? theme.redlineColor : theme.primaryBright;
    ctx.beginPath();
    ctx.arc(0, 0, midR, a0, a1);
    ctx.stroke();
  }

  // Inner counter-rotating ring
  const innerR = r * 0.46;
  ctx.lineWidth = 2.4;
  for (let seg = 0; seg < 4; seg++) {
    const a0 = -state.time * (spinSpeed * 1.5) + (seg * Math.PI) / 2;
    const a1 = a0 + Math.PI / 3.2;
    ctx.strokeStyle = isOverload ? '#ffd2d7' : theme.sacredCore;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, a0, a1);
    ctx.stroke();
  }

  // Overload electrical arcs
  if (isOverload) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    for (let bolt = 0; bolt < 3; bolt++) {
      const baseA = state.time * 9 + bolt * 2.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(baseA) * innerR, Math.sin(baseA) * innerR);
      const midA = baseA + 0.22;
      ctx.lineTo(Math.cos(midA) * midR * 0.95, Math.sin(midA) * midR * 0.95);
      ctx.lineTo(Math.cos(baseA + 0.08) * r, Math.sin(baseA + 0.08) * r);
      ctx.stroke();
    }
  }

  // Bright center Loom throat
  ctx.shadowColor = isOverload ? theme.redlineColor : theme.sacredGlow;
  ctx.shadowBlur = 18;
  ctx.fillStyle = theme.sacredCore;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(5, r * 0.14), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLeftLoomPanel(ctx, x, y, w, h, load, isOverload, theme, state) {
  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();
  drawCornerBrackets(ctx, x + 3, y + 3, w - 6, h - 6, 7, theme.primaryDim, 1);

  ctx.beginPath();
  ctx.rect(x + 4, y + 4, w - 8, h - 8);
  ctx.clip();

  const pad = Math.max(7, Math.min(10, Math.round(w * 0.07)));
  const fTitle = Math.max(7, Math.min(10, Math.round(w * 0.068)));
  const fVal = Math.max(10, Math.min(16, Math.round(w * 0.105)));
  const innerW = w - pad * 2;

  ctx.fillStyle = theme.textMuted;
  ctx.font = `700 ${fTitle}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitText(ctx, w < 120 ? 'THROUGHPUT' : 'THROUGHPUT MULT.', innerW), x + pad, y + pad);

  const multStr = load >= 145 ? '∞ OVERLOAD' : `${state.throughput.toFixed(2)}×`;
  ctx.fillStyle = isOverload ? theme.redlineColor : theme.primaryBright;
  ctx.font = `700 ${fVal}px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, multStr, innerW), x + pad, y + pad + 13);

  // Segmented vertical load gauge
  const barTop = y + pad + 38;
  const barH = Math.max(28, h - 98);
  const barW = Math.max(12, Math.min(26, w * 0.2));
  const segments = Math.max(8, Math.min(16, Math.floor(barH / 7)));
  const segGap = 2.5;
  const segH = (barH - segGap * (segments - 1)) / segments;
  const filledSegs = Math.round((Math.min(130, load) / 130) * segments);

  for (let i = 0; i < segments; i++) {
    const segIdxFromBottom = segments - 1 - i;
    const sy = barTop + i * (segH + segGap);
    const active = segIdxFromBottom < filledSegs;
    const zoneRatio = segIdxFromBottom / segments;
    const segColor = zoneRatio > 0.76 ? theme.redlineColor : zoneRatio > 0.56 ? theme.branchWarn : theme.primary;
    ctx.fillStyle = active ? segColor : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(x + pad, sy, barW, segH);
  }

  // Labels alongside bar
  const metricX = x + pad + barW + 8;
  const metricW = Math.max(28, x + w - metricX - pad);
  ctx.fillStyle = theme.textMuted;
  ctx.font = `600 ${Math.max(7, fTitle - 1)}px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, 'LOAD', metricW), metricX, barTop);
  ctx.fillStyle = isOverload ? theme.redlineColor : theme.textPrimary;
  ctx.font = `700 ${Math.max(9, fVal - 2)}px ${FONT_MONO}`;
  ctx.fillText(`${Math.round(load)}%`, metricX, barTop + 12);

  ctx.fillStyle = theme.textMuted;
  ctx.font = `600 ${Math.max(7, fTitle - 1)}px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, 'RADIATION', metricW), metricX, barTop + 36);
  const radVal = (load * 1.42 + Math.sin(state.time * 4) * 3.1).toFixed(0);
  ctx.fillStyle = load > 95 ? theme.branchWarn : theme.textPrimary;
  ctx.font = `700 ${Math.max(9, fVal - 3)}px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, `${radVal} mSv`, metricW), metricX, barTop + 48);

  ctx.fillStyle = theme.textMuted;
  ctx.font = `600 ${Math.max(7, fTitle - 1)}px ${FONT_MONO}`;
  ctx.fillText('BLAST DOORS', x + pad, y + h - 30);
  ctx.fillStyle = isOverload ? theme.redlineColor : theme.primaryBright;
  ctx.font = `700 ${fTitle}px ${FONT_MONO}`;
  ctx.fillText(
    fitText(ctx, isOverload ? 'LOCKDOWN // SEALED' : 'NOMINAL // STANDBY', innerW),
    x + pad,
    y + h - 18
  );

  ctx.restore();
}

function drawRightLoomPanel(ctx, x, y, w, h, load, activeCount, isOverload, theme, state) {
  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();
  drawCornerBrackets(ctx, x + 3, y + 3, w - 6, h - 6, 7, theme.primaryDim, 1);

  ctx.beginPath();
  ctx.rect(x + 4, y + 4, w - 8, h - 8);
  ctx.clip();

  const pad = Math.max(7, Math.min(10, Math.round(w * 0.07)));
  const innerW = w - pad * 2;
  const fTitle = Math.max(7, Math.min(10, Math.round(w * 0.068)));
  const fVal = Math.max(9, Math.min(14, Math.round(w * 0.095)));

  const syncPct = Math.max(12, Math.min(99.9, 100 - Math.max(0, load - 65) * 0.9)).toFixed(1);
  const rows = [
    { k: 'LOOM SYNC', v: `${syncPct}%`, c: isOverload ? theme.redlineColor : theme.primaryBright },
    { k: 'RAW THREADS', v: `${(activeCount * 14 + load * 0.8).toFixed(0)} STRANDS`, c: theme.textPrimary },
    { k: 'COHERENCE', v: isOverload ? 'UNSTABLE' : 'COHERENT', c: isOverload ? theme.branchWarn : theme.primary },
    { k: 'SECTOR TEMP', v: `${(310 + load * 4.6).toFixed(0)} K`, c: load > 105 ? theme.redlineColor : theme.textPrimary },
  ];

  const availH = Math.max(60, h - (state.interactive ? 46 : 16));
  const rowStep = Math.min(44, availH / rows.length);
  rows.forEach((row, idx) => {
    const ry = y + pad + idx * rowStep;
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${fTitle}px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(fitText(ctx, row.k, innerW), x + pad, ry);

    ctx.fillStyle = row.c;
    ctx.font = `700 ${fVal}px ${FONT_MONO}`;
    ctx.fillText(fitText(ctx, row.v, innerW), x + pad, ry + Math.max(10, fTitle + 2));
  });

  let btnRegion = null;
  if (state.interactive) {
    const bw = innerW;
    const bh = Math.max(20, Math.min(26, Math.round(h * 0.14)));
    const bx = x + pad;
    const by = y + h - bh - pad;

    ctx.fillStyle = isOverload ? 'rgba(255, 45, 50, 0.28)' : 'rgba(66, 227, 156, 0.14)';
    ctx.strokeStyle = isOverload ? theme.redlineColor : theme.primary;
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, bx, by, bw, bh, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.textPrimary;
    ctx.font = `700 ${fTitle}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitText(ctx, w < 120 ? 'STABILIZE' : 'PURGE & STABILIZE', bw - 8), bx + bw / 2, by + bh / 2);

    btnRegion = {
      id: 'loom-stabilize',
      type: 'loom-stabilize',
      x: bx,
      y: by,
      w: bw,
      h: bh,
      data: null,
    };
  }

  ctx.restore();
  return btnRegion;
}

function drawLoomFooter(ctx, w, h, footerH, load, isOverload, theme, state) {
  ctx.save();
  const y = h - footerH;
  ctx.fillStyle = theme.panelBg;
  ctx.fillRect(0, y, w, footerH);
  ctx.strokeStyle = theme.panelBorder;
  ctx.beginPath();
  ctx.moveTo(0, y + 0.5);
  ctx.lineTo(w, y + 0.5);
  ctx.stroke();

  const pad = 12;
  const fSize = Math.max(8, Math.min(12, Math.round(w * 0.0115)));
  ctx.font = `700 ${fSize}px ${FONT_MONO}`;
  const rightLabel = w < 560 ? 'O.B. // SUB-09' : 'O.B. // ENGINEERING CONSOLE';
  const rightW = ctx.measureText(rightLabel).width;

  const maxLeftW = Math.max(60, w - pad * 3 - rightW);
  const rawMsg = isOverload
    ? (w < 560
      ? `ALERT // LOOM OVERLOAD (${Math.round(load)}%)`
      : `ALERT // WEAVING RINGS APPROACHING THERMAL FAILURE (${Math.round(load)}% CAPACITY)`)
    : (w < 560
      ? `LOOM WEAVING ${state.branches.length} FEEDS`
      : `R&D SUB-LEVEL 09 // TEMPORAL LOOM WEAVING ${state.branches.length} VARIANT FEEDS`);

  ctx.fillStyle = isOverload ? theme.redlineColor : theme.primaryBright;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, rawMsg, maxLeftW), pad, y + footerH / 2);

  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'right';
  ctx.fillText(rightLabel, w - pad, y + footerH / 2);
  ctx.restore();
}

// ---- src\renderers\tempad-terminal.js ----
/**
 * Renders Mode 3: Retro-Analog TVA TemPad / Miss Minutes Diagnostics Terminal.
 * Includes animated Miss Minutes clock-face vector badge, active Variant dossier,
 * live scrolling TVA audit log, Time-Door radar quadrant, and interactive softkeys.
 */
function renderTempadTerminal(ctx, w, h, theme, state) {
  const hitRegions = [];
  drawCrtBackdrop(ctx, w, h, theme);

  const headerH = drawHeaderStrip(
    ctx,
    w,
    theme,
    state,
    'TEMPAD MK-IV // TVA FIELD DIAGNOSTICS'
  );
  const footerH = Math.max(36, Math.min(46, Math.round(h * 0.092)));
  const top = headerH + 10;
  const bottom = h - footerH - 8;
  const areaH = Math.max(120, bottom - top);

  drawCrispGrid(ctx, w, h, theme, { topPad: headerH, bottomPad: footerH });

  const pad = 12;
  const leftW = Math.round((w - pad * 3) * 0.46);
  const rightX = pad * 2 + leftW;
  const rightW = w - rightX - pad;

  // Top-left: Miss Minutes Mascot & TVA Status Advisory
  const missH = Math.max(82, Math.round(areaH * 0.36));
  drawMissMinutesBox(ctx, pad, top, leftW, missH, theme, state);

  // Bottom-left: Selected / Primary Variant Dossier
  const dossierY = top + missH + 10;
  const dossierH = Math.max(76, bottom - dossierY);
  drawVariantDossier(ctx, pad, dossierY, leftW, dossierH, theme, state);

  // Top-right: Time-Door Quadrant Locator Radar
  const radarH = Math.max(88, Math.round(areaH * 0.44));
  drawTimeDoorRadar(ctx, rightX, top, rightW, radarH, theme, state);

  // Bottom-right: Live Scrolling TVA Event Terminal Log
  const logY = top + radarH + 10;
  const logH = Math.max(70, bottom - logY);
  drawEventTerminalLog(ctx, rightX, logY, rightW, logH, theme, state);

  // Bottom Function Softkeys
  const keyRegions = drawTerminalSoftkeys(ctx, w, h, footerH, theme, state);
  hitRegions.push(...keyRegions);

  drawScanlinesAndVignette(ctx, w, h, state.scanlines, state.curvature, state.time, theme);
  return hitRegions;
}

function drawMissMinutesBox(ctx, x, y, w, h, theme, state) {
  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();
  drawCornerBrackets(ctx, x + 3, y + 3, w - 6, h - 6, 7, theme.primary, 1.2);

  ctx.beginPath();
  ctx.rect(x + 4, y + 4, w - 8, h - 8);
  ctx.clip();

  // Miss Minutes Stylized Geometric Clock Emblem
  const compact = w < 250;
  const clockR = Math.max(14, Math.min(h * 0.31, w * 0.14, 34));
  const cx = x + clockR + (compact ? 10 : 16);
  const cy = y + h * 0.52;

  ctx.shadowColor = theme.missMinutes;
  ctx.shadowBlur = 12;
  ctx.fillStyle = theme.missMinutes;
  ctx.beginPath();
  ctx.arc(cx, cy, clockR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = '#1b0d03';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, clockR * 0.85, 0, Math.PI * 2);
  ctx.stroke();

  // Clock dial ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * clockR * 0.72, cy + Math.sin(a) * clockR * 0.72);
    ctx.lineTo(cx + Math.cos(a) * clockR * 0.84, cy + Math.sin(a) * clockR * 0.84);
    ctx.stroke();
  }

  // Expressive animated eyes + grin
  const blink = Math.sin(state.time * 1.9) > 0.96;
  ctx.fillStyle = '#1b0d03';
  if (blink) {
    ctx.fillRect(cx - clockR * 0.36, cy - clockR * 0.16, clockR * 0.24, 2);
    ctx.fillRect(cx + clockR * 0.12, cy - clockR * 0.16, clockR * 0.24, 2);
  } else {
    ctx.beginPath();
    ctx.arc(cx - clockR * 0.24, cy - clockR * 0.16, clockR * 0.11, 0, Math.PI * 2);
    ctx.arc(cx + clockR * 0.24, cy - clockR * 0.16, clockR * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Friendly clock hands
  const minA = state.time * 0.9 - Math.PI / 2;
  const hrA = state.time * 0.12 - Math.PI / 2;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hrA) * clockR * 0.42, cy + Math.sin(hrA) * clockR * 0.42);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minA) * clockR * 0.62, cy + Math.sin(minA) * clockR * 0.62);
  ctx.stroke();

  // Speech advisory text
  const textX = cx + clockR + (compact ? 10 : 14);
  const textW = Math.max(44, x + w - textX - 8);
  const fHead = Math.max(8, Math.min(11, Math.round(w * 0.028)));
  const fBody = Math.max(7.5, Math.min(11, Math.round(w * 0.026)));

  ctx.fillStyle = theme.primaryBright;
  ctx.font = `700 ${fHead}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitText(ctx, compact ? 'MISS MINUTES' : 'MISS MINUTES // TVA GUIDE', textW), textX, y + 8);

  const hasCrit = state.branches.some((b) => !b.pruning && b.amplitude >= state.redline);
  const msg = state.loomLoad > 100
    ? (compact ? 'Loom redlining! Purge now!' : 'Sugar, the Temporal Loom is redlining! Purge variance now!')
    : hasCrit
      ? (compact ? 'Nexus breach! Deploy Reset Charge!' : 'Hey y’all! Nexus event breaching Redline — deploy Reset Charge!')
      : state.branches.some((b) => !b.pruning)
        ? (compact ? 'Branch activity detected.' : 'Minor branch activity detected. Keep those TemPads handy.')
        : (compact ? 'All timelines nominal.' : 'All timelines flowing smooth for the Time-Keepers!');

  ctx.fillStyle = hasCrit ? theme.redlineColor : theme.textPrimary;
  ctx.font = `500 ${fBody}px ${FONT_MONO}`;
  drawWrappedText(ctx, `"${msg}"`, textX, y + 24, textW, fBody + 3);

  ctx.restore();
}

function drawVariantDossier(ctx, x, y, w, h, theme, state) {
  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.rect(x + 4, y + 4, w - 8, h - 8);
  ctx.clip();

  const compact = w < 250;
  const pad = compact ? 8 : 12;
  const fTitle = Math.max(8, Math.min(11, Math.round(w * 0.028)));
  const fBody = Math.max(7.5, Math.min(11, Math.round(w * 0.025)));

  const target =
    state.branches.find((b) => b.selected && !b.pruning) ||
    state.branches.find((b) => !b.pruning) ||
    null;

  ctx.fillStyle = theme.primaryBright;
  ctx.font = `700 ${fTitle}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    fitText(ctx, compact ? '┌─[ VARIANT DOSSIER ]' : '┌─[ ACTIVE VARIANT DOSSIER ]', w - pad * 2),
    x + pad,
    y + 8
  );

  const rows = target
    ? [
        [compact ? 'ID' : 'DESIGNATION', `${target.label} // ${target.realityCode}`],
        [compact ? 'LOC' : 'NEXUS LOCUS', target.location || 'ROXXCART // 2050 AD'],
        [compact ? 'VAR' : 'VARIANCE', `${(target.amplitude * 5).toFixed(2)}σ (${Math.round((target.amplitude / state.redline) * 100)}%)`],
        [compact ? 'ACT' : 'DISPATCH', target.amplitude >= state.redline ? 'MINUTEMEN + RESET' : 'OBSERVATION'],
      ]
    : [
        [compact ? 'ID' : 'DESIGNATION', 'NONE // LOCKED'],
        [compact ? 'LOC' : 'NEXUS LOCUS', 'SACRED TIMELINE'],
        [compact ? 'VAR' : 'VARIANCE', '0.00σ (0%)'],
        [compact ? 'ACT' : 'DISPATCH', 'STANDBY'],
      ];

  const headerOff = 24;
  const rowStep = Math.max(13, Math.min(24, (h - headerOff - 8) / rows.length));
  const keyOffset = compact ? 30 : Math.min(104, w * 0.34);
  const valMaxW = Math.max(40, w - pad * 2 - keyOffset);

  rows.forEach(([k, v], i) => {
    const ry = y + headerOff + i * rowStep;
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${fBody}px ${FONT_MONO}`;
    ctx.fillText(`${k}:`, x + pad, ry);

    const isWarn = target && target.amplitude >= state.redline && i >= 2;
    ctx.fillStyle = isWarn ? theme.redlineColor : theme.textPrimary;
    ctx.font = `700 ${fBody}px ${FONT_MONO}`;
    ctx.fillText(fitText(ctx, v, valMaxW), x + pad + keyOffset, ry);
  });

  ctx.restore();
}

function drawTimeDoorRadar(ctx, x, y, w, h, theme, state) {
  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.rect(x + 4, y + 4, w - 8, h - 8);
  ctx.clip();

  const compact = w < 250;
  const fTitle = Math.max(8, Math.min(11, Math.round(w * 0.028)));
  ctx.fillStyle = theme.primaryBright;
  ctx.font = `700 ${fTitle}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    fitText(ctx, compact ? '┌─[ TIMEDOOR LOCK ]' : '┌─[ TIMEDOOR QUADRANT LOCK ]', w - 16),
    x + 8,
    y + 7
  );

  const cx = x + w * 0.3;
  const cy = y + h * 0.58;
  const r = Math.max(16, Math.min(h * 0.3, w * 0.19));

  // Concentric radar rings
  ctx.strokeStyle = theme.gridMajorColor;
  ctx.lineWidth = 1;
  for (const scale of [0.35, 0.68, 1.0]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crosshair axes
  ctx.beginPath();
  ctx.moveTo(cx - r - 4, cy);
  ctx.lineTo(cx + r + 4, cy);
  ctx.moveTo(cx, cy - r - 4);
  ctx.lineTo(cx, cy + r + 4);
  ctx.stroke();

  // Radar sweep beam
  const sweepA = state.time * 1.8;
  ctx.strokeStyle = theme.primaryBright;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweepA) * r, cy + Math.sin(sweepA) * r);
  ctx.stroke();

  // Plot active branches on quadrant
  state.branches.forEach((b, idx) => {
    if (b.pruning) return;
    const a = b.phase + idx * 1.1;
    const dist = Math.min(0.95, b.amplitude / Math.max(0.2, state.redline)) * r;
    const bx = cx + Math.cos(a) * dist;
    const by = cy + Math.sin(a) * dist;
    ctx.fillStyle = b.amplitude >= state.redline ? theme.redlineColor : theme.branchSafe;
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // Coordinate readout on right side of radar box
  const coordX = x + w * 0.54;
  const coordW = Math.max(30, x + w - coordX - 8);
  const fMeta = Math.max(7, fTitle - 1);
  const metaStep = Math.max(11, Math.min(16, (h - 28) / 4));
  ctx.fillStyle = theme.textMuted;
  ctx.font = `500 ${fMeta}px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, 'SECTOR: 07-DELTA', coordW), coordX, y + 26);
  ctx.fillText(fitText(ctx, `PORTAL: ${state.branches.length > 0 ? 'LOCKED' : 'IDLE'}`, coordW), coordX, y + 26 + metaStep);
  ctx.fillText(fitText(ctx, `VECTOR: ${(Math.sin(state.time * 0.5) * 180).toFixed(1)}°`, coordW), coordX, y + 26 + metaStep * 2);
  ctx.fillStyle = theme.primary;
  ctx.fillText(fitText(ctx, 'AUTH: TVA-CLASS-A', coordW), coordX, y + 26 + metaStep * 3);

  ctx.restore();
}

function drawEventTerminalLog(ctx, x, y, w, h, theme, state) {
  ctx.save();
  ctx.fillStyle = theme.panelBg;
  ctx.strokeStyle = theme.panelBorder;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.rect(x + 4, y + 4, w - 8, h - 8);
  ctx.clip();

  const fTitle = Math.max(8, Math.min(11, Math.round(w * 0.028)));
  const fLog = Math.max(7.5, Math.min(10, Math.round(w * 0.024)));
  ctx.fillStyle = theme.primaryBright;
  ctx.font = `700 ${fTitle}px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(fitText(ctx, '┌─[ CHRONO-AUDIT LOG ]', w - 16), x + 8, y + 7);

  const lineH = fLog + 4;
  const maxLines = Math.max(2, Math.floor((h - 28) / lineH));
  const recent = state.logs.slice(-maxLines);
  const maxLogW = Math.max(40, w - 18);

  recent.forEach((entry, idx) => {
    const ly = y + 24 + idx * lineH;
    ctx.fillStyle =
      entry.level === 'critical'
        ? theme.redlineColor
        : entry.level === 'prune'
          ? theme.pruneFlash
          : entry.level === 'warn'
            ? theme.branchWarn
            : theme.textPrimary;
    ctx.font = `500 ${fLog}px ${FONT_MONO}`;
    ctx.fillText(fitText(ctx, entry.text, maxLogW), x + 8, ly);
  });

  // Blinking DOS cursor on bottom line
  if (Math.floor(state.time * 2.4) % 2 === 0) {
    const curY = y + 24 + Math.min(maxLines - 1, recent.length) * lineH;
    if (curY + fLog < y + h - 4) {
      ctx.fillStyle = theme.primaryBright;
      ctx.fillRect(x + 8, curY + 1, 6, fLog);
    }
  }

  ctx.restore();
}

function drawTerminalSoftkeys(ctx, w, h, footerH, theme, state) {
  const regions = [];
  ctx.save();
  const y = h - footerH;
  ctx.fillStyle = theme.panelBg;
  ctx.fillRect(0, y, w, footerH);
  ctx.strokeStyle = theme.panelBorder;
  ctx.beginPath();
  ctx.moveTo(0, y + 0.5);
  ctx.lineTo(w, y + 0.5);
  ctx.stroke();

  const compact = w < 600;
  const keys = compact
    ? [
        { id: 'tempad-spawn', type: 'tempad-spawn', label: '[F1] SPAWN' },
        { id: 'tempad-nexus', type: 'tempad-nexus', label: '[F2] NEXUS' },
        { id: 'tempad-prune', type: 'tempad-prune', label: '[F3] PRUNE' },
        { id: 'tempad-mode-timeline', type: 'tempad-mode-timeline', label: '[F4] TIMELINE' },
      ]
    : [
        { id: 'tempad-spawn', type: 'tempad-spawn', label: '[F1] SPAWN VARIANT' },
        { id: 'tempad-nexus', type: 'tempad-nexus', label: '[F2] NEXUS SPIKE' },
        { id: 'tempad-prune', type: 'tempad-prune', label: '[F3] PRUNE ALL' },
        { id: 'tempad-mode-timeline', type: 'tempad-mode-timeline', label: '[F4] TIMELINE VIEW' },
      ];

  const gap = compact ? 6 : 10;
  const pad = compact ? 8 : 12;
  const btnW = (w - pad * 2 - gap * (keys.length - 1)) / keys.length;
  const btnH = footerH - 10;
  const by = y + 5;
  const fKey = Math.max(7.5, Math.min(11, Math.round(w * 0.011)));

  keys.forEach((k, i) => {
    const bx = pad + i * (btnW + gap);
    const isPrune = k.id === 'tempad-prune';
    ctx.fillStyle = isPrune ? 'rgba(255, 50, 50, 0.16)' : 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = isPrune ? theme.redlineColor : theme.panelBorder;
    ctx.lineWidth = 1;
    roundRectPath(ctx, bx, by, btnW, btnH, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isPrune ? theme.redlineColor : theme.textPrimary;
    ctx.font = `700 ${fKey}px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(k.label, bx + btnW / 2, by + btnH / 2 + 0.5);

    if (state.interactive) {
      regions.push({
        id: k.id,
        type: k.type,
        x: bx,
        y: by,
        w: btnW,
        h: btnH,
        data: null,
      });
    }
  });

  ctx.restore();
  return regions;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = words[i];
      cy += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

// ---- src\temporal-monitor.js ----
const REALITY_SAMPLES = [
  { code: 'EARTH-616.04', loc: 'LAMENTIS-1 // 2077 AD' },
  { code: 'EARTH-828.9', loc: 'ROXXCART // 2050 AD' },
  { code: 'EARTH-19999', loc: 'MIDGARD // 1974 AD' },
  { code: 'EARTH-402.1', loc: 'OSHKOSH // 1985 AD' },
  { code: 'EARTH-912.7', loc: 'SALINA // 1858 AD' },
  { code: 'EARTH-531.2', loc: 'MONGOLIA // 1219 AD' },
  { code: 'EARTH-771.0', loc: 'LONDON // 1962 AD' },
];

const TEMPLATE_HTML = `
<style>
  :host {
    display: block;
    width: 100%;
    box-sizing: border-box;
    font-family: "IBM Plex Mono", "JetBrains Mono", Consolas, monospace;
    user-select: none;
    --tva-casing-a: #3f362d;
    --tva-casing-b: #211b16;
    --tva-casing-trim: #5c4e41;
    --tva-accent: #f59e0b;
    --tva-aspect: 16 / 10;
  }

  * {
    box-sizing: border-box;
  }

  .shell {
    position: relative;
    width: 100%;
    display: flex;
    flex-direction: column;
    transition: box-shadow 0.25s ease, border-color 0.25s ease;
  }

  /* Authentic 1970s TVA Retro CRT Monitor Housing */
  .shell[data-bezel="crt"] {
    padding: 16px 18px 14px;
    border-radius: 16px;
    background: linear-gradient(155deg, var(--tva-casing-a) 0%, var(--tva-casing-b) 100%);
    border: 2px solid var(--tva-casing-trim);
    box-shadow:
      0 24px 60px rgba(0, 0, 0, 0.65),
      inset 0 2px 1px rgba(255, 240, 215, 0.14),
      inset 0 -4px 10px rgba(0, 0, 0, 0.55);
  }

  .shell[data-bezel="minimal"] {
    padding: 8px;
    border-radius: 10px;
    background: #141210;
    border: 1px solid rgba(245, 168, 52, 0.28);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
  }

  .shell[data-bezel="none"] {
    padding: 0;
    border-radius: 0;
    background: transparent;
    border: none;
    box-shadow: none;
  }

  .top-trim {
    display: none;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    padding: 0 4px;
  }

  .shell[data-bezel="crt"] .top-trim {
    display: flex;
  }

  .louvers {
    display: flex;
    gap: 5px;
    align-items: center;
  }

  .louver {
    width: 24px;
    height: 4px;
    border-radius: 2px;
    background: #120e0a;
    box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.9), 0 1px 0 rgba(255, 255, 255, 0.08);
  }

  .nameplate {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 3px 10px;
    border-radius: 4px;
    background: linear-gradient(180deg, #2d261f, #1d1814);
    border: 1px solid rgba(255, 215, 150, 0.22);
    color: #e9c993;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .power-led {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--tva-accent);
    box-shadow: 0 0 8px var(--tva-accent);
    transition: background 0.2s ease, box-shadow 0.2s ease;
  }

  .power-led.alert {
    background: #ff2b2b;
    box-shadow: 0 0 10px #ff2b2b;
  }

  .crt-well {
    position: relative;
    width: 100%;
    aspect-ratio: var(--tva-aspect);
    min-height: 200px;
    overflow: hidden;
    background: #050301;
  }

  .shell[data-bezel="crt"] .crt-well {
    border-radius: 14px;
    border: 4px solid #130f0c;
    box-shadow:
      inset 0 0 28px rgba(0, 0, 0, 0.92),
      0 1px 0 rgba(255, 235, 200, 0.14);
  }

  .shell[data-bezel="minimal"] .crt-well {
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }

  /* Lower tactile hardware control strip (visible in CRT bezel mode) */
  .hardware-deck {
    display: none;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: 12px;
    padding: 8px 10px;
    border-radius: 8px;
    background: linear-gradient(180deg, #1b1612, #14100d);
    border: 1px solid rgba(255, 224, 175, 0.14);
    box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.65);
  }

  .shell[data-bezel="crt"] .hardware-deck {
    display: flex;
  }

  .deck-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .deck-label {
    font-size: 9px;
    letter-spacing: 0.12em;
    color: #9e8a72;
    margin-right: 4px;
    text-transform: uppercase;
  }

  button.tva-btn {
    appearance: none;
    border: 1px solid #4d4034;
    background: linear-gradient(180deg, #352d25 0%, #241e18 100%);
    color: #e6d3b8;
    font-family: inherit;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.06em;
    padding: 5px 9px;
    border-radius: 4px;
    cursor: pointer;
    box-shadow: 0 2px 0 #110d0a, inset 0 1px 0 rgba(255, 255, 255, 0.08);
    transition: transform 0.08s ease, border-color 0.15s ease, color 0.15s ease;
  }

  button.tva-btn:hover {
    border-color: var(--tva-accent);
    color: #ffffff;
  }

  button.tva-btn:active {
    transform: translateY(1px);
    box-shadow: 0 1px 0 #110d0a;
  }

  button.tva-btn[aria-pressed="true"] {
    background: linear-gradient(180deg, #4b3922 0%, #2e2112 100%);
    border-color: var(--tva-accent);
    color: #ffd787;
    box-shadow: 0 0 10px rgba(245, 158, 11, 0.28), inset 0 1px 0 rgba(255, 230, 170, 0.2);
  }

  button.tva-btn.prune-switch {
    background: linear-gradient(180deg, #691b1b 0%, #3d0f0f 100%);
    border-color: #b53636;
    color: #ffd9dc;
  }

  button.tva-btn.prune-switch:hover {
    border-color: #ff4754;
    box-shadow: 0 0 12px rgba(255, 48, 64, 0.4);
  }
</style>

<div class="shell" data-bezel="crt">
  <div class="top-trim">
    <div class="louvers" aria-hidden="true">
      <span class="louver"></span>
      <span class="louver"></span>
      <span class="louver"></span>
      <span class="louver"></span>
    </div>
    <div class="nameplate">
      <span class="power-led" id="power-led"></span>
      <span>TVA // TEMPORAL MONITOR TM-74</span>
    </div>
    <div class="louvers" aria-hidden="true">
      <span class="louver"></span>
      <span class="louver"></span>
      <span class="louver"></span>
      <span class="louver"></span>
    </div>
  </div>

  <div class="crt-well" id="crt-well">
    <canvas id="screen" aria-label="TVA Temporal Monitor Display"></canvas>
  </div>

  <div class="hardware-deck" id="hardware-deck">
    <div class="deck-group">
      <span class="deck-label">MODE</span>
      <button type="button" class="tva-btn" data-mode-btn="sacred-timeline" aria-pressed="true">TIMELINE</button>
      <button type="button" class="tva-btn" data-mode-btn="temporal-loom" aria-pressed="false">LOOM</button>
      <button type="button" class="tva-btn" data-mode-btn="tempad-terminal" aria-pressed="false">TEMPAD</button>
    </div>

    <div class="deck-group">
      <span class="deck-label">SYS</span>
      <button type="button" class="tva-btn" id="btn-theme">THEME</button>
      <button type="button" class="tva-btn" id="btn-audio" aria-pressed="false">AUDIO</button>
      <button type="button" class="tva-btn" id="btn-pause" aria-pressed="false">HOLD</button>
      <button type="button" class="tva-btn" id="btn-snap">4K SNAP</button>
      <button type="button" class="tva-btn prune-switch" id="btn-prune-all">PRUNE ALL</button>
    </div>
  </div>
</div>
`;

const THEME_ORDER = ['tva-amber', 'loom-emerald', 'tempad-copper', 'critical-crimson'];

class TemporalMonitorElement extends HTMLElement {
  static get observedAttributes() {
    return [
      'mode',
      'theme',
      'bezel',
      'redline',
      'loom-load',
      'throughput',
      'scanlines',
      'curvature',
      'audio',
      'paused',
      'fps',
      'unit-id',
      'timeline-id',
      'auto-events',
      'interactive',
      'pixel-ratio',
    ];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = TEMPLATE_HTML;

    this._shell = this.shadowRoot.querySelector('.shell');
    this._well = this.shadowRoot.getElementById('crt-well');
    this._canvas = this.shadowRoot.getElementById('screen');
    this._ctx = this._canvas.getContext('2d');
    this._powerLed = this.shadowRoot.getElementById('power-led');

    this._audio = new TvaAudioEngine();
    this._hitRegions = [];
    this._rafId = null;
    this._lastTs = 0;
    this._accum = 0;
    this._nextAutoEventAt = 4.5;
    this._branchSeq = 829;
    this._lastCriticalEmitted = false;
    this._lastOverloadEmitted = false;
    this._cssW = 960;
    this._cssH = 600;
    this._dpr = 1;

    this._state = {
      mode: 'sacred-timeline',
      theme: 'tva-amber',
      bezel: 'crt',
      redline: 0.76,
      loomLoad: 64,
      throughput: 1.0,
      scanlines: 0.42,
      curvature: true,
      paused: false,
      fps: 60,
      unitId: 'TVA-MON-04 // SEC-11',
      timelineId: 'EARTH-616 // SACRED TIMELINE',
      autoEvents: true,
      interactive: true,
      pixelRatio: null,
      time: 0,
      prunedCount: 14,
      branches: [],
      logs: [
        { level: 'info', text: '00:00:01 TVA TEMPORAL MONITOR ONLINE' },
        { level: 'info', text: '00:00:02 SACRED TIMELINE HARMONICS LOCKED' },
        { level: 'warn', text: '00:00:04 VARIANCE DETECTED // EARTH-616.04' },
      ],
    };

    this._seedDefaultBranches();
    this._bindControls();
  }

  _seedDefaultBranches() {
    this._state.branches = [
      this._makeBranch({
        id: 'BR-828.4',
        label: 'BR-828.4',
        realityCode: 'EARTH-616.04',
        location: 'LAMENTIS-1 // 2077 AD',
        originX: 0.24,
        reachX: 0.28,
        direction: -1,
        amplitude: 0.56,
        targetAmplitude: 0.62,
        growthRate: 0.014,
        selected: true,
      }),
      this._makeBranch({
        id: 'NX-1977',
        label: 'NX-1977',
        realityCode: 'EARTH-19999',
        location: 'POMPEII // 79 AD',
        originX: 0.5,
        reachX: 0.24,
        direction: 1,
        amplitude: 0.41,
        targetAmplitude: 0.46,
        growthRate: 0.011,
      }),
    ];
  }

  _makeBranch(opts = {}) {
    const sample = REALITY_SAMPLES[Math.floor(Math.random() * REALITY_SAMPLES.length)];
    const seq = ++this._branchSeq;
    const id = opts.id || `BR-${seq}.${Math.floor(Math.random() * 9)}`;
    return {
      id,
      label: opts.label || id,
      realityCode: opts.realityCode || sample.code,
      location: opts.location || sample.loc,
      originX: clamp(opts.originX ?? (0.14 + Math.random() * 0.54), 0.08, 0.78),
      reachX: clamp(opts.reachX ?? (0.16 + Math.random() * 0.22), 0.1, 0.42),
      direction: opts.direction === 1 || opts.direction === -1 ? opts.direction : Math.random() > 0.5 ? -1 : 1,
      amplitude: clamp(opts.amplitude ?? 0.12, 0.02, 1.25),
      targetAmplitude: clamp(opts.targetAmplitude ?? (0.45 + Math.random() * 0.52), 0.1, 1.2),
      growthRate: opts.growthRate ?? (0.04 + Math.random() * 0.05),
      phase: opts.phase ?? Math.random() * Math.PI * 2,
      pruning: false,
      pruneProgress: 0,
      selected: Boolean(opts.selected),
      crossedRedline: false,
    };
  }

  _bindControls() {
    this.shadowRoot.querySelectorAll('[data-mode-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._audio.playClick();
        this.mode = btn.getAttribute('data-mode-btn');
      });
    });

    this.shadowRoot.getElementById('btn-theme').addEventListener('click', () => {
      this._audio.playClick();
      const idx = THEME_ORDER.indexOf(this._state.theme);
      this.theme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    });

    this.shadowRoot.getElementById('btn-audio').addEventListener('click', () => {
      const next = !this._audio.enabled;
      this._audio.setEnabled(next);
      this._audio.playClick();
      this.setAttribute('audio', next ? 'true' : 'false');
      this._syncButtons();
    });

    this.shadowRoot.getElementById('btn-pause').addEventListener('click', () => {
      this._audio.playClick();
      this.paused = !this._state.paused;
    });

    this.shadowRoot.getElementById('btn-snap').addEventListener('click', () => {
      this._audio.playClick();
      this.exportPNG({ width: 3840, height: 2160, download: true });
    });

    this.shadowRoot.getElementById('btn-prune-all').addEventListener('click', () => {
      this._audio.playClick();
      this.pruneAll();
    });

    this._canvas.addEventListener('mousemove', (ev) => {
      if (!this._state.interactive) {
        this._canvas.style.cursor = 'default';
        return;
      }
      const pt = this._canvasCoords(ev);
      const hit = this._findHitRegion(pt.x, pt.y);
      this._canvas.style.cursor = hit ? 'pointer' : 'crosshair';
    });

    this._canvas.addEventListener('click', (ev) => {
      if (!this._state.interactive) return;
      const pt = this._canvasCoords(ev);
      const hit = this._findHitRegion(pt.x, pt.y);
      if (!hit) return;

      this._audio.playClick();
      if (hit.type === 'prune-btn') {
        this.pruneBranch(hit.id);
      } else if (hit.type === 'branch') {
        this._selectBranch(hit.id);
      } else if (hit.type === 'loom-stabilize') {
        this.stabilizeLoom();
      } else if (hit.type === 'tempad-spawn') {
        this.addBranch();
      } else if (hit.type === 'tempad-nexus') {
        this.triggerNexusEvent();
      } else if (hit.type === 'tempad-prune') {
        this.pruneAll();
      } else if (hit.type === 'tempad-mode-timeline') {
        this.mode = 'sacred-timeline';
      }
    });

    this._canvas.addEventListener('dblclick', (ev) => {
      if (!this._state.interactive) return;
      const pt = this._canvasCoords(ev);
      const hit = this._findHitRegion(pt.x, pt.y);
      if (hit && hit.type === 'branch') {
        this.pruneBranch(hit.id);
      }
    });
  }

  _canvasCoords(ev) {
    const rect = this._canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * this._cssW,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * this._cssH,
    };
  }

  _findHitRegion(x, y) {
    // Check in reverse order so topmost buttons/badges win
    for (let i = this._hitRegions.length - 1; i >= 0; i--) {
      const r = this._hitRegions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return r;
      }
    }
    return null;
  }

  connectedCallback() {
    this._syncFromAttributes();
    this._resizeCanvas();

    this._resizeObserver = new ResizeObserver(() => {
      this._resizeCanvas();
      this._renderFrame();
    });
    this._resizeObserver.observe(this._well);

    this._lastTs = performance.now();
    const loop = (ts) => {
      this._rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.08, Math.max(0.001, (ts - this._lastTs) / 1000));
      this._lastTs = ts;

      const frameInterval = 1 / Math.max(5, this._state.fps);
      this._accum += dt;
      if (this._accum + 0.001 < frameInterval) return;
      const stepDt = this._accum;
      this._accum = 0;

      if (!this._state.paused) {
        this._stepSimulation(stepDt);
      }
      this._renderFrame();
    };
    this._rafId = requestAnimationFrame(loop);
  }

  disconnectedCallback() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this._audio.dispose();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (oldVal === newVal) return;
    this._syncFromAttributes();
    this._renderFrame();
  }

  _syncFromAttributes() {
    const attr = (n, fallback) => (this.hasAttribute(n) ? this.getAttribute(n) : fallback);
    const boolAttr = (n, fallback) => {
      if (!this.hasAttribute(n)) return fallback;
      const v = this.getAttribute(n);
      if (v === '' || v === 'true' || v === '1') return true;
      if (v === 'false' || v === '0') return false;
      return fallback;
    };

    const numAttr = (n, fallback, min, max) => {
      if (!this.hasAttribute(n)) return fallback;
      const parsed = parseFloat(this.getAttribute(n));
      return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
    };

    const prevMode = this._state.mode;
    const prevTheme = this._state.theme;
    this._state.mode = attr('mode', this._state.mode);
    this._state.theme = attr('theme', this._state.theme);
    this._state.bezel = attr('bezel', 'crt');
    this._state.redline = numAttr('redline', 0.76, 0.35, 0.96);
    this._state.loomLoad = numAttr('loom-load', this._state.loomLoad, 10, 160);
    this._state.throughput = numAttr('throughput', this._state.throughput, 0.5, 99.9);
    this._state.scanlines = numAttr('scanlines', 0.42, 0, 1);
    this._state.curvature = boolAttr('curvature', true);
    this._state.paused = boolAttr('paused', false);
    this._state.fps = numAttr('fps', 60, 10, 120);
    this._state.unitId = attr('unit-id', 'TVA-MON-04 // SEC-11');
    this._state.timelineId = attr('timeline-id', 'EARTH-616 // SACRED TIMELINE');
    this._state.autoEvents = boolAttr('auto-events', true);
    this._state.interactive = boolAttr('interactive', true);

    const prRaw = numAttr('pixel-ratio', 0, 0, 4);
    this._state.pixelRatio = prRaw >= 1 ? prRaw : null;

    if (this.hasAttribute('audio')) {
      this._audio.setEnabled(boolAttr('audio', false));
    }

    const themeObj = getTheme(this._state.theme);
    this._shell.setAttribute('data-bezel', this._state.bezel);
    this.style.setProperty('--tva-accent', themeObj.primary);

    this._syncButtons();
    this._resizeCanvas();

    if (prevMode !== this._state.mode) {
      this._emit('tva-mode-changed', { mode: this._state.mode });
    }
    if (prevTheme !== this._state.theme) {
      this._emit('tva-theme-changed', { theme: this._state.theme });
    }
  }

  _syncButtons() {
    this.shadowRoot.querySelectorAll('[data-mode-btn]').forEach((btn) => {
      const m = btn.getAttribute('data-mode-btn');
      btn.setAttribute('aria-pressed', m === this._state.mode ? 'true' : 'false');
    });
    const audioBtn = this.shadowRoot.getElementById('btn-audio');
    if (audioBtn) audioBtn.setAttribute('aria-pressed', this._audio.enabled ? 'true' : 'false');
    const pauseBtn = this.shadowRoot.getElementById('btn-pause');
    if (pauseBtn) pauseBtn.setAttribute('aria-pressed', this._state.paused ? 'true' : 'false');
  }

  _resizeCanvas() {
    const rect = this._well.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = this._state.pixelRatio || Math.min(4, Math.max(1, window.devicePixelRatio || 1));
    this._cssW = rect.width;
    this._cssH = rect.height;
    this._dpr = dpr;

    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (this._canvas.width !== targetW || this._canvas.height !== targetH) {
      this._canvas.width = targetW;
      this._canvas.height = targetH;
    }
  }

  _stepSimulation(dt) {
    this._state.time += dt;

    // Advance branch growth & pruning disintegration
    let anyCritical = false;
    const remaining = [];
    for (const b of this._state.branches) {
      if (b.pruning) {
        b.pruneProgress += dt * 1.45;
        if (b.pruneProgress < 1) {
          remaining.push(b);
        }
        continue;
      }

      // Ease toward targetAmplitude
      const diff = b.targetAmplitude - b.amplitude;
      b.amplitude += Math.sign(diff) * Math.min(Math.abs(diff), dt * b.growthRate);
      // Subtle living fluctuation
      b.amplitude = clamp(
        b.amplitude + Math.sin(this._state.time * 1.7 + b.phase) * dt * 0.008,
        0.04,
        1.18
      );

      if (b.amplitude >= this._state.redline) {
        anyCritical = true;
        if (!b.crossedRedline) {
          b.crossedRedline = true;
          this._pushLog('critical', `REDLINE BREACH // ${b.label} (${b.realityCode})`);
          this._emit('tva-redline-crossed', { branch: { ...b } });
        }
      } else {
        b.crossedRedline = false;
      }

      remaining.push(b);
    }
    this._state.branches = remaining;

    // Update power LED & audio alerts
    const activeCount = this._state.branches.filter((b) => !b.pruning).length;
    const effectiveLoom = this._state.loomLoad + activeCount * 9;
    const overload = effectiveLoom > 100;

    if (this._powerLed) {
      this._powerLed.classList.toggle('alert', anyCritical || overload);
    }

    if (anyCritical || overload) {
      this._audio.playRedlineAlert();
    }

    if (anyCritical && !this._lastCriticalEmitted) {
      this._lastCriticalEmitted = true;
    } else if (!anyCritical) {
      this._lastCriticalEmitted = false;
    }

    if (overload && !this._lastOverloadEmitted) {
      this._lastOverloadEmitted = true;
      this._emit('tva-loom-overload', { load: effectiveLoom });
    } else if (!overload) {
      this._lastOverloadEmitted = false;
    }

    // Gentle auto-events when enabled
    if (this._state.autoEvents && this._state.time >= this._nextAutoEventAt) {
      this._nextAutoEventAt = this._state.time + 5.5 + Math.random() * 5;
      if (activeCount < 4) {
        this.addBranch({
          targetAmplitude: 0.35 + Math.random() * 0.58,
          growthRate: 0.03 + Math.random() * 0.04,
        });
      } else {
        // Nudge a random branch higher or prune an old one cleanly
        const oldest = this._state.branches.find((b) => !b.pruning);
        if (oldest && Math.random() > 0.45) {
          this.pruneBranch(oldest.id);
        }
      }
    }
  }

  _renderFrame() {
    if (!this._ctx || !this._cssW || !this._cssH) return;
    const ctx = this._ctx;
    ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    this._hitRegions = this._drawScene(ctx, this._cssW, this._cssH);
  }

  _drawScene(ctx, w, h) {
    const theme = getTheme(this._state.theme);
    switch (this._state.mode) {
      case 'temporal-loom':
        return renderTemporalLoom(ctx, w, h, theme, this._state);
      case 'tempad-terminal':
        return renderTempadTerminal(ctx, w, h, theme, this._state);
      case 'sacred-timeline':
      default:
        return renderSacredTimeline(ctx, w, h, theme, this._state);
    }
  }

  _selectBranch(branchId) {
    let selectedBranch = null;
    for (const b of this._state.branches) {
      b.selected = b.id === branchId;
      if (b.selected) selectedBranch = b;
    }
    if (selectedBranch) {
      this._emit('tva-branch-selected', { branch: { ...selectedBranch } });
    }
    this._renderFrame();
  }

  _pushLog(level, message) {
    const sec = String(Math.floor(this._state.time) % 60).padStart(2, '0');
    const min = String(Math.floor(this._state.time / 60) % 60).padStart(2, '0');
    const hr = String(Math.floor(this._state.time / 3600) % 99).padStart(2, '0');
    this._state.logs.push({ level, text: `${hr}:${min}:${sec} ${message}` });
    if (this._state.logs.length > 40) {
      this._state.logs.shift();
    }
  }

  _emit(name, detail) {
    this.dispatchEvent(
      new CustomEvent(name, {
        detail,
        bubbles: true,
        composed: true,
      })
    );
  }

  // ==================== Public Properties & Imperative API ====================

  get mode() { return this._state.mode; }
  set mode(val) { this.setAttribute('mode', String(val)); }

  get theme() { return this._state.theme; }
  set theme(val) { this.setAttribute('theme', String(val)); }

  get bezel() { return this._state.bezel; }
  set bezel(val) { this.setAttribute('bezel', String(val)); }

  get redline() { return this._state.redline; }
  set redline(val) { this.setAttribute('redline', String(val)); }

  get loomLoad() { return this._state.loomLoad; }
  set loomLoad(val) { this.setAttribute('loom-load', String(val)); }

  get throughput() { return this._state.throughput; }
  set throughput(val) { this.setAttribute('throughput', String(val)); }

  get paused() { return this._state.paused; }
  set paused(val) { this.setAttribute('paused', val ? 'true' : 'false'); }

  get branches() {
    return this._state.branches.map((b) => ({ ...b }));
  }

  /**
   * Adds a new timeline branch to the monitor.
   * @param {Object} [options]
   * @returns {string} branch ID
   */
  addBranch(options = {}) {
    const branch = this._makeBranch(options);
    // Deselect others if explicitly selected
    if (branch.selected) {
      this._state.branches.forEach((b) => { b.selected = false; });
    }
    this._state.branches.push(branch);
    const isSevere = branch.targetAmplitude >= this._state.redline;
    this._pushLog(isSevere ? 'warn' : 'info', `BRANCH SPAWNED // ${branch.label} (${branch.realityCode})`);
    this._audio.playBranchSpawn(isSevere);
    this._emit('tva-branch-created', { branch: { ...branch } });
    this._renderFrame();
    return branch.id;
  }

  /**
   * Triggers a dramatic Nexus Event branch approaching or breaching the Redline.
   * @param {Object} [options]
   * @returns {string} branch ID
   */
  triggerNexusEvent(options = {}) {
    const targetAmp = Math.max(this._state.redline + 0.14, 0.92);
    return this.addBranch({
      label: options.label || `NX-${++this._branchSeq}`,
      amplitude: 0.22,
      targetAmplitude: targetAmp,
      growthRate: 0.24,
      selected: true,
      ...options,
    });
  }

  /**
   * Detonates a Reset Charge on a specific branch, disintegrating it cleanly.
   * @param {string} branchId
   * @returns {boolean}
   */
  pruneBranch(branchId) {
    const target = this._state.branches.find((b) => b.id === branchId && !b.pruning);
    if (!target) return false;
    target.pruning = true;
    target.pruneProgress = 0;
    target.selected = false;
    this._state.prunedCount += 1;
    this._pushLog('prune', `RESET CHARGE // ${target.label} PRUNED`);
    this._audio.playPruneSweep();
    this._emit('tva-branch-pruned', { branch: { ...target } });
    this._renderFrame();
    return true;
  }

  /**
   * Prunes all active branches across the Sacred Timeline.
   * @returns {number} count of branches pruned
   */
  pruneAll() {
    let count = 0;
    for (const b of this._state.branches) {
      if (!b.pruning) {
        b.pruning = true;
        b.pruneProgress = 0;
        b.selected = false;
        count += 1;
      }
    }
    if (count > 0) {
      this._state.prunedCount += count;
      this._pushLog('prune', `MASS PRUNE // ${count} VARIANT BRANCHES RESET`);
      this._audio.playPruneSweep();
      this._emit('tva-branch-pruned', { count, all: true });
    }
    this._renderFrame();
    return count;
  }

  /**
   * Stabilizes the Temporal Loom back to safe operating limits.
   */
  stabilizeLoom() {
    this.pruneAll();
    this.loomLoad = 58;
    this.throughput = 1.0;
    this._pushLog('info', 'LOOM CONTAINMENT STABILIZED // RINGS NOMINAL');
    this._renderFrame();
  }

  /**
   * Replaces active branches with external telemetry/anomaly data.
   * Useful for binding live CPU, network, security, or custom app datasets.
   * @param {Array<Object>} branchDataList
   */
  setData(branchDataList = []) {
    if (!Array.isArray(branchDataList)) return;
    this._state.branches = branchDataList.map((item, idx) =>
      this._makeBranch({
        id: item.id || `EXT-${idx + 1}`,
        label: item.label || item.id || `NODE-${idx + 1}`,
        realityCode: item.realityCode || 'LIVE TELEMETRY',
        location: item.location || 'EXTERNAL STREAM',
        originX: item.originX ?? clamp(0.14 + (idx / Math.max(1, branchDataList.length)) * 0.65, 0.1, 0.8),
        reachX: item.reachX ?? 0.22,
        direction: item.direction ?? (idx % 2 === 0 ? -1 : 1),
        amplitude: item.amplitude ?? 0.3,
        targetAmplitude: item.targetAmplitude ?? item.amplitude ?? 0.3,
        growthRate: item.growthRate ?? 0.35,
        selected: Boolean(item.selected),
      })
    );
    this._renderFrame();
  }

  /**
   * Programmatically patches monitor telemetry fields.
   * @param {Object} patch
   */
  setTelemetry(patch = {}) {
    if (patch.unitId !== undefined) this.setAttribute('unit-id', String(patch.unitId));
    if (patch.timelineId !== undefined) this.setAttribute('timeline-id', String(patch.timelineId));
    if (patch.redline !== undefined) this.redline = patch.redline;
    if (patch.loomLoad !== undefined) this.loomLoad = patch.loomLoad;
    if (patch.throughput !== undefined) this.throughput = patch.throughput;
    if (patch.log) this._pushLog(patch.log.level || 'info', patch.log.text || String(patch.log));
    this._renderFrame();
  }

  /**
   * Renders the current frame to an offscreen high-resolution canvas (up to 4K 3840x2160+)
   * and returns a PNG Blob + Data URL, optionally downloading it.
   * @param {Object} [options]
   * @returns {Promise<{ blob: Blob | null, dataUrl: string, width: number, height: number }>}
   */
  async exportPNG(options = {}) {
    const targetW = clamp(options.width || 3840, 640, 7680);
    const targetH = clamp(options.height || 2160, 360, 4320);
    const offscreen = document.createElement('canvas');
    offscreen.width = targetW;
    offscreen.height = targetH;
    const octx = offscreen.getContext('2d');

    // Render using a crisp 1280x720 logical layout scaled cleanly to 4K physical pixels
    const logicalW = 1280;
    const logicalH = Math.round((targetH / targetW) * logicalW);
    octx.setTransform(targetW / logicalW, 0, 0, targetH / logicalH, 0, 0);
    this._drawScene(octx, logicalW, logicalH);

    const dataUrl = offscreen.toDataURL('image/png');
    const blob = await new Promise((resolve) => offscreen.toBlob(resolve, 'image/png'));

    if (options.download && blob) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = options.filename || `tva-temporal-monitor-${targetW}x${targetH}.png`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 1500);
    }

    this._emit('tva-export-complete', {
      width: targetW,
      height: targetH,
      bytes: blob ? blob.size : 0,
    });

    return { blob, dataUrl, width: targetW, height: targetH };
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

if (typeof customElements !== 'undefined' && !customElements.get('temporal-monitor')) {
  customElements.define('temporal-monitor', TemporalMonitorElement);
}

  if (typeof global !== 'undefined') {
    global.TemporalMonitorElement = TemporalMonitorElement;
  }
})(typeof window !== 'undefined' ? window : globalThis);
