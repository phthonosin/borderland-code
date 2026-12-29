/* Borderland UI behaviours:
   1. Pointer-tracking CSS vars for subtle specular card lighting (.card-tile, .stat, .auth-panel).
   2. Cursor-hover shine for suit emblems and other .is-shine elements. */
(function () {
  function isShine(el) {
    return el && el.nodeType === 1 && el.closest ? el.closest(".is-shine") : null;
  }

  function isGlowSurface(el) {
    return el && el.nodeType === 1 && el.closest ? el.closest(".card-tile, .stat, .auth-panel") : null;
  }

  document.addEventListener("pointermove", function (ev) {
    var shineEl = isShine(ev.target);
    if (shineEl) {
      var rect = shineEl.getBoundingClientRect();
      if (rect.width && rect.height) {
        shineEl.style.setProperty("--mx", (((ev.clientX - rect.left) / rect.width) * 100).toFixed(1) + "%");
        shineEl.style.setProperty("--my", (((ev.clientY - rect.top) / rect.height) * 100).toFixed(1) + "%");
        shineEl.classList.add("is-lit");
      }
    }
    var cardEl = isGlowSurface(ev.target);
    if (cardEl) {
      var crect = cardEl.getBoundingClientRect();
      if (crect.width && crect.height) {
        cardEl.style.setProperty("--cx", (((ev.clientX - crect.left) / crect.width) * 100).toFixed(1) + "%");
        cardEl.style.setProperty("--cy", (((ev.clientY - crect.top) / crect.height) * 100).toFixed(1) + "%");
      }
    }
  }, { passive: true });

  document.addEventListener("pointerout", function (ev) {
    var el = isShine(ev.target);
    if (!el) return;
    if (ev.relatedTarget && el.contains(ev.relatedTarget)) return;
    el.classList.remove("is-lit");
  });

  document.addEventListener("pointerleave", function (ev) {
    var el = isShine(ev.target);
    if (el) el.classList.remove("is-lit");
  }, true);
})();
