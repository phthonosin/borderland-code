/* Borderland Protocol — "Suit Shuffle Stream" background.
   Flat EPS suit glyphs (spade, heart, diamond, club — red & charcoal) drift
   diagonally across a dark crimson void in three depth layers with subtle
   pointer parallax. Canvas 2D, DPR-aware, pauses when hidden, and renders a
   static composition when the user prefers reduced motion. */
(function () {
  "use strict";

  const canvas = document.getElementById("fx-canvas");
  if (!canvas) return;

  // Flat-vector EPS suit silhouettes (24 x 24 design space):
  // spade, heart, diamond, club.
  const SUIT_D = [
    "M20.006 13.426 C19.567 9.449 12.685 7.915 12 1.8 C11.314 7.915 4.433 9.449 3.994 13.426 C3.527 17.65 8.572 19.869 11.589 16.14 C11.589 18.772 10.174 20.469 7.668 21.871 L7.668 22.2 L16.332 22.2 L16.332 21.871 C13.826 20.469 12.411 18.772 12.411 16.14 C15.428 19.869 20.473 17.65 20.006 13.426 Z",
    "M17.447 2.291 C16.27 2.292 14.37 2.426 12 5.773 C9.63 2.426 7.73 2.292 6.553 2.291 C4.037 2.291 1.8 4.38 2.134 7.468 C2.599 11.772 11.389 15.414 11.97 21.073 L12 21.709 C11.949 15.682 21.384 11.931 21.866 7.468 C22.2 4.38 19.964 2.291 17.447 2.291 Z",
    "M12.031 1.869 L12 1.8 L11.969 1.869 C10.193 5.889 7.111 9.576 3.086 11.97 C7.111 14.364 10.193 18.051 11.969 22.071 L12 22.2 L12.031 22.071 C13.807 18.051 16.889 14.364 20.914 11.97 C16.889 9.576 13.807 5.889 12.031 1.869 Z",
    "M17.758 9.104 C16.745 9.104 15.815 9.459 15.085 10.051 C14.443 10.541 13.755 11.553 12.697 12.185 C12.781 11.881 12.858 11.699 12.899 11.603 C13.472 10.255 14.723 9.458 15.285 8.721 C15.877 7.991 16.232 7.061 16.232 6.048 C16.232 3.712 14.347 1.818 12.016 1.801 L12 1.8 L11.984 1.801 C9.653 1.818 7.768 3.712 7.768 6.048 C7.768 7.061 8.123 7.991 8.715 8.721 C9.277 9.458 10.528 10.255 11.101 11.603 C11.142 11.699 11.219 11.881 11.304 12.185 C10.245 11.553 9.557 10.541 8.915 10.051 C8.185 9.459 7.255 9.104 6.242 9.104 C3.896 9.104 1.994 11.006 1.994 13.352 C1.994 15.698 3.896 17.599 6.242 17.599 C7.255 17.599 8.185 17.245 8.915 16.653 C9.605 16.126 10.348 14.996 11.547 14.384 L11.549 15.204 C11.549 18.243 9.916 20.202 7.023 21.82 L7.023 22.2 L16.978 22.2 L16.978 21.82 C14.084 20.202 12.451 18.243 12.451 15.204 L12.453 14.384 C13.652 14.996 14.395 16.126 15.085 16.653 C15.815 17.245 16.745 17.599 17.758 17.599 C20.104 17.599 22.006 15.698 22.006 13.352 C22.006 11.006 20.104 9.104 17.758 9.104 Z",
  ];
  const SUIT_PATHS = SUIT_D.map(function (d) { return new Path2D(d); });

  const RED_FILL = "#ed1c24";
  const BLACK_FILL = "#26252c";
  const BLACK_RIM = "rgba(255, 212, 202, 0.32)";

  const TAU = Math.PI * 2;
  const FLOW_ANGLE = -18 * (Math.PI / 180);
  const FX = Math.cos(FLOW_ANGLE);
  const FY = Math.sin(FLOW_ANGLE);
  const PX = -FY;
  const PY = FX;

  // Lane offsets for the HUD data buses.
  const LANE_V = [-0.85, -0.51, -0.17, 0.17, 0.51, 0.85];

  // Three parallax depth layers. Sizes are in CSS px at a 1440x900 reference viewport.
  const LAYER_SPECS = [
    {
      count: 44, size: [13, 30], speed: [10, 18], alpha: [0.30, 0.52],
      blur: 1.7, spin: 0.18, parallax: 0.35, redRatio: 0.48,
    },
    {
      count: 24, size: [30, 62], speed: [20, 34], alpha: [0.50, 0.82],
      blur: 0, spin: 0.14, parallax: 0.80, redRatio: 0.50,
    },
    {
      count: 7, size: [96, 188], speed: [36, 54], alpha: [0.16, 0.30],
      blur: 0, spin: 0.10, parallax: 1.35, redRatio: 0.55,
    },
  ];

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // Small deterministic PRNG so the static layout is stable across loads.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let ctx = null;
  try {
    ctx = canvas.getContext("2d");
  } catch (err) {
    ctx = null;
  }
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let U = 1;
  let V = 1;
  let sizeScale = 1;
  let layers = [];
  let sprites = new Map();
  let elapsed = 0;
  let running = false;
  let rafId = null;
  let lastTs = 0;
  let camX = 0;
  let camY = 0;
  let camTargetX = 0;
  let camTargetY = 0;
  let resizeTimer = null;

  const motionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false, addEventListener: null, addListener: null };

  function createLayers(density) {
    const rand = mulberry32(0x5eedc0de);
    return LAYER_SPECS.map(function (spec, layerIndex) {
      const count = Math.max(2, Math.round(spec.count * density));
      const items = [];
      for (let i = 0; i < count; i++) {
        const sizeNorm = rand();
        const size = spec.size[0] + sizeNorm * (spec.size[1] - spec.size[0]);
        const lane = ((i * 0.61803398875 + layerIndex * 0.37) % 1) * 2.12 - 1.06;
        const type = Math.floor(rand() * SUIT_PATHS.length);
        items.push({
          type: type,
          red: rand() < spec.redRatio,
          u: (i + rand()) / count,
          v: lane + (rand() - 0.5) * 0.05,
          size: size,
          speed: (spec.speed[0] + rand() * (spec.speed[1] - spec.speed[0])) * (0.85 + 0.3 * sizeNorm),
          rot: rand() * TAU,
          spin: (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.65) * spec.spin,
          wobblePhase: rand() * TAU,
          wobbleSpeed: 0.24 + rand() * 0.44,
          wobbleAmp: 6 + rand() * 14,
          alphaMul: spec.alpha[0] + rand() * (spec.alpha[1] - spec.alpha[0]),
        });
      }
      return { spec: spec, items: items };
    });
  }

  function measure() {
    w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 1);
    h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 1);
    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const tw = Math.round(w * dpr);
    const th = Math.round(h * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    const margin = 160;
    U = 0.5 * (Math.abs(FX) * w + Math.abs(FY) * h) + margin;
    V = 0.5 * (Math.abs(PX) * w + Math.abs(PY) * h) + margin;
    sizeScale = clamp(Math.sqrt((w * h) / (1440 * 900)), 0.62, 1.25);
    sprites.clear();
  }

  function drawSuit(context, type, red, x, y, size, rot, alpha) {
    const k = size / 24;
    const path = SUIT_PATHS[type];
    context.save();
    context.globalAlpha = alpha;
    context.translate(x, y);
    context.rotate(rot);
    context.scale(k, k);
    context.translate(-12, -12);
    if (red) {
      context.fillStyle = RED_FILL;
      context.fill(path);
    } else {
      context.fillStyle = BLACK_FILL;
      context.fill(path);
      // Charcoal suits need a faint warm rim to read against the near-black void.
      const rimPx = clamp(size * 0.04, 0.85, 1.7);
      context.strokeStyle = BLACK_RIM;
      context.lineWidth = rimPx / k;
      context.lineJoin = "round";
      context.stroke(path);
    }
    context.restore();
  }

  function getFarSprite(type, red, size) {
    const q = Math.max(4, Math.round(size / 2) * 2);
    const key = type + (red ? "r" : "k") + q + "@" + dpr;
    let sprite = sprites.get(key);
    if (sprite) return sprite;

    const blur = LAYER_SPECS[0].blur;
    const pad = Math.ceil(blur * 3) + 2;
    const dim = q + pad * 2;
    const off = document.createElement("canvas");
    off.width = Math.max(1, Math.ceil(dim * dpr));
    off.height = Math.max(1, Math.ceil(dim * dpr));
    const c = off.getContext("2d");
    if (c) {
      c.scale(dpr, dpr);
      c.filter = "blur(" + blur + "px)";
      drawSuit(c, type, red, dim / 2, dim / 2, q, 0, 1);
    }
    sprite = { canvas: off, dim: dim };
    sprites.set(key, sprite);
    return sprite;
  }

  function lanePoint(vLane, s) {
    const uPos = s * U;
    const vPos = vLane * V;
    const ox = camX * 0.45;
    const oy = camY * 0.45;
    return [
      w * 0.5 + uPos * FX + vPos * PX + ox,
      h * 0.5 + uPos * FY + vPos * PY + oy,
    ];
  }

  // Faint diagonal data buses with streaming ticks and travelling pulses.
  function drawLanes(context) {
    context.save();
    context.lineWidth = 1;
    for (let li = 0; li < LANE_V.length; li++) {
      const laneV = LANE_V[li];
      const a = lanePoint(laneV, -1.12);
      const b = lanePoint(laneV, 1.12);

      context.strokeStyle = "rgba(255, 74, 54, 0.115)";
      context.beginPath();
      context.moveTo(a[0], a[1]);
      context.lineTo(b[0], b[1]);
      context.stroke();

      context.setLineDash([2, 22]);
      context.lineDashOffset = -(elapsed * (26 + li * 3) + li * 13);
      context.strokeStyle = "rgba(255, 116, 86, 0.24)";
      context.beginPath();
      context.moveTo(a[0], a[1]);
      context.lineTo(b[0], b[1]);
      context.stroke();
    }
    context.setLineDash([]);

    for (let li = 0; li < LANE_V.length; li++) {
      const laneV = LANE_V[li];
      const speed = 0.055 + (li % 3) * 0.012;
      const count = li % 2 === 0 ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const offset = (li * 0.37 + k * 0.53) % 1;
        const s = ((elapsed * speed + offset) % 1) * 2.24 - 1.12;
        const tail = Math.max(-1.12, s - 0.055);
        const p1 = lanePoint(laneV, tail);
        const p2 = lanePoint(laneV, s);
        const grad = context.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
        grad.addColorStop(0, "rgba(255, 70, 48, 0)");
        grad.addColorStop(0.72, "rgba(255, 108, 78, 0.28)");
        grad.addColorStop(1, "rgba(255, 150, 120, 0.7)");
        context.strokeStyle = grad;
        context.lineWidth = 1.8;
        context.beginPath();
        context.moveTo(p1[0], p1[1]);
        context.lineTo(p2[0], p2[1]);
        context.stroke();
        context.fillStyle = "rgba(255, 176, 152, 0.75)";
        context.beginPath();
        context.arc(p2[0], p2[1], 1.4, 0, TAU);
        context.fill();
      }
    }
    context.restore();
  }

  // Slow crimson scanner sweeping down the arena.
  function drawSweep(context) {
    const still = motionQuery.matches;
    const cycle = 12;
    const phase = (((elapsed % cycle) + cycle) % cycle) / cycle;
    const sy = still ? h * 0.34 : phase * (h + 220) - 110;
    const bandH = Math.min(140, Math.max(70, h * 0.18));
    const intensity = still ? 0.55 : 1;

    const grad = context.createLinearGradient(0, sy - bandH, 0, sy);
    grad.addColorStop(0, "rgba(255, 60, 44, 0)");
    grad.addColorStop(0.55, "rgba(255, 60, 44, " + (0.022 * intensity).toFixed(3) + ")");
    grad.addColorStop(0.92, "rgba(255, 78, 54, " + (0.085 * intensity).toFixed(3) + ")");
    grad.addColorStop(1, "rgba(255, 100, 72, " + (0.14 * intensity).toFixed(3) + ")");
    context.fillStyle = grad;
    context.fillRect(0, sy - bandH, w, bandH);

    context.fillStyle = "rgba(255, 122, 92, " + (0.34 * intensity).toFixed(3) + ")";
    context.fillRect(0, sy, w, 1);

    context.fillStyle = "rgba(255, 92, 64, " + (0.22 * intensity).toFixed(3) + ")";
    const dashW = 46;
    const step = 180;
    const shift = still ? 0 : (elapsed * 70) % step;
    for (let x = -step + shift; x < w + step; x += step) {
      context.fillRect(x, sy - 5, dashW, 1);
    }
  }

  function render(dt) {
    if (dt > 0) {
      elapsed += dt;
      const ease = 1 - Math.exp(-dt * 3.2);
      camX += (camTargetX - camX) * ease;
      camY += (camTargetY - camY) * ease;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    drawLanes(ctx);

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const spec = layer.spec;
      const ox = camX * spec.parallax;
      const oy = camY * spec.parallax;
      const items = layer.items;
      for (let i = 0; i < items.length; i++) {
        const p = items[i];
        if (dt > 0) {
          p.u += (p.speed * dt) / (2 * U);
          if (p.u >= 1) p.u -= 1;
        }
        const uPos = (p.u * 2 - 1) * U;
        const wobble = Math.sin(elapsed * p.wobbleSpeed + p.wobblePhase) * p.wobbleAmp;
        const vPos = p.v * V + wobble;
        const x = w * 0.5 + uPos * FX + vPos * PX + ox;
        const y = h * 0.5 + uPos * FY + vPos * PY + oy;
        const size = p.size * sizeScale;
        const rot = p.rot + elapsed * p.spin;

        if (spec.blur > 0) {
          const sprite = getFarSprite(p.type, p.red, size);
          ctx.save();
          ctx.globalAlpha = p.alphaMul;
          ctx.translate(x, y);
          ctx.rotate(rot);
          ctx.drawImage(sprite.canvas, -sprite.dim / 2, -sprite.dim / 2, sprite.dim, sprite.dim);
          ctx.restore();
        } else {
          drawSuit(ctx, p.type, p.red, x, y, size, rot, p.alphaMul);
        }
      }
    }

    drawSweep(ctx);
  }

  function tick(ts) {
    if (!running) return;
    rafId = window.requestAnimationFrame(tick);
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    render(dt);
  }

  function start() {
    if (running || motionQuery.matches) return;
    running = true;
    lastTs = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function applyMotionPreference() {
    if (motionQuery.matches) {
      stop();
      camX = 0;
      camY = 0;
      camTargetX = 0;
      camTargetY = 0;
      render(0);
    } else if (!document.hidden) {
      start();
    }
  }

  function onPointerMove(ev) {
    if (motionQuery.matches || document.hidden) return;
    if (ev.pointerType === "touch") return;
    const nx = clamp((ev.clientX / w) * 2 - 1, -1, 1);
    const ny = clamp((ev.clientY / h) * 2 - 1, -1, 1);
    camTargetX = nx * 18;
    camTargetY = ny * 13;
  }

  function resetPointer() {
    camTargetX = 0;
    camTargetY = 0;
  }

  function onResize() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      resizeTimer = null;
      measure();
      if (motionQuery.matches) render(0);
    }, 100);
  }

  function onVisibilityChange() {
    if (document.hidden) {
      stop();
    } else {
      applyMotionPreference();
      resetPointer();
    }
  }

  function onMotionChange() {
    applyMotionPreference();
  }

  // ---- init ----
  measure();
  const density = clamp((w * h) / (1440 * 900), 0.5, 1.15);
  layers = createLayers(density);
  applyMotionPreference();

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("blur", resetPointer);
  document.addEventListener("pointerleave", resetPointer);
  document.addEventListener("visibilitychange", onVisibilityChange);
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener("change", onMotionChange);
  } else if (motionQuery.addListener) {
    motionQuery.addListener(onMotionChange);
  }
})();
