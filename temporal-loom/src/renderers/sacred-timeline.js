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
export function renderSacredTimeline(ctx, w, h, theme, state) {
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
