(function () {
  const $ = (id) => document.getElementById(id);
  const SUIT_ORDER = ["spades", "clubs", "diamonds", "hearts", "joker"];
  const SUIT_KEY = { spades: "spade", clubs: "club", diamonds: "diamond", hearts: "heart" };
  const SUIT_LABEL = { spades: "Spades", clubs: "Clubs", diamonds: "Diamonds", hearts: "Hearts", joker: "Joker" };
  let state = null;
  let fetchOffset = 0;

  function emblem(suit, variant, title) {
    const id = suit === "joker" ? "sym-joker" : "sym-" + SUIT_KEY[suit] + "-" + variant;
    return (
      '<span class="emblem-wrap is-shine' + (title ? "" : " emblem-mini") + '" title="' + esc(title || "") + '">' +
      '<svg class="suit-emblem" viewBox="0 0 24 24"><use href="#' + id + '"></use></svg></span>'
    );
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmtClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }
  function serverNow() { return Date.now() / 1000 + fetchOffset; }

  function statusLabel(card) {
    switch (card.status) {
      case "available": return "OPEN";
      case "active": return "IN PROGRESS";
      case "won": return "CLEARED";
      case "failed": return "FAILED";
      case "locked": return "LOCKED";
      case "code_locked": return "CODE LOCKED";
      case "code_scheduled": return "RELEASES SOON";
      case "closed": return "CLOSED";
      case "upcoming": return "UPCOMING";
      case "busy": return "FINISH CURRENT CARD";
      case "eliminated": return "OUT";
      default: return String(card.status).toUpperCase();
    }
  }

  function renderEvent() {
    const e = state.event;
    const nameEl = $("phase-name");
    const timerEl = $("phase-timer");
    if (e.state === "not_started") {
      nameEl.textContent = "Event has not started yet. Wait for the organizer.";
      timerEl.textContent = "";
      return;
    }
    if (e.state === "upcoming") {
      nameEl.textContent = "Event starts soon.";
      timerEl.textContent = "";
      return;
    }
    if (e.state === "ended") {
      nameEl.textContent = "Event ended - scores are locked.";
      timerEl.textContent = "";
      return;
    }
    const p = e.phase;
    if (p) {
      nameEl.textContent = p.name;
      let html =
        '<span class="timer-label">Phase ends in</span>' +
        '<b class="timer-clock mono">' + fmtClock(p.end_at - serverNow()) + "</b>";
      if (e.next_phase) {
        html +=
          '<span class="timer-next"><i>Next</i>' + esc(e.next_phase.name) + "</span>";
      }
      timerEl.innerHTML = html;
    }
  }

  function renderStats() {
    const t = state.team;
    $("points").textContent = t.points;
    // Visa clock is frozen outside a level; it only ticks while an attempt is active.
    const a = state.active_attempt;
    let raw = t.visa_raw_min;
    if (a && a.status === "active") {
      const nowS = serverNow();
      const startS = state.server_time;
      const endS = Math.min(nowS, a.deadline_at);
      if (endS > startS) raw -= (endS - startS) / 60;
    }
    const display = Math.max(0, raw);
    const m = Math.floor(display);
    const s = Math.floor((display - m) * 60);
    const visaEl = $("visa");
    visaEl.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    visaEl.style.color = raw <= 0 ? "var(--red)" : "";
    const st = $("visa-status");
    let stState = "ok";
    if (t.eliminated) {
      st.textContent = "Eliminated - 0 visa";
      stState = "danger";
    } else if (raw <= 0) {
      st.textContent = "0 visa - playing for points only";
      stState = "warn";
    } else if (a && a.status === "active") {
      st.textContent = "Ticking - in level";
    } else {
      st.textContent = "Frozen - outside level";
      stState = "idle";
    }
    st.dataset.state = stState;
  }

  function renderActive() {
    const a = state.active_attempt;
    const box = $("active-banner");
    if (!a) { box.innerHTML = ""; return; }
    const rem = fmtClock(a.deadline_at - serverNow());
    box.innerHTML =
      '<div class="alert info">Active card: <a href="/card/' + esc(a.card_id) + '"><strong>' +
      esc(a.card_id) + " - " + esc(a.title) + '</strong></a> &middot; <span class="mono">' +
      rem + " left</span></div>";
  }

  function renderCards() {
    const root = $("cards");
    const sig = state.cards.map((c) => c.id).join(",");
    if (root.dataset.sig !== sig) {
      root.dataset.sig = sig;
      root.dataset.built = "";
      root.innerHTML = "";
    }
    if (!root.dataset.built) {
      let html = "";
      for (const suit of SUIT_ORDER) {
        const has = state.cards.some((c) => c.suit === suit);
        if (!has) continue;
        const count = state.cards.filter((c) => c.suit === suit).length;
        const headEmblem =
          suit === "joker"
            ? emblem("joker", "gold", "Joker")
            : emblem(suit, "red", SUIT_LABEL[suit].slice(0, -1));
        html +=
          '<div class="suit-group" data-suit="' + suit + '"><div class="suit-heading">' +
          '<span class="suit-emblem">' + headEmblem + "</span>" +
          '<span class="suit-title">' + SUIT_LABEL[suit] + "</span>" +
          '<span class="suit-count" data-suit-count="' + suit + '">' + count + " " + (count === 1 ? "CARD" : "CARDS") + "</span>" +
          '<span class="suit-rule"></span>' +
          '</div><div class="cards-grid"></div></div>';
      }
      root.innerHTML = html;
      root.dataset.built = "1";
    }
    for (const suit of SUIT_ORDER) {
      const badge = root.querySelector('[data-suit-count="' + suit + '"]');
      if (!badge) continue;
      const inSuit = state.cards.filter((c) => c.suit === suit);
      const cleared = inSuit.filter((c) => c.status === "won").length;
      badge.textContent = cleared > 0
        ? cleared + "/" + inSuit.length + " CLEARED"
        : inSuit.length + " " + (inSuit.length === 1 ? "CARD" : "CARDS");
    }
    for (const card of state.cards) {
      const group = root.querySelector('.suit-group[data-suit="' + card.suit + '"] .cards-grid');
      if (!group) continue;
      let tile = group.querySelector('[data-card="' + card.id + '"]');
      let html =
        '<div class="top"><span class="rank">' + emblem(card.suit, "red") + "<b>" + esc(card.rank) + "</b>" +
        '</span><span class="status">' + esc(statusLabel(card)) + "</span></div>" +
        '<div class="title">' + esc(card.title) + (card.optional ? ' <span class="pill">optional</span>' : "") + "</div>" +
        '<div class="summary">' + esc(card.summary) + "</div>";
      if (card.lock_reason && (card.status === "locked" || card.status === "code_locked" || card.status === "code_scheduled")) {
        html +=
          '<div class="lock">' +
          '<svg class="lock-icon" viewBox="0 0 16 16" aria-hidden="true">' +
          '<rect x="3.2" y="7" width="9.6" height="6.6" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
          '<path d="M5.3 7V5.3a2.7 2.7 0 0 1 5.4 0V7" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
          "</svg><span>" + esc(card.lock_reason) + "</span></div>";
      }
      if (card.status === "active" && card.attempt) {
        html += '<div class="card-timer mono">' + fmtClock(card.attempt.deadline_at - serverNow()) + " left</div>";
      }
      if (!tile) {
        group.insertAdjacentHTML(
          "beforeend",
          '<a class="card-tile" data-card="' + esc(card.id) + '" href="/card/' + esc(card.id) + '">' + html + "</a>"
        );
        tile = group.querySelector('[data-card="' + card.id + '"]');
      } else {
        tile.innerHTML = html;
      }
      tile.className = "card-tile " + card.status;
    }
  }

  function render() {
    if (!state) return;
    renderEvent();
    renderStats();
    renderActive();
    renderCards();
  }

  async function poll() {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.status === 401) { window.location = "/login"; return; }
      if (res.ok) {
        state = await res.json();
        fetchOffset = state.server_time - Date.now() / 1000;
        render();
      }
    } catch (err) { /* keep polling */ }
  }

  poll();
  setInterval(poll, 2000);
  setInterval(render, 500);
})();
