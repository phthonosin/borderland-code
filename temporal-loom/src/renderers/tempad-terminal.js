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
 * Renders Mode 3: Retro-Analog TVA TemPad / Miss Minutes Diagnostics Terminal.
 * Includes animated Miss Minutes clock-face vector badge, active Variant dossier,
 * live scrolling TVA audit log, Time-Door radar quadrant, and interactive softkeys.
 */
export function renderTempadTerminal(ctx, w, h, theme, state) {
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
