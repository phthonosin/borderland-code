import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const orderedFiles = [
  'src/themes.js',
  'src/audio.js',
  'src/renderers/crt-effects.js',
  'src/renderers/sacred-timeline.js',
  'src/renderers/temporal-loom.js',
  'src/renderers/tempad-terminal.js',
  'src/temporal-monitor.js',
];

function stripModuleSyntax(code) {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^export\s+(?=(class|function|const|let|var)\b)/gm, '');
}

const chunks = orderedFiles.map((relPath) => {
  const fullPath = path.join(rootDir, relPath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  return `// ---- ${relPath} ----\n${stripModuleSyntax(raw).trim()}\n`;
});

const bundle = `/**
 * Vulnix Temporal Monitor v2.0.0 — Zero-Dependency Standalone Bundle
 * Works via <script src="..."> on both HTTP and local file:// origins,
 * and exposes window.TemporalMonitorElement alongside <temporal-monitor>.
 */
(function (global) {
  'use strict';

${chunks.join('\n')}

  if (typeof global !== 'undefined') {
    global.TemporalMonitorElement = TemporalMonitorElement;
  }
})(typeof window !== 'undefined' ? window : globalThis);
`;

const distDir = path.join(rootDir, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const outPath = path.join(distDir, 'temporal-monitor.bundle.js');
fs.writeFileSync(outPath, bundle, 'utf8');
console.log(`Built ${path.relative(rootDir, outPath)} (${Buffer.byteLength(bundle)} bytes)`);
