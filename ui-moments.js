/* UI Moments-inspired interaction layer for the physics workbench.
   Covers buttons created after load through delegated listeners. */
(function () {
  'use strict';

  var fine = window.matchMedia && window.matchMedia('(pointer:fine)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lastButton = null;

  function targetButton(target) {
    if (!target || !target.closest) return null;
    var el = target.closest('button, .btn, [role="button"]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return null;
    return el;
  }

  function pulse(el) {
    if (!el || reduce) return;
    el.classList.remove('ui-motion-pulse');
    void el.offsetWidth;
    el.classList.add('ui-motion-pulse');
    window.setTimeout(function () { el.classList.remove('ui-motion-pulse'); }, 460);
  }

  function toggleBounce(el) {
    if (!el || reduce || !el.animate) return;
    if (!el.matches('[aria-pressed], [aria-checked], [aria-selected], .chip, .lg-segment-option, .seg button, .tabs button')) return;
    try {
      el.animate([
        { scale: '1' },
        { scale: '.92' },
        { scale: '1.035' },
        { scale: '1' }
      ], { duration: 340, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
    } catch (error) { /* older browser */ }
  }

  document.addEventListener('pointerdown', function (event) {
    var el = targetButton(event.target);
    if (el) lastButton = el;
  }, { capture: true, passive: true });

  document.addEventListener('click', function (event) {
    var el = targetButton(event.target);
    if (!el) return;
    lastButton = el;
    pulse(el);
    toggleBounce(el);
  }, { capture: true });

  /* UI Moments-style magnetic primary buttons. */
  var magnetic = null;
  function resetMagnetic() {
    if (!magnetic) return;
    magnetic.style.translate = '';
    magnetic = null;
  }

  if (fine && !reduce) {
    document.addEventListener('pointermove', function (event) {
      if (window.innerWidth < 821) return;
      var el = event.target && event.target.closest && event.target.closest('.btn.primary, .btn.big, .lg-button');
      if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') {
        resetMagnetic();
        return;
      }
      if (magnetic !== el) {
        resetMagnetic();
        magnetic = el;
      }
      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var dx = Math.max(-3, Math.min(3, (event.clientX - rect.left - rect.width / 2) * .07));
      var dy = Math.max(-2, Math.min(2, (event.clientY - rect.top - rect.height / 2) * .06));
      el.style.translate = dx.toFixed(2) + 'px ' + dy.toFixed(2) + 'px';
    }, { passive: true });

    document.addEventListener('pointerout', function (event) {
      if (!magnetic) return;
      if (event.relatedTarget && magnetic.contains(event.relatedTarget)) return;
      resetMagnetic();
    }, { passive: true });
  }

  /* History count gets a small spring when it changes. */
  var badge = document.getElementById('hist-badge');
  if (badge && window.MutationObserver) {
    var badgeObserver = new MutationObserver(function () {
      if (!badge.textContent.trim() || reduce) return;
      badge.classList.remove('is-bouncing');
      void badge.offsetWidth;
      badge.classList.add('is-bouncing');
      window.setTimeout(function () { badge.classList.remove('is-bouncing'); }, 500);
    });
    badgeObserver.observe(badge, { childList: true, characterData: true, subtree: true });
  }

  /* A successful toast gives the action that produced it a positive pulse,
     following UI Moments' "state, not decoration" rule. */
  var toastWrap = document.getElementById('toast-wrap');
  if (toastWrap && window.MutationObserver) {
    var successWords = /(?:已|完成|成功|保存|导出|导入|复制|下载)/;
    var failureWords = /(?:失败|错误|不足|请先|不可用|取消|无法)/;
    var toastObserver = new MutationObserver(function (records) {
      records.forEach(function (record) {
        Array.prototype.forEach.call(record.addedNodes, function (node) {
          if (!node || node.nodeType !== 1 || !node.classList || !node.classList.contains('toast')) return;
          var text = node.textContent || '';
          if (!successWords.test(text) || failureWords.test(text) || !lastButton) return;
          lastButton.classList.add('ui-motion-success');
          window.setTimeout(function () { lastButton.classList.remove('ui-motion-success'); }, 900);
        });
      });
    });
    toastObserver.observe(toastWrap, { childList: true, subtree: true });
  }
})();
