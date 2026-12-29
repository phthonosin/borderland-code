/**
 * Shared high-DPI canvas primitives, TVA seal vector rendering,
 * phosphor grid systems, and CRT scanline/vignette effects.
 */

export const FONT_MONO = '"IBM Plex Mono", "JetBrains Mono", "Cascadia Mono", "Consolas", "Courier New", monospace';
export const FONT_DISPLAY = '"Space Grotesk", "Eurostile", "Segoe UI", system-ui, sans-serif';

/**
 * Draws a crisp retro-futuristic TVA geometric seal emblem.
 */
export function drawTvaLogo(ctx, x, y, width, height, color, glowColor) {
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

export function roundRectPath(ctx, x, y, w, h, r) {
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

export function drawCornerBrackets(ctx, x, y, w, h, len, color, lineWidth = 1.5) {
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

export function drawCrtBackdrop(ctx, w, h, theme) {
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

export function drawCrispGrid(ctx, w, h, theme, opts = {}) {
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
export function fitText(ctx, text, maxWidth) {
  if (maxWidth <= 8) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out.length > 0 ? `${out}…` : '';
}

export function drawHeaderStrip(ctx, w, theme, state, modeTitle) {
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

export function drawScanlinesAndVignette(ctx, w, h, scanlineIntensity, curvature, time, theme) {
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

export function formatTimecode(seconds) {
  const totalFrames = Math.floor(seconds * 24);
  const ff = String(totalFrames % 24).padStart(2, '0');
  const s = Math.floor(seconds) % 60;
  const m = Math.floor(seconds / 60) % 60;
  const hh = String(Math.floor(seconds / 3600) % 99).padStart(2, '0');
  return `${hh}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${ff}`;
}
