
(function () {
  'use strict';
  var bar = document.createElement('div');
  bar.className = 'ink-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  var raf = 0;
  function update() {
    raf = 0;
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0;
    bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    bar.style.opacity = p > 0.01 ? '.75' : '0';
  }
  window.addEventListener('scroll', function () {
    if (!raf) raf = requestAnimationFrame(update);
  }, { passive: true });
  window.addEventListener('resize', update, { passive: true });
  update();
})();

