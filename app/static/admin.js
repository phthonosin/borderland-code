/* Themed stepper buttons for number inputs across the admin console. */
(function () {
  var UP = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 8l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var DOWN = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function enhance(input) {
    if (!input || input.dataset.stepper === "1") return;
    if (input.closest(".num-field")) return;
    var wrap = document.createElement("span");
    wrap.className = "num-field";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    input.dataset.stepper = "1";

    var box = document.createElement("span");
    box.className = "num-btns";
    wrap.appendChild(box);

    function makeButton(cls, label, html, fn) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "num-btn " + cls;
      b.setAttribute("aria-label", label);
      b.tabIndex = -1;
      b.innerHTML = html;
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        if (input.disabled || input.readOnly) return;
        try {
          input[fn]();
        } catch (err) {
          return;
        }
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      return b;
    }

    box.appendChild(makeButton("num-up", "Increase", UP, "stepUp"));
    box.appendChild(makeButton("num-down", "Decrease", DOWN, "stepDown"));
  }

  function run() {
    document.querySelectorAll('input[type="number"]').forEach(enhance);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();

/* Themed custom dropdowns replacing native <select> popups. */
(function () {
  var CHEV = '<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var uid = 0;
  var openWrap = null;

  function enhance(select) {
    if (!select || select.dataset.themedSelect === "1") return;
    if (select.closest(".themed-select")) return;
    select.dataset.themedSelect = "1";

    var wrap = document.createElement("span");
    wrap.className = "themed-select";
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "select-trigger";
    trigger.id = (select.id || ("select-" + (++uid))) + "-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = '<span class="select-label"></span><span class="select-chev" aria-hidden="true">' + CHEV + "</span>";
    wrap.appendChild(trigger);
    var labelEl = trigger.querySelector(".select-label");
    if (select.id) {
      var lab = document.querySelector('label[for="' + select.id + '"]');
      if (lab) lab.htmlFor = trigger.id;
    }

    var menu = document.createElement("ul");
    menu.className = "select-menu";
    menu.id = trigger.id + "-menu";
    menu.setAttribute("role", "listbox");
    trigger.setAttribute("aria-controls", menu.id);
    wrap.appendChild(menu);

    var optionEls = [];
    Array.prototype.forEach.call(select.options, function (opt, i) {
      if (opt.disabled) return;
      var li = document.createElement("li");
      li.className = "select-option";
      li.id = menu.id + "-opt-" + i;
      li.setAttribute("role", "option");
      li.dataset.value = opt.value;
      li.textContent = opt.textContent;
      li.addEventListener("mousedown", function (ev) { ev.preventDefault(); });
      li.addEventListener("click", function () { choose(opt.value); });
      li.addEventListener("mousemove", function () { setActive(optionEls.indexOf(li)); });
      optionEls.push(li);
      menu.appendChild(li);
    });

    var activeIndex = -1;

    function syncFromSelect() {
      var opt = select.options[select.selectedIndex];
      labelEl.textContent = opt ? opt.textContent : "";
      var idx = -1;
      optionEls.forEach(function (li, i) {
        if (li.dataset.value === select.value) idx = i;
        li.setAttribute("aria-selected", li.dataset.value === select.value ? "true" : "false");
      });
      if (idx >= 0) activeIndex = idx;
    }

    function setActive(i) {
      if (!optionEls.length) return;
      activeIndex = (i + optionEls.length) % optionEls.length;
      optionEls.forEach(function (li, n) {
        var on = n === activeIndex;
        li.classList.toggle("active", on);
        if (on) {
          trigger.setAttribute("aria-activedescendant", li.id);
          li.scrollIntoView({ block: "nearest" });
        }
      });
    }

    var host = wrap.closest(".panel");
    function isOpen() { return wrap.classList.contains("open"); }
    function open() {
      if (openWrap && openWrap !== wrap) openWrap._close();
      wrap.classList.add("open");
      if (host) host.classList.add("select-open");
      trigger.setAttribute("aria-expanded", "true");
      var selIdx = -1;
      optionEls.forEach(function (li, i) { if (li.dataset.value === select.value) selIdx = i; });
      setActive(selIdx >= 0 ? selIdx : 0);
      openWrap = wrap;
    }
    function close() {
      wrap.classList.remove("open");
      if (host) host.classList.remove("select-open");
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-activedescendant");
      if (openWrap === wrap) openWrap = null;
    }
    wrap._close = close;

    function choose(value) {
      select.value = value;
      syncFromSelect();
      close();
      trigger.focus();
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    function toggle() { if (isOpen()) close(); else open(); }

    trigger.addEventListener("click", function (ev) {
      ev.preventDefault();
      toggle();
    });
    trigger.addEventListener("keydown", function (ev) {
      var k = ev.key;
      if (k === "ArrowDown" || k === "ArrowUp") {
        ev.preventDefault();
        if (!isOpen()) { open(); return; }
        setActive(activeIndex + (k === "ArrowDown" ? 1 : -1));
      } else if (k === "Enter" || k === " ") {
        ev.preventDefault();
        if (isOpen()) {
          var li = optionEls[activeIndex];
          if (li) choose(li.dataset.value);
        } else {
          open();
        }
      } else if (k === "Escape") {
        if (isOpen()) { ev.preventDefault(); close(); }
      } else if (k === "Home" && isOpen()) {
        ev.preventDefault();
        setActive(0);
      } else if (k === "End" && isOpen()) {
        ev.preventDefault();
        setActive(optionEls.length - 1);
      } else if (k === "Tab") {
        close();
      } else if (k.length === 1 && /[a-z0-9]/i.test(k) && optionEls.length) {
        var ch = k.toLowerCase();
        for (var n = 1; n <= optionEls.length; n++) {
          var idx = (Math.max(activeIndex, -1) + n) % optionEls.length;
          if (optionEls[idx].textContent.trim().toLowerCase().indexOf(ch) === 0) {
            if (!isOpen()) open();
            setActive(idx);
            break;
          }
        }
      }
    });
    document.addEventListener("mousedown", function (ev) {
      if (isOpen() && !wrap.contains(ev.target)) close();
    });
    select.addEventListener("change", syncFromSelect);
    select.addEventListener("sync", syncFromSelect);
    syncFromSelect();
  }

  function run() {
    document.querySelectorAll("select").forEach(enhance);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
