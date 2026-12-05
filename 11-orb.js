
(function () {
  'use strict';
  function addOrb() {
    var hero = document.querySelector('.hero');
    if (!hero || hero.querySelector('.ink-orb')) return;
    var orb = document.createElement('div');
    orb.className = 'ink-orb';
    orb.setAttribute('aria-hidden', 'true');
    hero.appendChild(orb);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addOrb, { once: true });
  } else {
    addOrb();
  }
  window.addEventListener('hashchange', function () {
    setTimeout(addOrb, 80);
  });
})();

