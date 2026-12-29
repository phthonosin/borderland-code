$ErrorActionPreference = 'Stop'

$rootDir = Split-Path -Parent $PSScriptRoot
$orderedFiles = @(
  'src\themes.js',
  'src\audio.js',
  'src\renderers\crt-effects.js',
  'src\renderers\sacred-timeline.js',
  'src\renderers\temporal-loom.js',
  'src\renderers\tempad-terminal.js',
  'src\temporal-monitor.js'
)

$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('/**')
[void]$sb.AppendLine(' * Vulnix Temporal Monitor v2.0.0 - Zero-Dependency Standalone Bundle')
[void]$sb.AppendLine(' * Works via <script src="..."> on both HTTP and local file:// origins,')
[void]$sb.AppendLine(' * and exposes window.TemporalMonitorElement alongside <temporal-monitor>.')
[void]$sb.AppendLine(' */')
[void]$sb.AppendLine('(function (global) {')
[void]$sb.AppendLine("  'use strict';")
[void]$sb.AppendLine('')

foreach ($rel in $orderedFiles) {
  $fullPath = Join-Path $rootDir $rel
  $raw = [System.IO.File]::ReadAllText($fullPath, [System.Text.UTF8Encoding]::new($false))
  $stripped = [regex]::Replace($raw, '(?ms)^import\s+.*?from\s+[''"][^''"]+[''"];\s*\r?\n?', '')
  $stripped = [regex]::Replace($stripped, '(?m)^export\s+(?=(class|function|const|let|var)\b)', '')
  [void]$sb.AppendLine("// ---- $rel ----")
  [void]$sb.AppendLine($stripped.Trim())
  [void]$sb.AppendLine('')
}

[void]$sb.AppendLine("  if (typeof global !== 'undefined') {")
[void]$sb.AppendLine('    global.TemporalMonitorElement = TemporalMonitorElement;')
[void]$sb.AppendLine('  }')
[void]$sb.AppendLine("})(typeof window !== 'undefined' ? window : globalThis);")

$distDir = Join-Path $rootDir 'dist'
if (-not (Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}
$outPath = Join-Path $distDir 'temporal-monitor.bundle.js'
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
[System.IO.File]::WriteAllText($outPath, $sb.ToString(), $utf8NoBom)
$size = (Get-Item $outPath).Length
Write-Host "Built dist\temporal-monitor.bundle.js ($size bytes)"
