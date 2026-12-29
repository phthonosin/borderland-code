(function () {
  const tbody = document.getElementById("score-rows");
  if (!tbody) return;

  const monitor = document.getElementById("score-monitor");
  const monitorMeta = document.getElementById("monitor-meta");
  const BRANCH_REACH = 0.18;
  let lastMonitorSig = null;
  let reducedMotionApplied = false;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmtVisa(min) {
    const total = Math.max(0, Math.floor(min * 60));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function monitorLimit() {
    const w = window.innerWidth;
    if (w < 600) return 3;
    if (w < 900) return 5;
    return 7;
  }

  // Map live ranking rows onto the Temporal Monitor's Sacred Timeline:
  // each tracked team becomes a branch, amplitude scales with points, #1 is selected.
  function syncMonitor(rows) {
    const all = Array.isArray(rows) ? rows : [];
    const limit = monitorLimit();
    const shown = all.slice(0, limit);
    const sig = JSON.stringify([
      limit,
      shown.map((r) => [r.team_id, r.rank, r.name, r.points]),
    ]);

    if (monitorMeta) {
      monitorMeta.textContent = !all.length
        ? "AWAITING TEAMS"
        : all.length > limit
          ? "TRACKING TOP " + limit + " OF " + all.length + " TEAMS"
          : "TRACKING " + all.length + (all.length === 1 ? " TEAM" : " TEAMS");
    }

    if (!monitor || typeof monitor.setData !== "function" || sig === lastMonitorSig) return;
    lastMonitorSig = sig;

    if (!reducedMotionApplied && window.matchMedia) {
      reducedMotionApplied = true;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        monitor.setAttribute("paused", "true");
      }
    }

    if (!shown.length) {
      monitor.setData([]);
      return;
    }

    const maxPts = Math.max(1, ...shown.map((r) => Number(r.points) || 0));
    // Keep the last tag fully inside the canvas so it never flips back over a neighbour.
    const mw = monitor.getBoundingClientRect().width || 1000;
    const cardW = Math.min(182, Math.max(138, Math.round(mw * 0.18)));
    const minOrigin = 0.06;
    // 12px card offset + 10px component right padding + 4px breathing room = 26px.
    const maxOrigin = Math.max(minOrigin, (mw - 26 - cardW) / mw - BRANCH_REACH);
    const originSpan = maxOrigin - minOrigin;
    const branches = shown.map((r, i) => {
      const n = shown.length;
      const pts = Number(r.points) || 0;
      const norm = Math.max(0, Math.min(1, pts / maxPts));
      const amp = 0.24 + norm * 0.5;
      const rawName = String(r.name || "TEAM").toUpperCase();
      const label = rawName.length > 15 ? rawName.slice(0, 14) + "\u2026" : rawName;
      return {
        id: "TEAM-" + r.team_id,
        label: label,
        realityCode: "#" + r.rank + " // " + pts + " PTS",
        location: "RANK #" + r.rank,
        originX: n === 1 ? minOrigin + originSpan / 2 : minOrigin + (i / (n - 1)) * originSpan,
        reachX: BRANCH_REACH,
        direction: i % 2 === 0 ? -1 : 1,
        amplitude: amp * 0.5,
        targetAmplitude: amp,
        growthRate: 0.32,
        selected: i === 0,
      };
    });
    monitor.setData(branches);
  }

  async function poll() {
    try {
      const res = await fetch("/api/scoreboard", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const rows = Array.isArray(data.ranking) ? data.ranking : [];
      tbody.innerHTML = rows.length
        ? rows.map((r) =>
            '<tr><td class="mono rank-cell">' + r.rank + "</td><td>" + esc(r.name) +
            '</td><td class="mono pts-cell">' + r.points + '</td><td class="mono visa-cell">' +
            fmtVisa(r.visa_display_min) + "</td></tr>"
          ).join("")
        : '<tr><td colspan="4" class="muted">No teams yet.</td></tr>';
      syncMonitor(rows);
    } catch (err) { /* ignore */ }
  }

  poll();
  setInterval(poll, 2000);
})();
