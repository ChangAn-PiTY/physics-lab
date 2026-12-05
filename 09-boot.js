(function () {
  'use strict';
  if (window.__labBootInstalled) return;
  window.__labBootInstalled = true;
  var grid = document.getElementById('card-grid');
  if (!grid) return;
  var tip;
  function showTip() {
    if (tip) return;
    tip = document.createElement('div');
    tip.id = 'lab-boot-tip';
    tip.setAttribute('role', 'status');
    tip.textContent = '正在加载计算模块，请稍候…';
    tip.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:#242a25;color:#fff;padding:10px 16px;border-radius:999px;font:13px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.18);max-width:90vw;text-align:center';
    document.body.appendChild(tip);
  }
  function openEarly(e) {
    var card = e.target.closest('.exp-card');
    if (!card || !card.dataset.id) return;
    if (window.Workspace && window.Workspace.ready) return;
    e.preventDefault();
    location.hash = '#/exp/' + card.dataset.id;
    showTip();
  }
  grid.addEventListener('click', openEarly);
  grid.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') openEarly(e);
  });
  var poll = setInterval(function () {
    if (window.Workspace && window.Workspace.ready) {
      clearInterval(poll);
      if (tip) tip.remove();
    }
  }, 300);
})();
