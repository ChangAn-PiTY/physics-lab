
(function () {
  'use strict';
  var body = document.body;
  body.classList.add('ink-ui');

  var fine = window.matchMedia && window.matchMedia('(pointer:fine)').matches;
  var wide = function () { return window.innerWidth > 820; };

  // ---------- pointer tilt + sheen on experiment cards ----------
  var tiltRAF = 0, activeCard = null, lastEvent = null;
  function applyTilt() {
    tiltRAF = 0;
    if (!activeCard || !lastEvent) return;
    var r = activeCard.getBoundingClientRect();
    var px = (lastEvent.clientX - r.left) / r.width;
    var py = (lastEvent.clientY - r.top) / r.height;
    var ry = (px - .5) * 6.5;
    var rx = (.5 - py) * 5.5;
    activeCard.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    activeCard.style.setProperty('--ry', ry.toFixed(2) + 'deg');
    activeCard.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    activeCard.style.setProperty('--my', (py * 100).toFixed(1) + '%');
  }
  document.addEventListener('pointermove', function (e) {
    if (!fine || !wide()) return;
    var card = e.target.closest && e.target.closest('.exp-card');
    if (!card) return;
    if (activeCard !== card) {
      if (activeCard) resetCard(activeCard);
      activeCard = card;
    }
    lastEvent = e;
    if (!tiltRAF) tiltRAF = requestAnimationFrame(applyTilt);
  }, { passive: true });
  document.addEventListener('pointerout', function (e) {
    if (!activeCard) return;
    if (e.relatedTarget && activeCard.contains(e.relatedTarget)) return;
    resetCard(activeCard);
    activeCard = null; lastEvent = null;
  }, { passive: true });
  function resetCard(card) {
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--mx', '50%');
    card.style.setProperty('--my', '0%');
  }

  // ---------- click ripple ----------
  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest('.btn, button, .exp-card, .card-go');
    if (!el || el.disabled) return;
    if (el.closest('.no-ink-ripple')) return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var span = document.createElement('span');
    var size = Math.max(r.width, r.height) * 1.8;
    span.className = 'ink-ripple';
    span.style.width = span.style.height = size + 'px';
    span.style.left = (e.clientX - r.left - size / 2) + 'px';
    span.style.top = (e.clientY - r.top - size / 2) + 'px';
    var prev = getComputedStyle(el).position;
    if (prev === 'static') el.style.position = 'relative';
    if (getComputedStyle(el).overflow === 'visible') el.style.overflow = 'hidden';
    el.appendChild(span);
    setTimeout(function () { span.remove(); }, 900);
  }, { passive: true });

  // ---------- route transition ----------
  var app = document.getElementById('app');
  function routeAnim() {
    if (!app) return;
    app.classList.remove('ink-route');
    void app.offsetWidth;
    app.classList.add('ink-route');
    clearTimeout(routeAnim._t);
    routeAnim._t = setTimeout(function () { app.classList.remove('ink-route'); }, 760);
  }
  window.addEventListener('hashchange', routeAnim);

  // ---------- reveal report sections / workspace panels ----------
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .06 });
    function observeReveals() {
      document.querySelectorAll('.report-section, .workspace-page .panel, .workspace-page fieldset').forEach(function (el) {
        if (el.classList.contains('ink-reveal') || el.offsetParent === null) return;
        el.classList.add('ink-reveal');
        io.observe(el);
      });
    }
    observeReveals();
    window.addEventListener('hashchange', function () { setTimeout(observeReveals, 120); });
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('button, a')) setTimeout(observeReveals, 220);
    });
  }

  // ---------- back button (native calls this) ----------
  window.__plBack = function () {
    var sheet = document.getElementById('pl-sheet');
    if (sheet && !sheet.classList.contains('pl-hidden')) {
      var close = document.getElementById('pl-close');
      if (close) close.click(); else sheet.classList.add('pl-hidden');
      return true;
    }
    var undo = document.getElementById('pl-import-undo');
    if (undo && undo.offsetParent !== null) { undo.remove(); return true; }

    var scrim = document.getElementById('scrim');
    var drawer = document.getElementById('drawer');
    if (drawer && (drawer.classList.contains('open') || drawer.getAttribute('aria-hidden') === 'false')) {
      if (scrim) scrim.click();
      return true;
    }
    var dialog = Array.prototype.slice.call(document.querySelectorAll('[role="dialog"], .modal, .ov-dialog'))
      .filter(function (d) { return d.offsetParent !== null && !d.classList.contains('pl-hidden'); })[0];
    if (dialog) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return true;
    }

    var active = Array.prototype.slice.call(document.querySelectorAll('.workspace-page'))
      .filter(function (p) { return p.offsetParent !== null; })[0];
    if (active && active.id !== 'page-data') {
      var dataBtn = Array.prototype.slice.call(document.querySelectorAll('button'))
        .filter(function (b) { return b.offsetParent !== null && b.innerText.trim() === '数据录入'; })[0];
      if (dataBtn) { dataBtn.click(); return true; }
    }
    var h = location.hash || '';
    if (h.indexOf('#/exp/') === 0) {
      location.hash = '#/';
      return true;
    }
    return false;
  };
})();

