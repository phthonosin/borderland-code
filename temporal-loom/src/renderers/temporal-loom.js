import {
  FONT_MONO,
  drawCrispGrid,
  drawCornerBrackets,
  drawCrtBackdrop,
  drawHeaderStrip,
  drawScanlinesAndVignette,
  fitText,
  roundRectPath,
} from './crt-effects.js';

/**
 * Renders Mode 2: Season 2 TVA Engineering / Temporal Loom Monitor.
 * Displays raw multiverse strands feeding into concentric Loom aperture rings,
 * braided Sacred Timeline output, radiation gauges, and throughput multiplier.
 */
export function renderTemporalLoom(ctx, w, h, theme, state) {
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
