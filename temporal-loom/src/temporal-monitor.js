import { getTheme } from './themes.js';
import { TvaAudioEngine } from './audio.js';
import { renderSacredTimeline } from './renderers/sacred-timeline.js';
import { renderTemporalLoom } from './renderers/temporal-loom.js';
import { renderTempadTerminal } from './renderers/tempad-terminal.js';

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

export class TemporalMonitorElement extends HTMLElement {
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
