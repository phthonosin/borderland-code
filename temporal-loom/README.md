# TVA Temporal Monitor (`<temporal-monitor>`)

A high-resolution, zero-dependency, reusable Web Component inspired by the Time Variance Authority (TVA) monitors in Marvel Studios' *Loki* (Seasons 1 & 2).

## Key Features

- **High-DPI / 4K Native Rendering**: Uses `ResizeObserver` + `devicePixelRatio` scaling (configurable up to `4x`) and includes a built-in `exportPNG({ width: 3840, height: 2160 })` 4K snapshot exporter.
- **3 Authentic TVA Display Modes**:
  - `sacred-timeline`: Glowing golden/amber Sacred Timeline stream, upper & lower Redline threshold indicator bars, dynamic Nexus branching curves, clickable telemetry callouts, and Reset Charge pruning animations.
  - `temporal-loom`: Season 2 engineering monitor showing raw multiverse strands weaving through concentric rotating Loom aperture rings, throughput multiplier, and temporal radiation overload states.
  - `tempad-terminal`: Retro-analog DOS mainframe interface featuring an animated Miss Minutes vector badge, active Variant dossier, Time-Door quadrant radar, scrolling audit log, and interactive softkeys.
- **4 Phosphor Themes**: `tva-amber`, `loom-emerald`, `tempad-copper`, `critical-crimson`.
- **3 Enclosure Bezels**: `crt` (1970s retro-futuristic TVA housing with hardware controls), `minimal`, and `none` (frameless for dashboards or OBS overlays).
- **Drop-In Anywhere**: Works via ES Modules (`src/temporal-monitor.js`), TypeScript (`src/temporal-monitor.d.ts`), or the standalone bundle (`dist/temporal-monitor.bundle.js`) over HTTP or `file://`.

## Quick Start

### Standalone Script (Works on `http://` and `file://`)

```html
<script src="./dist/temporal-monitor.bundle.js"></script>

<temporal-monitor
  id="tva"
  mode="sacred-timeline"
  theme="tva-amber"
  bezel="crt"
  redline="0.76">
</temporal-monitor>
```

### ES Module Import

```js
import './src/temporal-monitor.js';
```

## HTML Attributes

| Attribute | Values / Type | Default | Description |
| --- | --- | --- | --- |
| `mode` | `sacred-timeline` \| `temporal-loom` \| `tempad-terminal` | `sacred-timeline` | Active TVA display mode |
| `theme` | `tva-amber` \| `loom-emerald` \| `tempad-copper` \| `critical-crimson` | `tva-amber` | CRT phosphor palette |
| `bezel` | `crt` \| `minimal` \| `none` | `crt` | Outer monitor enclosure style |
| `redline` | `0.35` .. `0.96` | `0.76` | Redline threshold ratio |
| `loom-load` | `10` .. `160` | `64` | Base Temporal Loom load (%) |
| `throughput` | `0.5` .. `99.9` | `1.0` | Loom throughput multiplier |
| `scanlines` | `0` .. `1` | `0.42` | CRT scanline intensity |
| `curvature` | `true` \| `false` | `true` | CRT glass vignette & reflection |
| `audio` | `true` \| `false` | `false` | Synthesized Web Audio CRT hum & chimes |
| `paused` | `true` \| `false` | `false` | Pauses simulation clock |
| `auto-events` | `true` \| `false` | `true` | Periodically spawns organic branches |
| `interactive` | `true` \| `false` | `true` | Enables clicking canvas branches & softkeys |
| `pixel-ratio` | `1` .. `4` | auto DPR | Overrides canvas HiDPI scale factor |
| `unit-id` | string | `TVA-MON-04 // SEC-11` | Hardware unit identifier |
| `timeline-id` | string | `EARTH-616 // SACRED TIMELINE` | Primary stream label |

## JavaScript API

```js
const monitor = document.querySelector('temporal-monitor');

// Spawn a custom branch
const id = monitor.addBranch({
  label: 'BR-991.2',
  realityCode: 'EARTH-838',
  location: 'MANHATTAN // 2024 AD',
  targetAmplitude: 0.86,
  direction: -1,
});

// Trigger a fast Nexus breach across the Redline
monitor.triggerNexusEvent();

// Prune a specific branch or all active branches
monitor.pruneBranch(id);
monitor.pruneAll();

// Bind external live telemetry data (CPU, latency, security anomalies, etc.)
monitor.setData([
  { label: 'AUTH-GW', realityCode: 'LATENCY', amplitude: 0.82, direction: -1 },
  { label: 'EDGE-WAF', realityCode: 'ANOMALY', amplitude: 0.45, direction: 1 },
]);

// Export a crisp 4K PNG frame
const { blob, dataUrl, width, height } = await monitor.exportPNG({
  width: 3840,
  height: 2160,
  download: true,
});
```

## DOM Events

All events bubble and cross Shadow DOM (`composed: true`):

- `tva-branch-created`
- `tva-redline-crossed`
- `tva-branch-pruned`
- `tva-branch-selected`
- `tva-mode-changed`
- `tva-loom-overload`

## Local Scripts (Windows PowerShell)

```powershell
# Rebuild dist/temporal-monitor.bundle.js from src/
powershell -ExecutionPolicy Bypass -File .\scripts\build-bundle.ps1

# Serve locally on http://127.0.0.1:4173/
powershell -ExecutionPolicy Bypass -File .\scripts\serve.ps1
```
