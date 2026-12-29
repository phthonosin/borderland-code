(function () {
  const cardId = document.body.dataset.cardId;
  const panel = document.getElementById("card-panel");
  let state = null;
  let fetchOffset = 0;
  let renderedKey = null;
  let lastMessage = null;
  let pending = false;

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
  function getCard() { return state ? state.cards.find((c) => c.id === cardId) : null; }

  function messageHtml() {
    if (!lastMessage) return "";
    return '<div class="alert ' + lastMessage.type + '">' + esc(lastMessage.text) + "</div>";
  }

  function applyState(newState) {
    if (!newState) return;
    state = newState;
    fetchOffset = state.server_time - Date.now() / 1000;
    render();
  }

  async function post(url, body) {
    if (pending) return;
    pending = true;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      const data = await res.json();
      if (data.error) {
        lastMessage = { type: "error", text: data.error };
      } else if (data.result) {
        const r = data.result;
        const type = r.result === "won" || r.result === "stage1_ok" ? "ok"
          : r.result === "failed" ? "error"
          : r.result === "wrong" || r.result === "wrong_stage1" ? "warn" : "info";
        lastMessage = { type: type, text: r.message };
      }
      if (data.state) applyState(data.state);
      else await refresh();
      render();
      if (data.result && data.result.result === "unlocked") {
        window.location.reload();
        return;
      }
    } catch (err) {
      lastMessage = { type: "error", text: "Request failed. Try again." };
      render();
    } finally {
      pending = false;
    }
  }

  function jokerBlocks() {
    const j = state.joker || {};
    if (!j.finalist) return "";  // hidden from non-finalists
    let html = "";
    html += '<div class="joker-box"><h3>Stage 1</h3><p>' + esc(j.stage1_prompt || "") + "</p>" +
      '<p><code>' + esc(j.stage1_b64 || "") + "</code></p>" +
      (j.stage1_solved ? '<div class="alert ok">Stage 1 key accepted.</div>' : "") + "</div>";
    html += '<div class="joker-box"><h3>Stage 2</h3><p>' + esc(j.stage2_prompt || "") + "</p>";
    if (j.twist_revealed) {
      html += '<div class="alert error"><strong>RULE CHANGE:</strong> ' + esc(j.twist_text || "") + "</div>";
    } else {
      const left = j.twist_at ? fmtClock(j.twist_at - serverNow()) : "--:--";
      html += '<div class="alert warn">Rules are not final yet. The rule change hits in <span class="mono">' + left + "</span>.</div>";
    }
    html += "</div>";
    return html;
  }

  function buildPanel() {
    const card = getCard();
    if (!card) {
      panel.innerHTML = '<div class="muted">Loading...</div>';
      return;
    }
    let html = '<div id="card-msg">' + messageHtml() + "</div>";
    const a = card.attempt;
    if (card.status === "available") {
      html += '<h3>Ready to play</h3><p class="muted">The card timer starts the moment you begin. One attempt per card.</p>' +
        '<button class="btn primary" id="start-btn">Start card (' + card.time_limit_min + " min)</button>";
    } else if (card.status === "active" && a) {
      html += '<h3>Card in progress</h3>' +
        '<p>Time left: <span class="timer-big mono" data-deadline="' + a.deadline_at + '">' +
        fmtClock(a.deadline_at - serverNow()) + "</span></p>";
      if (card.kind === "joker") html += jokerBlocks();
      if (card.gm_mode) {
        html += '<div class="alert info">Role-play in progress. The organizer playing Maya will mark this card won or failed.</div>';
      } else {
        const label = card.kind === "joker"
          ? (state.joker.twist_revealed ? "Submit final flag" : "Submit Stage 1 key (JOKER{...})")
          : "Submit flag";
        html += '<div class="flag-form"><input type="text" id="flag-input" placeholder="' +
          esc(card.kind === "joker" ? "JOKER{...}" : "BRDL{...}") + '" autocomplete="off">' +
          '<button class="btn primary" id="submit-btn">' + label + "</button></div>";
      }
      html += '<div style="margin-top:.8rem"><button class="btn danger small" id="abandon-btn">Give up (fail card, ' +
        "-" + card.value + ' min visa)</button></div>';
    } else if (card.status === "won") {
      html += '<div class="alert ok"><strong>Card cleared.</strong> Points and visa time awarded.</div>';
    } else if (card.status === "failed") {
      html += '<div class="alert error"><strong>Card failed.</strong> Visa time was deducted.</div>';
    } else if (card.status === "code_scheduled") {
      const left = card.code_release_at ? fmtClock(card.code_release_at - serverNow()) : "--:--";
      html += '<h3>Round code releases soon</h3>' +
        '<p class="muted">The access code for this level is handed out at the scheduled time. ' +
        "Wait for the countdown, then enter the code to unlock the level and start the challenge.</p>" +
        '<p>Code releases in <span class="timer-big mono" data-release-at="' + esc(card.code_release_at || "") + '">' +
        left + "</span></p>";
    } else if (card.status === "code_locked") {
      let codeLine = "";
      if (card.access_code) {
        codeLine = '<div class="alert info">Round access code: <code id="round-code">' +
          esc(card.access_code) + '</code> ' +
          '<button class="btn secondary small" id="copy-code-btn" type="button">Copy</button></div>';
      }
      html += '<h3>Level access code required</h3>' + codeLine +
        '<p class="muted">Type the access code to unlock this level. ' +
        "The code is checked once for your team.</p>" +
        '<div class="flag-form"><input type="text" id="code-input" placeholder="ACCESS CODE" autocomplete="off">' +
        '<button class="btn primary" id="unlock-btn">Unlock level</button></div>';
    } else if (card.status === "locked") {
      html += '<div class="alert warn"><strong>Locked.</strong> ' + esc(card.lock_reason || "Not unlocked yet.") + "</div>";
    } else if (card.status === "busy") {
      html += '<div class="alert info">Finish your current active card first.</div>';
    } else if (card.status === "closed") {
      html += '<div class="alert info">This card is closed (its phase has ended).</div>';
    } else if (card.status === "upcoming") {
      html += '<div class="alert info">This card is not open yet.</div>';
    } else if (card.status === "eliminated") {
      html += '<div class="alert error">Your visa hit 0. You are out of the main game.</div>';
    }
    panel.innerHTML = html;

    const startBtn = document.getElementById("start-btn");
    if (startBtn) startBtn.onclick = () => post("/api/card/" + cardId + "/start");
    const unlockBtn = document.getElementById("unlock-btn");
    if (unlockBtn) unlockBtn.onclick = () => {
      const input = document.getElementById("code-input");
      const val = input ? input.value.trim() : "";
      if (!val) return;
      post("/api/card/" + cardId + "/unlock", { code: val });
    };
    const codeInput = document.getElementById("code-input");
    if (codeInput) codeInput.onkeydown = (ev) => {
      if (ev.key === "Enter" && unlockBtn) unlockBtn.click();
    };
    const copyBtn = document.getElementById("copy-code-btn");
    if (copyBtn) copyBtn.onclick = async () => {
      const codeEl = document.getElementById("round-code");
      const text = codeEl ? codeEl.textContent : "";
      try {
        await navigator.clipboard.writeText(text);
        lastMessage = { type: "ok", text: "Code copied." };
      } catch (err) {
        lastMessage = { type: "info", text: "Copy failed - type the code manually." };
      }
      updateDynamic();
    };
    const submitBtn = document.getElementById("submit-btn");
    if (submitBtn) submitBtn.onclick = () => {
      const input = document.getElementById("flag-input");
      const val = input ? input.value.trim() : "";
      if (!val) return;
      post("/api/card/" + cardId + "/submit", { flag: val });
    };
    const abandonBtn = document.getElementById("abandon-btn");
    if (abandonBtn) abandonBtn.onclick = () => {
      if (confirm("Give up this card? Visa will be deducted.")) post("/api/card/" + cardId + "/abandon");
    };
    const input = document.getElementById("flag-input");
    if (input) input.onkeydown = (ev) => { if (ev.key === "Enter" && submitBtn) submitBtn.click(); };
  }

  function updateDynamic() {
    const msg = document.getElementById("card-msg");
    if (msg) msg.innerHTML = messageHtml();
    document.querySelectorAll("[data-deadline]").forEach((el) => {
      const dl = parseFloat(el.dataset.deadline);
      el.textContent = fmtClock(dl - serverNow());
    });
    document.querySelectorAll("[data-release-at]").forEach((el) => {
      const ts = parseFloat(el.dataset.releaseAt);
      el.textContent = fmtClock(ts - serverNow());
    });
  }

  function render() {
    if (!state) return;
    const card = getCard();
    if (!card) return;
    const a = card.attempt;
    const key = [card.status, a ? a.id : "", a ? a.status : "", card.access_code || "", state.joker.twist_revealed, state.joker.stage1_solved].join("|");
    if (key !== renderedKey) {
      renderedKey = key;
      buildPanel();
    }
    updateDynamic();
  }

  async function refresh() {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.status === 401) { window.location = "/login"; return; }
      if (res.ok) applyState(await res.json());
    } catch (err) { /* keep polling */ }
  }

  refresh();
  setInterval(refresh, 2000);
  setInterval(updateDynamic, 500);
})();
