
'use strict';
/* SECTION: utils */
function $(sel, root){ return (root || document).querySelector(sel); }
function h(tag, cls, text){
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
var CN_NUM = ['一','二','三','四','五','六','七','八','九','十','十一','十二'];
var SUP_MAP = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','-':'⁻'};
function sup(n){ return String(n).split('').map(function(c){ return SUP_MAP[c] || c; }).join(''); }
function num(x, sig){
  sig = sig || 6;
  if (x == null || !isFinite(x)) return '—';
  if (x === 0) return '0';
  var ax = Math.abs(x);
  if (ax >= 1e6 || ax < 1e-4){
    var e = Math.floor(Math.log10(ax));
    return (x / Math.pow(10, e)).toFixed(Math.max(0, sig - 1)) + '×10' + sup(e);
  }
  return String(parseFloat(x.toPrecision(sig)));
}
function sci(x, mant){
  if (x == null || !isFinite(x) || x === 0) return num(x);
  mant = mant == null ? 4 : mant;
  var e = Math.floor(Math.log10(Math.abs(x)));
  return (x / Math.pow(10, e)).toFixed(mant) + '×10' + sup(e);
}
function expr(x, u, unit){
  if (x == null || !isFinite(x)) return '—';
  if (u == null || !isFinite(u) || u <= 0) return num(x) + ' ' + (unit || '');
  var d = settings.uDigits;
  var ur = parseFloat(u.toPrecision(d));
  var ax = Math.abs(x);
  if (ax >= 1e5 || (ax > 0 && ax < 1e-3)){
    var e = Math.floor(Math.log10(ax));
    var um = ur / Math.pow(10, e);
    var dec = Math.max(0, d - 1 - Math.floor(Math.log10(um)));
    return '(' + (x / Math.pow(10, e)).toFixed(dec) + ' ± ' + um.toFixed(dec) + ')×10' + sup(e) + ' ' + (unit || '');
  }
  var place = Math.floor(Math.log10(ur));
  var dec = d - 1 - place;
  if (dec < 0){
    var p = Math.pow(10, -dec);
    return String(Math.round(x / p) * p) + ' ± ' + String(Math.round(ur / p) * p) + ' ' + (unit || '');
  }
  return x.toFixed(dec) + ' ± ' + ur.toFixed(dec) + ' ' + (unit || '');
}
function mean(a){ var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
function sdev(a){
  if (a.length < 2) return 0;
  var m = mean(a), s = 0;
  for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
  return Math.sqrt(s / (a.length - 1));
}
var T683 = {2:1.84,3:1.32,4:1.20,5:1.14,6:1.11,7:1.09,8:1.08,9:1.07,10:1.06};
var T95 = {2:12.71,3:4.30,4:3.18,5:2.78,6:2.57,7:2.45,8:2.36,9:2.31,10:2.26};
function tFactor(n){
  if (!settings.tCorr || n > 10) return 1;
  var tab = settings.P === '0.95' ? T95 : T683;
  return tab[Math.max(2, n)] || 1;
}
function uA(a){ var n = a.length; return tFactor(n) * sdev(a) / Math.sqrt(n); }
function uB(delta){ return delta / Math.sqrt(3); }
function comb(){ var s = 0; for (var i = 0; i < arguments.length; i++) s += arguments[i] * arguments[i]; return Math.sqrt(s); }
function linfit(xs, ys){
  var n = xs.length, Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0;
  for (var i = 0; i < n; i++){ Sx += xs[i]; Sy += ys[i]; Sxx += xs[i]*xs[i]; Syy += ys[i]*ys[i]; Sxy += xs[i]*ys[i]; }
  var denom = n * Sxx - Sx * Sx;
  var k = (n * Sxy - Sx * Sy) / denom;
  var b = (Sy - k * Sx) / n;
  var r = (n * Sxy - Sx * Sy) / Math.sqrt(denom * (n * Syy - Sy * Sy));
  var sk = Math.abs(k) * Math.sqrt(Math.max(0, (1 / (r * r) - 1)) / (n - 2));
  var sb = sk * Math.sqrt(Sxx / n);
  return {n:n, Sx:Sx, Sy:Sy, Sxx:Sxx, Syy:Syy, Sxy:Sxy, k:k, b:b, r:r, r2:r*r, sk:sk, sb:sb};
}
function sgn(b, sig){ return (b < 0 ? ' − ' : ' + ') + num(Math.abs(b), sig); }
function outlierFlags(a){
  var m = mean(a), s = sdev(a), flags = [];
  for (var i = 0; i < a.length; i++) flags.push(s > 0 && Math.abs(a[i] - m) > 3 * s);
  return flags;
}
/* SECTION: storage & settings */
var store = {
  get: function(key, fallback){ try{ var v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v); }catch(e){ return fallback; } },
  set: function(key, val){ try{ localStorage.setItem(key, JSON.stringify(val)); }catch(e){} },
  del: function(key){ try{ localStorage.removeItem(key); }catch(e){} }
};
var settings = store.get('labwb.settings', {P:'0.683', k:2, uDigits:2, tCorr:true});
function saveSettings(){ store.set('labwb.settings', settings); }
var histRecords = store.get('labwb.histRecords', []);
function saveHistory(){ store.set('labwb.histRecords', histRecords); updateHistBadge(); }
function updateHistBadge(){ var b = $('#hist-badge'); if (b) b.textContent = histRecords.length ? String(histRecords.length) : ''; }
/* SECTION: toast */
function toast(msg, action){
  var wrap = $('#toast-wrap');
  var t = h('div', 'toast');
  t.appendChild(h('span', null, msg));
  var timer = setTimeout(function(){ if (t.parentNode) t.parentNode.removeChild(t); }, action ? 6000 : 3200);
  if (action){
    var btn = h('button', null, action.label);
    btn.addEventListener('click', function(){ clearTimeout(timer); if (t.parentNode) t.parentNode.removeChild(t); action.fn(); });
    t.appendChild(btn);
  }
  wrap.appendChild(t);
}
/* SECTION: icons */
var ICONS = {
  pendulum: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 3h16"/><path d="M12 3l4.2 12.5"/><circle cx="16.8" cy="17.5" r="2.8"/><path d="M5 21c2-1.4 4.5-2.1 7-2.1" opacity=".5"/></svg>',
  young: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 2v20"/><path d="M6 6h9"/><path d="M15 6v5"/><path d="M12 11h6l-1.5 4h-3z"/><path d="M15 15v3"/><path d="M9 20h6" opacity=".5"/><path d="M19 3l2 2-2 2" opacity=".6"/></svg>',
  newton: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2.2"/></svg>',
  scope: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="2.5" y="4" width="19" height="14" rx="2"/><path d="M5.5 11q2.4-6 4.8 0t4.8 0t3.4 0"/><path d="M8 21h8"/></svg>',
  fit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 20V4"/><path d="M4 20h16"/><circle cx="8" cy="15" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="11" r="1.4" fill="currentColor" stroke="none"/><circle cx="16" cy="8.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="5.5" r="1.4" fill="currentColor" stroke="none"/><path d="M6 17.5L20 4.5"/></svg>'
};
/* SECTION: chart builders */
var CHART_COLORS = ['#2456d6','#d64545','#0d9463','#d97706','#6d4fc4','#0e8fa8'];
function fitChartOpt(title, sub, xs, ys, fit, xName, yName, xDec, yDec){
  var mob = window.innerWidth <= 768;
  var xmin = Math.min.apply(null, xs), xmax = Math.max.apply(null, xs);
  var pad = (xmax - xmin) * 0.08 || Math.abs(xmax) * 0.08 || 1;
  var x0 = xmin - pad, x1 = xmax + pad;
  return {
    backgroundColor: '#ffffff',
    title: {text: title, subtext: sub || '', left: 'center', top: mob ? 4 : 8,
      textStyle: {fontSize: mob ? 13 : 15, color: '#1c2b3a'}, subtextStyle: {fontSize: 11, color: '#5b6774'}},
    tooltip: {trigger: 'item', formatter: function(p){
      if (p.componentType !== 'series' || !Array.isArray(p.value)) return '';
      return p.seriesName + '<br/>' + xName + ': ' + Number(p.value[0]).toFixed(xDec) + '<br/>' + yName + ': ' + Number(p.value[1]).toFixed(yDec);
    }},
    legend: {bottom: 0, left: 'center', data: ['测量值','拟合直线'], textStyle: {color: '#5b6774', fontSize: 12}},
    grid: {top: mob ? '16%' : '18%', bottom: '24%', left: '9%', right: '6%', containLabel: true},
    xAxis: {type: 'value', name: xName, nameLocation: 'middle', nameGap: 30, min: x0, max: x1,
      nameTextStyle: {color: '#1c2b3a', fontSize: 12},
      axisLabel: {color: '#5b6774', formatter: function(v){ return Number(v).toFixed(xDec); }},
      splitLine: {lineStyle: {color: '#ece4d2'}}},
    yAxis: {type: 'value', name: yName, nameLocation: 'middle', nameGap: 52, scale: true,
      nameTextStyle: {color: '#1c2b3a', fontSize: 12},
      axisLabel: {color: '#5b6774', formatter: function(v){ return Number(v).toFixed(yDec); }},
      splitLine: {lineStyle: {color: '#ece4d2'}}},
    series: [
      {name: '测量值', type: 'scatter', symbolSize: 9, itemStyle: {color: '#2456d6'},
        data: xs.map(function(x, i){ return [x, ys[i]]; }),
        label: {show: true, position: 'top', fontSize: 10, color: '#334155',
          formatter: function(p){ return Number(p.value[1]).toFixed(yDec); }}},
      {name: '拟合直线', type: 'line', showSymbol: false, itemStyle: {color: '#d64545'},
        lineStyle: {width: 2, color: '#d64545'}, tooltip: {show: false},
        data: [[x0, fit.k * x0 + fit.b], [x1, fit.k * x1 + fit.b]]}
    ]
  };
}
function scopeChartOpt(Vdiv, tdiv, H, W, N, Vpp, T, f){
  var mob = window.innerWidth <= 768;
  var periodDiv = W / N, ampDiv = H / 2;
  var pts = [];
  for (var x = 0; x <= 10.0001; x += 0.02){
    pts.push([Number(x.toFixed(2)), Number((ampDiv * Math.sin(2 * Math.PI * x / periodDiv)).toFixed(3))]);
  }
  var yMax = Math.max(4, Math.ceil(ampDiv + 1));
  return {
    backgroundColor: '#0a1220',
    title: {text: '示波器波形重建（由测量参数绘制）', subtext: '垂直灵敏度 ' + num(Vdiv) + ' V/div · 扫描时间 ' + num(tdiv * 1000) + ' ms/div',
      left: 'center', top: mob ? 4 : 8, textStyle: {fontSize: mob ? 13 : 15, color: '#dbeafe'}, subtextStyle: {fontSize: 11, color: '#7d95b8'}},
    tooltip: {show: false},
    grid: {top: mob ? '18%' : '20%', bottom: '14%', left: '9%', right: '5%', containLabel: true},
    xAxis: {type: 'value', min: 0, max: 10, interval: 1, name: '水平 (div)', nameLocation: 'middle', nameGap: 30,
      nameTextStyle: {color: '#7d95b8', fontSize: 12},
      axisLabel: {color: '#7d95b8', formatter: function(v){ return Number(v).toFixed(0); }},
      axisLine: {lineStyle: {color: '#2c4a72'}},
      splitLine: {show: true, lineStyle: {color: '#1d3a5f'}}},
    yAxis: {type: 'value', min: -yMax, max: yMax, interval: 1, name: '垂直 (div)', nameLocation: 'middle', nameGap: 40,
      nameTextStyle: {color: '#7d95b8', fontSize: 12},
      axisLabel: {color: '#7d95b8', formatter: function(v){ return Number(v).toFixed(0); }},
      axisLine: {lineStyle: {color: '#2c4a72'}},
      splitLine: {show: true, lineStyle: {color: '#1d3a5f'}}},
    graphic: [{type: 'text', right: 18, top: mob ? 44 : 52,
      style: {text: 'Vpp = ' + num(Vpp) + ' V    T = ' + num(T * 1000) + ' ms\nf = ' + num(f) + ' Hz', fill: '#3df5a6', fontSize: 12, fontFamily: 'monospace', lineHeight: 18}}],
    series: [{name: 'CH1', type: 'line', showSymbol: false, smooth: false,
      itemStyle: {color: '#3df5a6'}, lineStyle: {width: 2.2, color: '#3df5a6', shadowColor: 'rgba(61,245,166,.55)', shadowBlur: 8},
      data: pts,
      markLine: {silent: true, symbol: 'none',
        lineStyle: {color: '#d97706', type: 'dashed', width: 1.2},
        label: {color: '#d97706', fontSize: 11, position: 'insideEndTop', formatter: '1 个周期'},
        data: [{xAxis: periodDiv}]}
    }]
  };
}
/* SECTION: icons-ext */
Object.assign(ICONS, {
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2.2 5-5 2.2 2.2-5z"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2" opacity=".55"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 12h2l2-5 3 10 3-14 2.5 9H21"/><path d="M3 18h18" opacity=".4"/></svg>',
  atom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="9" ry="4"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(120 12 12)"/></svg>',
  drop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3s6 6.6 6 11a6 6 0 01-12 0c0-4.4 6-11 6-11z"/><path d="M9.5 14a2.6 2.6 0 002.6 2.6" opacity=".6"/></svg>',
  bridge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3l7 7-7 7-7-7z"/><path d="M12 3v18" opacity=".5"/><circle cx="12" cy="10" r="1.6"/><path d="M5 10H2M22 10h-3" opacity=".6"/></svg>',
  prism: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l8 15H4z"/><path d="M2 12h6"/><path d="M15 13l7-3M15 15l7 1M15 17l6 4" opacity=".65"/></svg>'
});
/* SECTION: bar-chart-builder */
function barChartOpt(title, sub, cats, series, yName, dec){
  var mob = window.innerWidth <= 768;
  return {
    backgroundColor: '#ffffff',
    title: {text: title, subtext: sub || '', left: 'center', top: mob ? 4 : 8,
      textStyle: {fontSize: mob ? 13 : 15, color: '#1c2b3a'}, subtextStyle: {fontSize: 11, color: '#5b6774'}},
    tooltip: {trigger: 'axis', axisPointer: {type: 'shadow'}, formatter: function(ps){
      if (!Array.isArray(ps)) ps = [ps];
      var out = ps[0].name;
      for (var i = 0; i < ps.length; i++){
        var v = Array.isArray(ps[i].value) ? ps[i].value[1] : ps[i].value;
        out += '<br/>' + ps[i].marker + ps[i].seriesName + ': ' + Number(v).toFixed(dec);
      }
      return out;
    }},
    legend: {bottom: 0, left: 'center', textStyle: {color: '#5b6774', fontSize: 12}},
    grid: {top: mob ? '16%' : '18%', bottom: '20%', left: '8%', right: '6%', containLabel: true},
    xAxis: {type: 'category', data: cats, axisLabel: {color: '#5b6774', fontSize: 12, interval: 0},
      axisLine: {lineStyle: {color: '#cbb98d'}}},
    yAxis: {type: 'value', name: yName || '', nameTextStyle: {color: '#1c2b3a', fontSize: 12}, scale: true,
      axisLabel: {color: '#5b6774', formatter: function(v){ return Number(v).toFixed(dec); }},
      splitLine: {lineStyle: {color: '#ece4d2'}}},
    series: series.map(function(s, i){
      return {name: s.name, type: 'bar', barMaxWidth: 46, itemStyle: {color: s.color, borderRadius: [4,4,0,0]},
        data: s.data,
        label: {show: true, position: i === 0 ? 'top' : 'inside', fontSize: 11,
          color: i === 0 ? '#334155' : '#ffffff',
          formatter: function(p){ return Number(p.value).toFixed(dec); }}};
    })
  };
}
/* SECTION: math-tex helpers */
function pretty(s){
  s=String(s);
  var parts=s.split(/\$([^$]+)\$/g);
  var map=[['ΔL̄','$\\overline{\\Delta L}$'],['λ̄','$\\bar{\\lambda}$'],['v̄','$\\bar{v}$'],['ē','$\\bar{e}$'],['ΔL','$\\Delta L$'],['ΔU','$\\Delta U$'],['ΔI','$\\Delta I$'],['Δt','$\\Delta t$'],['Δn','$\\Delta n$'],['ΔK','$\\Delta K$'],['ΔR₀','$\\Delta R_0$']];
  for(var i=0;i<parts.length;i++){
    if(i%2===1) continue;
    var t=parts[i];
    t=t.replace(/([A-Za-z])_\(([^)]*)\)/g,function(m,b,sub){return '$'+b+'_{'+sub+'}$';});
    t=t.replace(/([A-Za-z])_([A-Za-z0-9]+)/g,function(m,b,sub){return '$'+b+'_{'+sub+'}$';});
    for(var k=0;k<map.length;k++){ t=t.split(map[k][0]).join(map[k][1]); }
    parts[i]=t;
  }
  return parts.map(function(x,i){ return i%2===1 ? '$'+x+'$' : x; }).join('');
}

function tn(x, sig){
  sig = sig || 6;
  if (x == null || !isFinite(x)) return '\\text{—}';
  if (x === 0) return '0';
  var ax = Math.abs(x);
  if (ax >= 1e6 || ax < 1e-4){
    var e = Math.floor(Math.log10(ax));
    return (x / Math.pow(10, e)).toFixed(Math.max(0, sig - 1)) + '\\times 10^{' + e + '}';
  }
  return String(parseFloat(x.toPrecision(sig)));
}
function texExpr(x, u, unit){
  var uTex = unit ? '\\ ' + unit : '';
  if (x == null || !isFinite(x)) return '\\text{—}';
  if (u == null || !isFinite(u) || u <= 0) return tn(x) + uTex;
  var d = settings.uDigits;
  var ur = parseFloat(u.toPrecision(d));
  var ax = Math.abs(x);
  if (ax >= 1e5 || (ax > 0 && ax < 1e-3)){
    var e = Math.floor(Math.log10(ax));
    var um = ur / Math.pow(10, e);
    var dec = Math.max(0, d - 1 - Math.floor(Math.log10(um)));
    return '\\left(' + (x / Math.pow(10, e)).toFixed(dec) + ' \\pm ' + um.toFixed(dec) + '\\right)\\times 10^{' + e + '}' + uTex;
  }
  var place = Math.floor(Math.log10(ur));
  var dec = d - 1 - place;
  if (dec < 0){ var p = Math.pow(10, -dec); return (Math.round(x / p) * p) + ' \\pm ' + (Math.round(ur / p) * p) + uTex; }
  return x.toFixed(dec) + ' \\pm ' + ur.toFixed(dec) + uTex;
}
function texNum(x, sig){ return tn(x, sig); }
function renderTexDisplay(el, latex){
  if (window.katex){
    try { el.innerHTML = katex.renderToString(latex, {displayMode:true, throwOnError:false, strict:'ignore', trust:false}); return; }
    catch(e){}
  }
  el.textContent = latexToPlain(latex);
}
function renderTexMixed(el, str, big){
  el.innerHTML = '';
  var parts = String(str).split(/\$([^$]+)\$/g);
  for (var i = 0; i < parts.length; i++){
    if (i % 2 === 1){
      var span = document.createElement('span');
      var tex = big ? '\\displaystyle ' + parts[i] : parts[i];
      if (window.katex){
        try { span.innerHTML = katex.renderToString(tex, {displayMode:false, throwOnError:false, strict:'ignore', trust:false}); }
        catch(e){ span.textContent = latexToPlain(parts[i]); }
      } else span.textContent = latexToPlain(parts[i]);
      el.appendChild(span);
    } else if (parts[i]){
      el.appendChild(document.createTextNode(parts[i]));
    }
  }
}
function latexToPlain(s){
  return String(s)
    .replace(/\\left|\\right|\\displaystyle/g, '')
    .replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
    .replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    .replace(/\\bar\{([^{}]*)\}/g, '$1\u0304')
    .replace(/\\mathrm\{([^{}]*)\}/g, '$1').replace(/\\text\{([^{}]*)\}/g, '$1')
    .replace(/\\times/g, '×').replace(/\\cdot/g, '·').replace(/\\pm/g, '±')
    .replace(/\\sum/g, 'Σ').replace(/\\pi/g, 'π').replace(/\\mu/g, 'μ').replace(/\\eta/g, 'η')
    .replace(/\\rho/g, 'ρ').replace(/\\lambda/g, 'λ').replace(/\\delta/g, 'δ').replace(/\\beta/g, 'β')
    .replace(/\\theta/g, 'θ').replace(/\\Delta/g, 'Δ').replace(/\\Omega/g, 'Ω').replace(/\\partial/g, '∂')
    .replace(/\\sin/g, 'sin').replace(/\\cos/g, 'cos').replace(/\\cot/g, 'cot').replace(/\\ln/g, 'ln')
    .replace(/\\quad|\\,|\\;|\\ /g, ' ').replace(/\\%/g, '%').replace(/\\circ/g, '°')
    .replace(/\^\{([^{}]*)\}/g, '^($1)').replace(/\^([A-Za-z0-9])/g, '^$1')
    .replace(/_\{([^{}]*)\}/g, '_$1').replace(/_([A-Za-z0-9])/g, '_$1')
    .replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}

/* SECTION: exp-sanxian */
var EXP_SANXIAN = {
  id: 'sanxian', name: '三线摆法测转动惯量', room: '106', cat: '力学', icon: 'pendulum',
  tags: ['累积放大法', '平行轴定理', '逐次重复测量'],
  desc: '测下圆盘转动惯量并验证平行轴定理：30 次全振动计时×5 次重复，与理论值比较误差。',
  principle: '三线摆周期与转动惯量关系 $J_0 = \\dfrac{m_0\\, g\\, R\\, r}{4\\pi^2 H}\\, T_0^2$，其中 $R$、$r$ 为下、上盘悬孔圆有效半径，$R=\\frac{\\sqrt{3}}{3}a$、$r=\\frac{\\sqrt{3}}{3}b$（$a$、$b$ 为悬孔间距离），实际计算直接用 $R\\,r = \\frac{ab}{3}$。圆盘理论值 $J_0\' = \\frac{1}{8}m_0 D^2$（$D$ 为几何直径）。两相同圆柱对称放置验证平行轴定理：$J_1 = \\frac{1}{2}\\left[\\frac{(m_0+2m_1)\\,g\\,R\\,r}{4\\pi^2 H}T_1^2 - J_0\\right]$，理论值 $J_1\' = \\frac{1}{2}m_1 R_1^2 + m_1 d^2$，$d = \\frac{D}{2} - x$。周期用累积放大法：测 30 次全振动总时间，重复 5 次。',
  fields: [
    {key:'m0', group:'圆盘参数', label:'下圆盘质量 m₀', unit:'g', def:800.0, min:1},
    {key:'D', group:'圆盘参数', label:'下圆盘几何直径 D', unit:'cm', def:24.00, min:1},
    {key:'a', group:'圆盘参数', label:'下盘悬孔间距离 a', unit:'cm', def:14.00, min:0.1},
    {key:'b', group:'圆盘参数', label:'上盘悬孔间距离 b', unit:'cm', def:6.00, min:0.1},
    {key:'H', group:'圆盘参数', label:'上下盘垂直距离 H（测 5 次）', type:'table', cols:[{key:'H', label:'H', unit:'cm'}], rows:['第1次','第2次','第3次','第4次','第5次'], def:[[50.00],[50.05],[49.95],[50.00],[50.02]], min:1},
    {key:'n', group:'圆盘参数', label:'每次计时的全振动次数', unit:'次', def:30, min:1},
    {key:'t', group:'周期测量（实表 3.1）', label:'30 次全振动时间（下圆盘 / 下圆盘+圆柱体，各 5 次）', type:'table', cols:[{key:'t0', label:'下圆盘 t₀', unit:'s'},{key:'t1', label:'下圆盘+圆柱体 t₁', unit:'s'}], rows:['第1次','第2次','第3次','第4次','第5次'], def:[[68.30,67.34],[68.25,67.30],[68.36,67.40],[68.28,67.32],[68.33,67.36]], min:0.1},
    {key:'m1', group:'圆柱体参数（平行轴定理）', label:'单个圆柱质量 m₁', unit:'g', def:200.0, min:1},
    {key:'R1', group:'圆柱体参数（平行轴定理）', label:'圆柱底面半径 R₁', unit:'cm', def:2.00, min:0.1},
    {key:'x', group:'圆柱体参数（平行轴定理）', label:'小孔中心到盘边缘距离 x', unit:'cm', def:4.00, min:0},
    {key:'g', group:'常量与仪器误差限', label:'当地重力加速度 g', unit:'m/s²', def:9.794, min:9},
    {key:'dm', group:'常量与仪器误差限', label:'天平 Δm', unit:'g', def:0.1, min:0},
    {key:'dCal', group:'常量与仪器误差限', label:'游标卡尺 Δ', unit:'cm', def:0.002, min:0},
    {key:'dTape', group:'常量与仪器误差限', label:'钢卷尺 Δ', unit:'cm', def:0.1, min:0},
    {key:'dt', group:'常量与仪器误差限', label:'毫秒仪 Δt', unit:'s', def:0.01, min:0}
  ],
  compute: function(v){
    var PI = Math.PI, g = v.g;
    var Hs = v.H.map(function(r){ return r[0]; });
    var t0 = v.t.map(function(r){ return r[0]; }), t1 = v.t.map(function(r){ return r[1]; });
    var H = mean(Hs) / 100, T0 = mean(t0) / v.n, T1 = mean(t1) / v.n;
    var Rr = (v.a * v.b / 3) / 1e4;
    var m0 = v.m0 / 1000, m1 = v.m1 / 1000, D = v.D / 100, R1 = v.R1 / 100;
    var d = D / 2 - v.x / 100;
    var C = g * Rr / (4 * PI * PI * H);
    var J0 = C * m0 * T0 * T0;
    var J0t = m0 * D * D / 8;
    var Jt = C * (m0 + 2 * m1) * T1 * T1;
    var J1 = (Jt - J0) / 2;
    var J1t = 0.5 * m1 * R1 * R1 + m1 * d * d;
    var E0 = Math.abs(J0 - J0t) / J0t * 100, E1 = Math.abs(J1 - J1t) / J1t * 100;
    var uH = comb(uA(Hs), uB(v.dTape)) / 100;
    var uT0 = comb(uA(t0), uB(v.dt)) / v.n, uT1 = comb(uA(t1), uB(v.dt)) / v.n;
    var rel0 = Math.sqrt(Math.pow(uB(v.dm)/v.m0,2) + Math.pow(uB(v.dCal)/v.a,2) + Math.pow(uB(v.dCal)/v.b,2) + Math.pow(uH/H,2) + Math.pow(2*uT0/T0,2));
    var uJ0 = J0 * rel0, UJ0 = settings.k * uJ0;
    var relt = Math.sqrt(Math.pow(uB(v.dm)/(v.m0+2*v.m1),2) + Math.pow(uB(v.dCal)/v.a,2) + Math.pow(uB(v.dCal)/v.b,2) + Math.pow(uH/H,2) + Math.pow(2*uT1/T1,2));
    var uJt = Jt * relt, uJ1 = comb(uJt, uJ0) / 2, UJ1 = settings.k * uJ1;
    var f0 = outlierFlags(t0), f1 = outlierFlags(t1);
    var kgm2 = '\\mathrm{kg\\cdot m^2}';
    return {
      title: '三线摆法测转动惯量 数据处理报告',
      summary: 'J₀=' + sci(J0,3) + '；J₁=' + sci(J1,3) + ' kg·m²',
      sections: [
        {type:'text', mixed:true, title:'实验原理', paras:[
          '三线摆由上下两个圆盘和三根等长悬线组成。下圆盘绕中心轴扭转时，在悬线恢复力矩作用下作简谐振动，周期 $T=2\\pi\\sqrt{\\frac{J}{m g R r/H}}$，故 $J_0=\\frac{m_0 g R r T_0^2}{4\\pi^2 H}$。',
          '悬孔圆半径 $R=\\frac{\\sqrt3}{3}a$、$r=\\frac{\\sqrt3}{3}b$，故 $Rr=\\frac{ab}{3}$。下圆盘理论值 $J_0\'=\\frac{1}{8}m_0D^2$。',
          '在下圆盘上对称放两个相同圆柱，测总周期 $T_1$，得总转动惯量 $J_{\\mathrm{tot}}$，单个圆柱 $J_1=\\frac{J_{\\mathrm{tot}}-J_0}{2}$；理论值 $J_1\'=\\frac{1}{2}m_1R_1^2+m_1d^2$，$d=\\frac{D}{2}-x$，用以验证平行轴定理。'
          ,'公式适用条件是悬线质量忽略、下盘水平、扭转角很小；圆柱应对称放置，中心到盘心距离相等。下圆盘质量、直径和悬孔间距用天平和游标卡尺测量。平行轴定理用两个相同圆柱验证，d=D/2−x。'
          ,'三线摆悬线长度应远大于下盘半径，摆角小于 5°，否则周期公式近似不成立。圆柱对称放置可保持下盘平衡，避免摆动方向改变；下盘应无初始晃动。'
          ,'下盘质量用电子天平测量，悬孔间距用游标卡尺测量，圆柱质量也称量。'
        ]},
        {type:'text', title:'实验内容（简要介绍实验内容和步骤）', paras:[
          '调节三线摆底座水平，使三根悬线等长、下圆盘水平；用天平测下圆盘质量 $m_0$、圆柱质量 $m_1$，用游标卡尺测 $D$、$a$、$b$、$R_1$、$x$，用钢卷尺测上下盘间距 $H$（5 次）。',
          '使下圆盘绕中心轴扭转一个小角度后释放，用秒表/毫秒仪测 30 次全振动时间 $t_0$，重复 5 次，记入实表 3.1。',
          '将两个相同圆柱对称放在下圆盘上，重复测 30 次全振动时间 $t_1$，重复 5 次。',
          '由 $T_0=\\bar t_0/n$、$T_1=\\bar t_1/n$ 求周期，按公式计算 $J_0$、$J_1$，并与理论值比较、计算相对误差。'
          ,'计时从平衡位置开始，数满 30 个周期；两次计时偏差大时重测，实验前检查悬线等长、下盘水平。用毫秒仪计时，重复 5 次取平均；质量用天平测，长度用钢卷尺和游标卡尺测。'
          ,'每次计时前让摆静止，释放时不给侧向力；30 个周期结束立即停止计时。'
          ,'周期取平均后再代入公式。'
        ]},
        {type:'tables', title:'实验数据', items:[
          {caption:'实表 3.1 累积放大法测量扭转周期实验数据记录表（每次 ' + v.n + ' 次全振动）',
            head:['次数','下圆盘 t₀ / s','下圆盘+圆柱体 t₁ / s'],
            rows: t0.map(function(x,i){ return [String(i+1), num(x,5), num(t1[i],5)]; })
              .concat([['平均值', num(mean(t0),5), num(mean(t1),5)], ['周期 T / s', num(T0,5), num(T1,5)]])},
          {caption:'实表 3.2 相关参数的测量实验数据记录表',
            head:['量','数值','量','数值'],
            rows: [['m₀ / g', num(v.m0,5), 'm₁ / g', num(v.m1,5)],
                   ['D / cm', num(v.D,5), 'R₁ / cm', num(v.R1,5)],
                   ['a / cm', num(v.a,5), 'x / cm', num(v.x,5)],
                   ['b / cm', num(v.b,5), 'H̄ / cm', num(mean(Hs),5)]]}
        ]},
        {type:'steps', title:'数据处理及实验结果', items:[
          {title:'(1) 周期与几何量', lines:[
            {k:'formula', t:String.raw`T_0 = \frac{\bar{t}_0}{n},\qquad T_1 = \frac{\bar{t}_1}{n},\qquad R\,r = \frac{ab}{3}`},
            {k:'sub', t:'T_0 = \\frac{' + tn(mean(t0)) + '}{' + v.n + '} = ' + tn(T0) + '\\ \\mathrm{s},\\quad T_1 = \\frac{' + tn(mean(t1)) + '}{' + v.n + '} = ' + tn(T1) + '\\ \\mathrm{s}'},
            {k:'res', t:'R\\,r = \\frac{' + tn(v.a) + '\\times ' + tn(v.b) + '}{3} = ' + tn(v.a*v.b/3) + '\\ \\mathrm{cm^2}'}]},
          {title:'(2) 下圆盘转动惯量 J₀', lines:[
            {k:'formula', t:String.raw`J_0 = \frac{m_0 g (ab/3) T_0^2}{4\pi^2 H}`},
            {k:'sub', t:'J_0 = \\frac{' + tn(m0) + '\\times ' + tn(g) + '\\times ' + tn(Rr) + '\\times ' + tn(T0*T0) + '}{4\\times ' + tn(PI*PI) + '\\times ' + tn(H) + '}'},
            {k:'res', t:'J_0 = ' + tn(J0,4) + '\\ ' + kgm2},
            {k:'formula', t:String.raw`J_0' = \frac{m_0 D^2}{8},\qquad E_0 = \frac{\left|J_0 - J_0'\right|}{J_0'}\times 100\%`},
            {k:'res', t:'J_0\' = ' + tn(J0t,4) + '\\ ' + kgm2 + ',\\quad E_0 = ' + tn(E0,3) + '\\%'}]},
          {title:'(3) 验证平行轴定理', lines:[
            {k:'formula', t:String.raw`d = \frac{D}{2} - x,\qquad J_1 = \frac{1}{2}\left[\frac{(m_0+2m_1)g(ab/3)T_1^2}{4\pi^2H} - J_0\right]`},
            {k:'res', t:'d = ' + tn(d) + '\\ \\mathrm{m},\\quad J_1 = ' + tn(J1,4) + '\\ ' + kgm2},
            {k:'formula', t:String.raw`J_1' = \frac{1}{2}m_1R_1^2 + m_1d^2,\qquad E_1 = \frac{\left|J_1 - J_1'\right|}{J_1'}\times 100\%`},
            {k:'res', t:'J_1\' = ' + tn(J1t,4) + '\\ ' + kgm2 + ',\\quad E_1 = ' + tn(E1,3) + '\\%'}]},
          {title:'(4) 不确定度', lines:[
            {k:'formula', t:String.raw`\frac{u(J_0)}{J_0} = \sqrt{\left(\frac{u_m}{m_0}\right)^2 + \left(\frac{u_a}{a}\right)^2 + \left(\frac{u_b}{b}\right)^2 + \left(\frac{u_H}{H}\right)^2 + \left(\frac{2u_{T_0}}{T_0}\right)^2}`},
            {k:'res', t:'U(J_0) = ' + tn(UJ0) + '\\ ' + kgm2 + ',\\quad U(J_1) = ' + tn(UJ1) + '\\ ' + kgm2 + '\\ (k=' + settings.k + ')'}]}
        ]},
        {type:'result', title:'实验结果汇总', lines:[
          {t:'$J_0 = ' + texExpr(J0, UJ0, kgm2) + '$，理论值 $' + tn(J0t,4) + '\\ ' + kgm2 + '$，$E_0 = ' + tn(E0,3) + '\\%$'},
          {t:'$J_1 = ' + texExpr(J1, UJ1, kgm2) + '$，理论值 $' + tn(J1t,4) + '\\ ' + kgm2 + '$，$E_1 = ' + tn(E1,3) + '\\%$'}
        ]},
        {type:'charts', title:'数据图表', items:[
          {caption:'图1 转动惯量实验值与理论值对比（×10⁻³ kg·m²）', exportName:'三线摆-转动惯量对比',
            option: barChartOpt('转动惯量：实验值与理论值', '单位：×10⁻³ kg·m²', ['下圆盘 J₀', '单圆柱 J₁'],
              [{name:'实验值', data:[Number((J0*1000).toFixed(3)), Number((J1*1000).toFixed(3))], color:'#2456d6'},
               {name:'理论值', data:[Number((J0t*1000).toFixed(3)), Number((J1t*1000).toFixed(3))], color:'#d97706'}], 'J / (×10⁻³ kg·m²)', 3)}
        ]},
        {type:'qa', title:'思考与小结（参考答案）', items:[
          {q:'三线摆加上待测物体后，扭转周期是否一定会变大？为什么？',
           a:'不一定。周期 $T=2\pi\sqrt{J/(mgRr/H)}$，加上物体后总质量 $m$ 与总转动惯量 $J$ 都增大，周期由 $J/m$ 的比值决定：若 $J$ 的增加快于 $m$，周期变大；若二者按比例增加，周期基本不变；特殊情况下也可能变小。本实验对称放两个圆柱，$J$ 增加明显，通常周期变大。'},
          {q:'请说明还有什么方法可以测量小型不规则刚体的转动惯量，简单阐述其原理。',
           a:'可用扭摆法：将物体固定在已知扭转常数 $k$ 的金属丝下端，扭转后测周期 $T=2\pi\sqrt{J/k}$，得 $J=kT^2/(4\pi^2)$；也可用复摆法，测绕固定轴的摆动周期 $T=2\pi\sqrt{J/(mgd)}$，已知质量 $m$ 与质心距离 $d$ 即可求 $J$；还可与已知转动惯量的标准件比较测量。'}
        ]},
        {type:'qa', title:'讨论（参考答案）', items:[
          {q:'你在实验中遇到哪些困难？是如何克服的？',
           a:'主要困难是下圆盘不易水平、悬线不等长导致摆动不纯、扭转角过大、计时起止判断不准。解决方法是先调底座水平、检查三线等长；扭转角控制在 5° 左右；从平衡位置开始计时，数满 30 个周期；重复 5 次取平均，并检查 3s 异常值。'}
        ]}
      ]
    };
  }
};
/* SECTION: exp-shengsu */
var PS_TABLE = {5:0.0087,6:0.0093,7:0.0100,8:0.0107,9:0.0115,10:0.0123,11:0.0131,12:0.0140,13:0.0150,14:0.0160,15:0.0170,16:0.0182,17:0.0194,18:0.0206,19:0.0220,20:0.0234,21:0.0249,22:0.0264,23:0.0281,24:0.0298,25:0.0317,26:0.0336,27:0.0356,28:0.0378,29:0.0400,30:0.0424,31:0.0449,32:0.0475,33:0.0503,34:0.0532,35:0.0549};
function psLookup(t){
  if (!isFinite(t)) return null;
  if (t < 5 || t > 35) return null;
  var lo = Math.floor(t), hi = Math.ceil(t);
  var a = PS_TABLE[lo], b = PS_TABLE[hi];
  if (a == null || b == null) return null;
  var v = a + (b - a) * (t - lo);
  return Math.round(v * 1e5);
}
var EXP_SHENGSU = {
  id: 'shengsu', name: '声速的测量', room: '实验1.7', cat: '声学', icon: 'sound',
  tags: ['相位法', '驻波法', '时差法', '逐差法'],
  desc: '按新版教材实验1.7：相位法/驻波法各记 10 个位置逐差求 λ，时差法 L–t 拟合，可选测固体声速，ps 随温度自动查表。',
  principle: '声速是声波在弹性介质中的传播速度，由介质性质决定。理想气体中 $v=\\sqrt{\\gamma RT/M}$，0°C 时空气声速 331.45 m/s。计入温度与湿度修正，理论值为 $v_{\\mathrm{th}}=331.45\\sqrt{\\left(1+\\frac{t}{273.15}\\right)\\left(1+0.3192\\frac{r\\,p_s}{p}\\right)}$，式中 $t$ 为摄氏温度，$r$ 为相对湿度，$p_s$ 为该温度下饱和蒸气压（查表），$p=1.013\\times10^5\\ \\mathrm{Pa}$。波速等于波长乘频率，$v=\\lambda f$。压电换能器 $S_1$ 发射超声波、$S_2$ 接收并转回电信号，频率即信号源频率 $f$，测出波长即得声速。相位法：两路信号分别输入示波器 X、Y 通道，相位差 $\\Delta\\varphi=2\\pi x/\\lambda$，合成轨迹为李萨如图形；$S_2$ 每移动一个波长，相位差改变 $2\\pi$，图形回到正斜率直线。依次记录 10 个同相位置，逐差 $\\Delta L_i=L_{i+5}-L_i$，得 $\\bar{\\lambda}=\\overline{\\Delta L}/5$。驻波法：$S_1$ 发射的声波与 $S_2$ 端面反射的波同线反向传播，干涉形成驻波；$S_2$ 处于声压波腹时接收信号幅度最大，相邻两幅度极大值位置间距为 $\\lambda/2$。依次记录 10 个共振位置，逐差得 $\\bar{\\lambda}=2\\overline{\\Delta L}/5$。时差法：信号源以 BURST 模式发射脉冲串，示波器单次触发测出发射与接收信号的时间差 $t$，传播距离为 $L$，则 $v=L/t$；改变 $L$ 测多组，作 $L$–$t$ 图线性拟合，斜率即声速。该法亦可夹持固体棒（端面涂耦合剂）测固体声速。',
  fields: [
    {key:'f', group:'实验参数', label:'共振频率 f', unit:'kHz', def:40.00, min:1},
    {key:'temp', group:'实验参数', label:'介质温度 t', unit:'°C', def:20.0, hint:'输入温度后自动按教材表1.7.2查饱和蒸气压（5~35°C）'},
    {key:'rh', group:'实验参数', label:'相对湿度 r', unit:'%', def:50.0, min:0, max:100},
    {key:'ps', group:'实验参数', label:'饱和蒸气压 ps', unit:'Pa', def:2340, min:0, hint:'随温度自动查表1.7.2，可手动修改'},
    {key:'L', group:'(1) 相位法数据（表1.7.1）', label:'S₂ 位置 L（相位差 2nπ，依次记 10 个，可增删）', type:'table', dynamic:true, cols:[{key:'L', label:'L_i', unit:'mm'}], rows:null,
      def:[[20.00],[28.59],[37.17],[45.76],[54.34],[62.93],[71.51],[80.10],[88.68],[97.27]], min:0},
    {key:'swMode', group:'(2) 驻波法数据（选做，不填则跳过）', label:'记录方式', type:'select', options:[{v:'half', l:'连续共振位置（间距 λ/2，λ̄=2ΔL̄/5）'},{v:'full', l:'间隔一个波长的位置（间距 λ，λ̄=ΔL̄/5）'}], def:'half', hint:'新教材明确相邻幅度极大值间距为 λ/2，默认按此计算'},
    {key:'Ls', group:'(2) 驻波法数据（选做，不填则跳过）', label:'S₂ 位置 L（幅度极大处，依次记 10 个，可增删）', type:'table', dynamic:true, optional:true, cols:[{key:'L', label:'L_i', unit:'mm'}], rows:null,
      def:[[''],[''],[''],[''],[''],[''],[''],[''],[''],['']], min:0},
    {key:'tof', group:'(3) 时差法测空气声速（表格自拟）', label:'距离 L 与时间差 t（3 组，可增删）', type:'table', dynamic:true, cols:[{key:'L', label:'L', unit:'m'},{key:'t', label:'t', unit:'s'}], rows:null,
      def:[[0.0600,0.0001747],[0.0800,0.0002329],[0.1000,0.0002912]], min:0},
    {key:'solid', group:'(4) 时差法测固体声速（选做，不填则跳过）', label:'固体棒长度 L 与时间差 t（端面涂耦合剂）', type:'table', dynamic:true, optional:true, cols:[{key:'L', label:'L', unit:'m'},{key:'t', label:'t', unit:'s'}], rows:null,
      def:[['',''],['','']]}
  ],
  compute: function(v){
    var ms = '\\mathrm{m/s}';
    var p = 1.013e5, r = v.rh / 100;
    var vt = 331.45 * Math.sqrt((1 + v.temp/273.15) * (1 + 0.3192 * r * v.ps / p));
    function succ(arr){
      var ds = [];
      for (var i = 0; i + 5 < arr.length; i++) ds.push(arr[i+5] - arr[i]);
      return {ds:ds, mean:mean(ds)};
    }
    var Ls = v.L.map(function(x){ return x[0]; });
    var sp = succ(Ls);
    var lamP = sp.mean / 5;
    var vP = v.f * lamP;
    var ErP = Math.abs(vP - vt) / vt * 100;
    var fitP = linfit(Ls.map(function(_,i){ return i+1; }), Ls);
    var Lw = (v.Ls || []).map(function(x){ return x[0]; }).filter(function(x){ return isFinite(x); });
    var hasSw = Lw.length >= 6;
    var half = v.swMode !== 'full';
    var sw=null, lamW=null, vW=null, ErW=null, fitW=null;
    if (hasSw){ sw = succ(Lw); lamW = half ? 2*sw.mean/5 : sw.mean/5; vW = v.f*lamW; ErW = Math.abs(vW-vt)/vt*100; fitW = linfit(Lw.map(function(_,i){return i+1;}), Lw); }
    var ts = v.tof.map(function(x){ return x[1]; }), Ls2 = v.tof.map(function(x){ return x[0]; });
    var vs2 = v.tof.map(function(x){ return x[0] / x[1]; });
    var ts4 = ts.map(function(t){ return t * 1e4; });
    var fitT = linfit(ts4, Ls2);
    var vT = fitT.k * 1e4;
    var ErT = Math.abs(vT - vt) / vt * 100;
    var solid = (v.solid || []).filter(function(row){ return isFinite(row[0]) && isFinite(row[1]) && row[0] > 0 && row[1] > 0; });
    var vSol = solid.length ? mean(solid.map(function(row){ return row[0] / row[1]; })) : null;
    function phaseTable(arr, s, cap, lamVal, vVal, phaseMul){
      var rows = arr.map(function(x,i){
        var d = (i + 5 < arr.length) ? num(arr[i+5]-x,5) : '';
        return [String(i+1), (phaseMul*(i+1)) + 'π', num(x,5), d];
      });
      var sums;
      if (phaseMul === 1){
        sums = [['','','$\\overline{\\Delta L}$ =', num(s.mean,5)], ['','','$\\lambda/2=\\overline{\\Delta L}/5$ =', num(s.mean/5,5)], ['','','$\\bar{\\lambda}=2\\overline{\\Delta L}/5$ =', num(lamVal,5)], ['','','$\\bar{v}=\\bar{\\lambda}f$ =', num(vVal,5)]];
      } else {
        sums = [['','','$\\overline{\\Delta L}$ =', num(s.mean,5)], ['','','$\\bar{\\lambda}=\\overline{\\Delta L}/5$ =', num(lamVal,5)], ['','','$\\bar{v}=\\bar{\\lambda}f$ =', num(vVal,5)]];
      }
      return {caption:cap, head:['序号 n','相位差','S₂ 位置 L_i / mm','ΔL = L_(i+5) − L_i / mm'], rows:rows, sumRows:sums};
    }
    var capP = '表1.7.1 相位法测量声速数据记录表（f = ' + num(v.f,5) + ' kHz，t = ' + num(v.temp,4) + ' °C）';
    var capW = '驻波法测量声速数据记录表（自拟，f = ' + num(v.f,5) + ' kHz，t = ' + num(v.temp,4) + ' °C）';
    var tableItems = [ phaseTable(Ls, sp, capP, lamP, vP, 2) ];
    if (hasSw) tableItems.push(phaseTable(Lw, sw, capW, lamW, vW, 1));
    tableItems.push({caption:'时差法测量空气声速数据记录表（自拟）', head:['组次','距离 L / m','时间 t / s','v_i = L/t / (m/s)'],
        rows: v.tof.map(function(row,i){ return [String(i+1), num(row[0],5), tn(row[1],4), num(vs2[i],5)]; })});
    if (solid.length){
      tableItems.push({caption:'时差法测量固体中声速数据记录表（选做，自拟）', head:['组次','棒长 L / m','时间 t / s','v_i = L/t / (m/s)'],
        rows: solid.map(function(row,i){ return [String(i+1), num(row[0],5), tn(row[1],4), num(row[0]/row[1],5)]; })});
    }
    var procItems = [
      {title:'(1) 相位法测量声速', lines:[
        {k:'formula', t:String.raw`\Delta L_i = L_{i+5} - L_i,\qquad \bar{\lambda} = \frac{\overline{\Delta L}}{5}`},
        {k:'res', t:'\\overline{\\Delta L} = ' + tn(sp.mean) + '\\ \\mathrm{mm},\\quad \\bar{\\lambda} = ' + tn(lamP) + '\\ \\mathrm{mm}'},
        {k:'formula', t:String.raw`\bar{v} = \bar{\lambda}\, f`},
        {k:'sub', t:'\\bar{v} = ' + tn(lamP) + '\\times ' + tn(v.f)},
        {k:'res', t:'\\bar{v} = ' + tn(vP) + '\\ ' + ms},
        {k:'formula', t:String.raw`v_{\mathrm{th}} = 331.45\sqrt{\left(1+\frac{t}{273.15}\right)\left(1+0.3192\,\frac{r\,p_s}{p}\right)}`},
        {k:'sub', t:'v_{\\mathrm{th}} = 331.45\\sqrt{\\left(1+\\frac{' + tn(v.temp) + '}{273.15}\\right)\\left(1+0.3192\\times\\frac{' + tn(r) + '\\times ' + tn(v.ps) + '}{1.013\\times10^{5}}\\right)}'},
        {k:'res', t:'v_{\\mathrm{th}} = ' + tn(vt) + '\\ ' + ms},
        {k:'formula', t:String.raw`E_r = \left|\frac{\bar{v} - v_{\mathrm{th}}}{v_{\mathrm{th}}}\right|\times 100\%`},
        {k:'res', t:'E_r = ' + tn(ErP,3) + '\\%'}]},
      {title:'(2) 驻波法测量声速', lines:[
        {k:'note', t: half ? '教材明确：相邻幅度极大值位置间距为 λ/2，故 ΔL_i = L_(i+5) − L_i = 5·(λ/2)。' : '按间隔一个波长的位置记录，ΔL_i = L_(i+5) − L_i = 5λ。'},
        {k:'formula', t: half ? String.raw`\bar{\lambda} = \frac{2\,\overline{\Delta L}}{5}` : String.raw`\bar{\lambda} = \frac{\overline{\Delta L}}{5}`},
        {k:'res', t:'\\overline{\\Delta L} = ' + tn(hasSw?sw.mean:0) + '\\ \\mathrm{mm},\\quad \\bar{\\lambda} = ' + tn(lamW) + '\\ \\mathrm{mm}'},
        {k:'formula', t:String.raw`\bar{v} = \bar{\lambda}\, f`},
        {k:'res', t:'\\bar{v} = ' + tn(vW) + '\\ ' + ms + ',\\quad E_r = ' + tn(ErW,3) + '\\%'}]},
      {title:'(3) 时差法测量空气声速（L–t 拟合）', lines:[
        {k:'formula', t:String.raw`v = \frac{L}{t},\qquad L = v\,t + L_0`},
        {k:'note', t:'以 t 为横轴（单位 ×10⁻⁴ s）、L 为纵轴作图并线性拟合，斜率换算后即声速。'},
        {k:'sub', t:'k\' = ' + tn(fitT.k) + '\\ \\mathrm{m}/(10^{-4}\\mathrm{s}),\\quad r^2 = ' + tn(fitT.r2)},
        {k:'res', t:'v = k\'\\times10^{4} = ' + tn(vT) + '\\ ' + ms + ',\\quad E_r = ' + tn(ErT,3) + '\\%'}]}
    ];
    if (!hasSw) procItems.splice(1,1);
    if (solid.length){
      procItems.push({title:'(4) 时差法测量固体中声速（选做）', lines:[
        {k:'formula', t:String.raw`v_i = \frac{L_i}{t_i},\qquad \bar{v}_{\mathrm{solid}} = \frac{1}{n}\sum v_i`},
        {k:'note', t:'固体棒两端均匀涂抹耦合剂后夹于两换能器之间；L 为棒长。'},
        {k:'res', t:'\\bar{v}_{\\mathrm{solid}} = ' + tn(vSol) + '\\ ' + ms}]});
    }
    var resultLines = [
      {t:'相位法：$\\bar{v} = ' + tn(vP) + '\\ ' + ms + '$，$E_r = ' + tn(ErP,3) + '\\%$'},
      {t:'驻波法：$\\bar{v} = ' + tn(vW) + '\\ ' + ms + '$，$E_r = ' + tn(ErW,3) + '\\%$'},
      {t:'时差法（空气）：$v = ' + tn(vT) + '\\ ' + ms + '$，$E_r = ' + tn(ErT,3) + '\\%$'}
    ];
    if (!hasSw) resultLines.splice(1,1);
    if (solid.length) resultLines.push({t:'时差法（固体，选做）：$\\bar{v} = ' + tn(vSol) + '\\ ' + ms + '$'});
    resultLines.push({t:'理论值 $v_{\\mathrm{th}} = ' + tn(vt) + '\\ ' + ms + '$', secondary:true});
      var chartItems = [
      {caption:'图1 相位法：位置–序号关系（拟合斜率 = λ）', exportName:'声速-相位法拟合',
        option: fitChartOpt('相位法 L–n 关系', '斜率 = λ = ' + num(fitP.k,4) + ' mm，r² = ' + num(fitP.r2,5), Ls.map(function(_,i){ return i+1; }), Ls, fitP, '序号 n', 'L / mm', 0, 2)}
    ];
    if (hasSw) chartItems.push({caption:'图2 驻波法：位置–序号关系（拟合斜率 = λ/2）', exportName:'声速-驻波法拟合',
        option: fitChartOpt('驻波法 L–n 关系', '斜率 = ' + (half?'λ/2':'λ') + ' = ' + num(fitW.k,4) + ' mm，r² = ' + num(fitW.r2,5), Lw.map(function(_,i){ return i+1; }), Lw, fitW, '序号 n', 'L / mm', 0, 2)});
    chartItems.push({caption:(hasSw?'图3':'图2') + ' 时差法：L–t 曲线（线性拟合斜率 = 声速 v）', exportName:'声速-时差法L-t拟合',
        option: fitChartOpt('时差法 L–t 拟合', 'v = ' + num(vT,4) + ' m/s，r² = ' + num(fitT.r2,5), ts4, Ls2, fitT, 't / (×10⁻⁴ s)', 'L / m', 3, 4)});
    return {
      title: '实验1.7 声速测量 数据处理报告',
      summary: '相位法 v=' + num(vP,5) + (hasSw?'；驻波法 v=' + num(vW,5):'') + '；时差法 v=' + num(vT,5) + ' m/s',
      sections: [
        {type:'text', mixed:true, title:'实验原理', paras: EXP_SHENGSU.principle.split('。').filter(function(x){return x.trim();}).map(function(x){return x+'。';})},
        {type:'text', title:'实验内容（简要介绍实验内容和步骤）', paras:[
          '按图连线，示波器分别显示 CH1、CH2 正弦信号。调整共振频率：S₁、S₂ 相距约 2 cm，信号源频率调至 40 kHz 附近，细调频率使 S₂ 接收波形振幅最大，此时频率即共振频率 f。仪器：DS1052E 数字示波器、EE1410 合成函数信号发生器、SV7 测试仪。',
          '相位法：两通道信号幅度调至相当，示波器置正交（X-Y）挡观察李萨如图形；缓慢单向转动鼓轮移动 S₂，每当图形出现正斜率斜线时记录 S₂ 位置于表1.7.1，依次记 10 个，不可回转、防止漏测，读数需估读。',
          '选做·驻波法：观察接收波形幅度，每当幅度达到极大（共振）时记录 S₂ 位置，相邻极大间距 λ/2，依次记 10 个（表格自拟，不填则跳过）。',
          '时差法（空气）：S₁、S₂ 间距≥50 mm，信号源置 BURST 模式（内触发手动、5~10 个脉冲、频率 f），示波器设单次触发；按 Trig 键后用手动光标测两信号起始点时间差 Δt 即传播时间 t；改变距离 L 测多组（表格自拟）。',
          '选做：时差法测固体声速——固体棒两端均匀涂耦合剂后夹于两换能器之间，测棒长 L 与时间差 t；实验完毕清理耦合剂。',
          '记录室温 t 与相对湿度 r，饱和蒸气压 ps 按教材表1.7.2 查取（本工具随温度自动查表），计算理论值并比较相对误差。'
        ]},
        {type:'tables', title:'实验数据', items:tableItems},
        {type:'steps', title:'数据处理及实验结果', items:procItems},
        {type:'result', title:'实验结果汇总', lines:resultLines},
        {type:'charts', title:'数据图表', items:chartItems},
        {type:'qa', title:'思考与小结（参考答案）', items:[
          {q:'利用示波器，还有什么其他方法可以测量波长？',
           a:'除相位法（李萨如图形）和驻波法（共振干涉）外，还可以：① 双踪波形比较法——示波器双踪同时显示发射与接收波形，移动 S₂ 使接收波形相对发射波形恰好平移一个完整周期（两波形再次对齐），S₂ 的位移即一个波长 λ；② 时差法——用 BURST 脉冲测出声波传播时间 t 与距离 L，得 v = L/t，再由 λ = v/f 求波长。'},
          {q:'如何测量水中的声速？',
           a:'将发射、接收压电换能器做绝缘封装（或用专用水声换能器）后浸入水中，保持两端面相对、同轴。仍可用相位法或驻波法测水中波长：调节信号源频率至水中系统的共振频率，记录同相位置或共振位置，逐差法求 λ水，则 v水 = λ水·f；也可用时差法直接测脉冲在水中的传播时间。室温下纯水中声速约 1478 m/s，远大于空气中声速，波长相应变长，应适当增大测量间距；水中混入 NaCl 可模拟不同浓度海水。实验后及时清洁换能器防止锈蚀。'}
        ]},
        {type:'qa', title:'讨论（参考答案）', items:[
          {q:'请举一个声速测量在实际工程技术中的应用实例。',
           a:'超声测距（如汽车倒车雷达）：超声波传感器发射脉冲并接收障碍物反射回波，测出发射到接收的时间差 t，已知空气中声速 v，则障碍物距离 d = v·t/2。类似应用还有声呐探测（测海深、鱼群）、超声波液位计、医学 B 超成像、超声无损探伤等，都是利用声速与传播时间来反演距离或内部结构。'}
        ]}
      ]
    };
  }
};/* SECTION: fh-helpers */
function fhPeaks(rows, minGap){
  var ys=rows.map(function(r){return r[1];});
  var ymax=Math.max.apply(null,ys), ymin=Math.min.apply(null,ys), thr=(ymax-ymin)*0.12, out=[];
  for(var i=1;i<rows.length-1;i++){
    if(ys[i]>ys[i-1] && ys[i]>=ys[i+1]){
      var lo=Math.min(ys[Math.max(0,i-2)], ys[Math.min(ys.length-1,i+2)]);
      if(ys[i]-lo>thr && (!out.length || rows[i][0]-out[out.length-1]>=(minGap||1.0))) out.push(rows[i][0]);
    }
  }
  return out;
}
function fhCurveOpt(title, sub, rows, xmax, unit, marks){
  var mob=window.innerWidth<=768;
  return {
    backgroundColor:'#ffffff',
    title:{text:title, subtext:sub||'', left:'center', top:mob?4:8, textStyle:{fontSize:mob?13:15,color:'#1c2b3a'}, subtextStyle:{fontSize:11,color:'#5b6774'}},
    tooltip:{trigger:'axis', formatter:function(ps){ if(!Array.isArray(ps))ps=[ps]; var p=ps[0]; if(!Array.isArray(p.value))return ''; return 'U = '+Number(p.value[0]).toFixed(1)+' V<br/>I_A = '+Number(p.value[1]).toFixed(1)+' '+unit; }},
    legend:{show:false},
    grid:{top:mob?'18%':'16%', bottom:'14%', left:'10%', right:'6%', containLabel:true},
    xAxis:{type:'value', name:'U_G2K / V', nameLocation:'middle', nameGap:30, min:0, max:xmax, nameTextStyle:{color:'#1c2b3a'}, axisLabel:{color:'#5b6774'}, splitLine:{lineStyle:{color:'#ece4d2'}}},
    yAxis:{type:'value', name:'I_A / '+unit, nameLocation:'middle', nameGap:48, nameTextStyle:{color:'#1c2b3a'}, axisLabel:{color:'#5b6774'}, splitLine:{lineStyle:{color:'#ece4d2'}}},
    series:[{name:'I_A', type:'line', symbol:'circle', symbolSize:3, showSymbol:true, itemStyle:{color:'#2456d6'}, lineStyle:{width:1.5,color:'#2456d6'},
      data:rows.map(function(r){return [r[0],r[1]];}),
      markLine:(marks&&marks.length)?{silent:true, symbol:'none', lineStyle:{color:'#d97706', type:'dashed', width:1.2},
        label:{color:'#b45309', fontSize:11, position:'insideEndTop'}, data:marks}:undefined}]
  };
}
function fhCmpOpt(title, sub, rowsA, rowsB, nameA, nameB, unit){
  var mob=window.innerWidth<=768;
  return {
    backgroundColor:'#ffffff',
    title:{text:title, subtext:sub||'', left:'center', top:mob?4:8, textStyle:{fontSize:mob?13:15,color:'#1c2b3a'}, subtextStyle:{fontSize:11,color:'#5b6774'}},
    tooltip:{trigger:'axis', formatter:function(ps){ if(!Array.isArray(ps))ps=[ps]; var o=''; ps.forEach(function(p){ if(Array.isArray(p.value)) o+=p.marker+p.seriesName+': '+Number(p.value[1]).toFixed(1)+' '+unit+'<br/>'; }); return (ps[0]&&ps[0].name?('U = '+ps[0].name+' V<br/>'):'')+o; }},
    legend:{bottom:0, left:'center', data:[nameA,nameB], textStyle:{color:'#5b6774',fontSize:12}},
    grid:{top:mob?'18%':'16%', bottom:'20%', left:'10%', right:'6%', containLabel:true},
    xAxis:{type:'value', name:'U_G2K / V', nameLocation:'middle', nameGap:30, min:0, max:60, nameTextStyle:{color:'#1c2b3a'}, axisLabel:{color:'#5b6774'}, splitLine:{lineStyle:{color:'#ece4d2'}}},
    yAxis:{type:'value', name:'I_A / '+unit, nameLocation:'middle', nameGap:48, nameTextStyle:{color:'#1c2b3a'}, axisLabel:{color:'#5b6774'}, splitLine:{lineStyle:{color:'#ece4d2'}}},
    series:[
      {name:nameA, type:'line', symbol:'none', itemStyle:{color:'#2456d6'}, lineStyle:{width:1.6,color:'#2456d6'}, data:rowsA.map(function(r){return [r[0],r[1]];})},
      {name:nameB, type:'line', symbol:'none', itemStyle:{color:'#d64545'}, lineStyle:{width:1.6,color:'#d64545',type:'dashed'}, data:rowsB.map(function(r){return [r[0],r[1]];})}
    ]
  };
}
/* SECTION: exp-franck */

var EXP_FRANCK = {
  id: 'franck', name: '弗兰克-赫兹实验（汞管）', room: '实验4.7', cat: '近代物理', icon: 'atom',
  tags: ['I–U 曲线', '逐差法', '第一激发电位', 'FH-Hg-6'],
  desc: '按 FH-Hg-6 面板参数与实验纪要：0~60V 手动记录（示例 60 组、峰位补点），逐差+拟合求汞第一激发电位，含高激发电位选做。',
  principle: '玻尔原子理论指出原子只能处于一系列分立的定态，能级不连续；原子从高能级 $E_m$ 跃迁到低能级 $E_n$ 时辐射光子，满足 $h\nu=E_m-E_n$。使原子从基态 $E_1$ 跃迁到第一激发态 $E_2$ 所需能量 $\Delta E=E_2-E_1$ 称为临界能量，既可通过吸收光子实现，也可通过电子非弹性碰撞传能实现，本实验采用后者。初速为 0 的电子经电势差 U 加速获得能量 eU；当 $eU<E_2-E_1$ 时与汞原子只发生弹性碰撞，几乎不传递能量；当 $eU\ge E_2-E_1$ 时发生非弹性碰撞，原子吸收 $\Delta E$ 跃迁到第一激发态。定义第一激发电位 $U_0$ 满足 $eU_0=E_2-E_1$。F-H 管内充稀薄汞蒸气，阴极 K 发射热电子，经控制栅 $G_1$（电压 $U_{G1K}$ 控制电子流、消除空间电荷影响）进入 $G_1G_2$ 碰撞区，被加速电压 $U_{G2K}$ 加速；板极 A 与 $G_2$ 间加反向拒斥电压 $U_{G2P}$ 筛去低能电子。$U_{G2K}$ 较小时电子弹性碰撞、能克服拒斥电压到达板极，$I_A$ 随电压增大；当 $U_{G2K}=nU_0$（n=1,2,…）时电子发生非弹性碰撞损失能量、不能到达板极，$I_A$ 下降，形成规则起伏的 $I_A$–$U_{G2K}$ 曲线，相邻峰间距即 $U_0$（汞约 4.9 V）。激发态原子退激辐射光子，波长 $\lambda=hc/(eU_0)\approx254$ nm。',
  fields: [
    {key:'UF', group:'工作参数（按 FH-Hg-6 面板/铭牌·第一激发电位条件）', label:'灯丝电压 U_F', unit:'V', def:1.8, min:0, hint:'面板显示 1.8V；铭牌第一激发条件标 0.9V，以你仪器实际为准'},
    {key:'UG1K', group:'工作参数（按 FH-Hg-6 面板/铭牌·第一激发电位条件）', label:'控制栅压 U_G1K', unit:'V', def:1.4, min:0},
    {key:'UG2A', group:'工作参数（按 FH-Hg-6 面板/铭牌·第一激发电位条件）', label:'拒斥电压 U_G2P', unit:'V', def:1.6, min:0},
    {key:'furnace', group:'工作参数（按 FH-Hg-6 面板/铭牌·第一激发电位条件）', label:'加热炉温度（低激发约 200~210℃）', unit:'℃', def:210, min:0, hint:'高激发电位实验需降温至 100~135℃，U_F=1.4V、U_G2P=1.3V'},
    {key:'Iunit', group:'工作参数（按 FH-Hg-6 面板/铭牌·第一激发电位条件）', label:'板极电流单位', type:'select', options:[{v:'nA',l:'nA'},{v:'μA',l:'μA'},{v:'mA',l:'mA'}], def:'nA', hint:'仪器屏幕显示 nA'},
    {key:'curve', group:'(1) 低激发曲线数据（实表30.1，0~60V，峰值附近减小步长）', label:'U_G2K 与 I_A（示例 60 组，可增删）', type:'table', dynamic:true, cols:[{key:'U', label:'U_G2K', unit:'V'},{key:'I', label:'I_A', unit:''}], rows:null,
      def:[[0,1],[1,2.6],[2,3.8],[3,3.7],[4,24],[4.9,27.2],[5,29.6],[6,18.5],[7,12.6],[8,12.4],[9,24.6],[9.8,38.3],[10,33.2],[11,23.4],[12,19.4],[13,19.2],[14,38],[14.7,42.6],[15,43.3],[16,28.3],[17,21.4],[18,26.2],[19,46.9],[19.7,54.7],[20,52.7],[21,37.6],[22,33.4],[23,40.8],[24,56.6],[24.5,59.4],[25,62.5],[26,46.3],[27,37.3],[28,55.6],[29,71.4],[29.4,73.6],[30,69.4],[31,53.4],[32,51.2],[33,65.7],[34,86],[34.4,91.2],[35,83.3],[36,63.6],[37,65.5],[38,78.3],[39,99.8],[40,91.6],[41,97.6],[42,99.8],[43,109.2],[44,121.3],[45,119.4],[46,112.7],[47,118.7],[48,127.8],[49,137.6],[50,137.6],[51,139.5],[52,138.7]], min:0},
    {key:'peaks', group:'(1) 峰值电压（从曲线读取，可点"自动找峰"）', label:'各峰对应的 U_G2K', type:'table', dynamic:true, cols:[{key:'U', label:'峰电压', unit:'V'}], rows:null, def:[[4.9],[9.9],[14.6],[19.8],[24.6],[29.5],[34.3]], min:0},
    {key:'Uref', group:'(1) 参数与误差限', label:'汞第一激发电位公认值', unit:'V', def:4.9, min:0.1},
    {key:'dU', group:'(1) 参数与误差限', label:'电压读数 ΔU', unit:'V', def:0.1, min:0},
    {key:'studyParam', group:'(2) 参量影响研究（选做，不填曲线则跳过）', label:'研究的参量', type:'select', options:[{v:'UF',l:'灯丝电压'},{v:'UG1K',l:'控制栅压（第一栅）'},{v:'UG2A',l:'拒斥电压'}], def:'UF'},
    {key:'studyDir', group:'(2) 参量影响研究（选做，不填曲线则跳过）', label:'改变方向', type:'select', options:[{v:'up',l:'增大'},{v:'down',l:'减小'}], def:'up'},
    {key:'studyDelta', group:'(2) 参量影响研究（选做，不填曲线则跳过）', label:'改变量', unit:'V', def:0.3, min:0, hint:'纪要要求 ±0.3V，其余参量保持不变'},
    {key:'studyCurve', group:'(2) 参量影响研究（选做，不填曲线则跳过）', label:'改变参量后的 U_G2K 与 I_A（0~60V）', type:'table', dynamic:true, optional:true, cols:[{key:'U', label:'U_G2K', unit:'V'},{key:'I', label:'I_A', unit:''}], rows:null, def:[[0,1.3],[1,3],[2,4.5],[3,5.9],[4,29.3],[4.9,31],[5,33.2],[6,19],[7,13.7],[8,15.9],[9,30.9],[9.8,43.6],[10,37.4],[11,24.5],[12,21.6],[13,24.5],[14,45.8],[14.7,48.7],[15,48],[16,30.2],[17,24.4],[18,32.6],[19,56.2],[19.7,62.5],[20,58.9],[21,40.7],[22,38.1],[23,49.7],[24,67.3],[24.5,68.4],[25,69.4],[26,50.7],[27,43.9],[28,67],[29,83.5],[29.4,84.1],[30,77],[31,58.9],[32,59.7],[33,79],[34,100.2],[34.4,103.8],[35,92.8],[36,70.9],[37,76.5],[38,93.9],[39,115.3],[40,102.2],[41,111.2],[42,115.5],[43,126.9],[44,139.2],[45,135.9],[46,129],[47,137.1],[48,148.3],[49,158.5],[50,157.8],[51,159.9],[52,160.5]], min:0},
    {key:'hiCurve', group:'(3) 高激发电位（选做，0~30V，不填则跳过）', label:'U_G2K 与 I_A（须调出第3、第5峰）', type:'table', dynamic:true, optional:true, cols:[{key:'U', label:'U_G2K', unit:'V'},{key:'I', label:'I_A', unit:''}], rows:null, def:[[0,4],[1,3],[2,3.2],[3,3.8],[4,10.1],[5,17.8],[5.5,23.4],[6,19.8],[7,10.3],[8,7],[9,7.2],[10,19],[11,27.3],[12,18.9],[13,12.8],[14,12.5],[15,19.1],[16,32.4],[16.3,33.9],[17,29.4],[18,18.4],[19,13],[20,15.9],[21,29.6],[21.9,38.3],[22,37.3],[23,28.8],[24,18],[25,18.7],[26,27.6],[27,42.3],[27.3,41.7],[28,39.4],[29,26.7],[30,17.7]], min:0, hint:'先降温至 100~135℃、G₁G₂ 短接、点绿色三角切蓝色模式，否则电压不会限制在 0~30V'}
  ],
  compute: function(v){
    var V='\\mathrm{V}', IU=v.Iunit;
    var cu=(v.curve||[]).filter(function(r){ return isFinite(r[0])&&isFinite(r[1]); });
    var Us=v.peaks.map(function(r){return r[0];}).filter(isFinite).slice().sort(function(a,b){return a-b;});
    var m=Us.length, kk=Math.floor(m/2), ds=[], u0s=[];
    for(var i=0;i<m-kk;i++){ var d=Us[i+kk]-Us[i]; ds.push(d); u0s.push(d/kk); }
    var U0=mean(u0s), sU=sdev(u0s);
    var uAu=uA(u0s), uBu=Math.sqrt(2)*uB(v.dU)/kk, uu=comb(uAu,uBu), U=settings.k*uu;
    var idx=Us.map(function(_,i){return i+1;}), fit=linfit(idx,Us);
    var Er=Math.abs(U0-v.Uref)/v.Uref*100;
    var lam=6.626e-34*3.0e8/(1.602e-19*U0)*1e9;
    var PN={UF:'U_F', UG1K:'U_{G1K}', UG2A:'U_{G2P}'};
    var pName=v.studyParam==='UF'?'灯丝电压 U_F':(v.studyParam==='UG1K'?'控制栅压 U_G1K':'拒斥电压 U_G2P');
    var dirTxt=v.studyDir==='down'?'减小':'增大';
    var st=(v.studyCurve||[]).filter(function(r){ return isFinite(r[0])&&isFinite(r[1]); });
    var hasStudy=st.length>=3;
    var baseMean=mean(cu.map(function(r){return r[1];}));
    var stMean=hasStudy?mean(st.map(function(r){return r[1];})):null;
    var stPct=hasStudy?(stMean-baseMean)/baseMean*100:null;
    var stPk=hasStudy?fhPeaks(st,1.0):[], basePk=fhPeaks(cu,1.0);
    var shift=(stPk.length&&basePk.length)?(stPk[0]-basePk[0]):null;
    function studyNote(){
      if(!hasStudy) return '';
      var up=v.studyDir!=='down';
      if(v.studyParam==='UF') return up
        ? 'U_F 增大：灯丝温度升高、热电子发射增多，板极电流整体增大、曲线上移；热电子平均初动能增大使第一峰略向低电压移动。峰间距基本不变，故对 U₀ 的测量影响很小。但 U_F 过大易使电流超量程并加速管子衰老。'
        : 'U_F 减小：热电子发射减少，板极电流整体减小、曲线下移，峰谷分辨变差；第一峰略向高电压移动。峰间距基本不变，对 U₀ 测量影响小，但过小会导致曲线分辨率下降、误差增大。';
      if(v.studyParam==='UG1K') return up
        ? 'U_G1K 增大：更有效地驱散阴极附近的空间电荷，进入 G₁G₂ 碰撞区的电子流增多，电流增大、峰谷差更明显；但继续增大反而使峰谷差减小、曲线变平。'
        : 'U_G1K 减小：空间电荷效应增强，进入碰撞区的电子流减少，电流减小、峰谷差变小，曲线分辨能力下降。';
      return up
        ? 'U_G2P（拒斥电压）增大：只有动能更大的电子才能克服拒斥场到达板极，曲线整体下移、电流减小，低能电子被筛除得更彻底，峰谷对比更清晰；峰间距不变，U₀ 不受影响。'
        : 'U_G2P 减小：更多低能电子可到达板极，曲线整体上移、电流增大，但峰谷对比变差，本底电流升高。';
    }
    var hi=(v.hiCurve||[]).filter(function(r){ return isFinite(r[0])&&isFinite(r[1]); });
    var hasHi=hi.length>=5;
    var hiPk=hasHi?fhPeaks(hi,1.0):[];
    var U3=null,U5=null,hiDiff=null,hiU0=null,hiHow='';
    if(hasHi && hiPk.length>=5){ U3=hiPk[2]; U5=hiPk[4]; hiDiff=U5-U3; hiU0=hiDiff/2; hiHow='取第 3、第 5 峰（相隔 2 个峰间距）'; }
    else if(hasHi && hiPk.length>=2){ U3=hiPk[0]; U5=hiPk[hiPk.length-1]; hiDiff=U5-U3; hiU0=hiDiff/(hiPk.length-1); hiHow='仅识别到 '+hiPk.length+' 个峰，取首末峰（相隔 '+(hiPk.length-1)+' 个间距）'; }
    var N=cu.length, per=Math.ceil(N/4), pairs=[];
    for(var r0=0;r0<per;r0++){
      var row=[];
      for(var c0=0;c0<4;c0++){ var ii=c0*per+r0; if(ii<N){ row.push(num(cu[ii][0],4), num(cu[ii][1],4)); } else { row.push('',''); } }
      pairs.push(row);
    }
    var tableItems=[
      {caption:'实表30.1 测量 I_A–U_G2K 数据记录表（U_F = '+num(v.UF,3)+' V，U_G1K = '+num(v.UG1K,3)+' V，U_G2P = '+num(v.UG2A,3)+' V，炉温 '+num(v.furnace,4)+' ℃，I_A 单位 '+IU+'，共 '+N+' 组）',
        head:['U_G2K/V','I_A/'+IU,'U_G2K/V','I_A/'+IU,'U_G2K/V','I_A/'+IU,'U_G2K/V','I_A/'+IU], rows:pairs},
      {caption:'峰值电压读取表', head:['峰序号','U / V'], rows:Us.map(function(x,i){ return [String(i+1), num(x,4)]; })}
    ];
    if(hasStudy){
      tableItems.push({caption:'(2) '+pName+dirTxt+' '+num(v.studyDelta,3)+' V 后的 I_A–U_G2K 数据（自拟）', head:['U_G2K/V','I_A/'+IU,'U_G2K/V','I_A/'+IU],
        rows:(function(){ var n2=Math.ceil(st.length/2), out=[]; for(var i2=0;i2<n2;i2++){ var rw=[]; [i2, i2+n2].forEach(function(k2){ if(k2<st.length){ rw.push(num(st[k2][0],4), num(st[k2][1],4)); } else { rw.push('',''); } }); out.push(rw); } return out; })()});
    }
    if(hasHi){
      tableItems.push({caption:'(3) 高激发电位 I_A–U_G2K 数据（0~30V，自拟）', head:['U_G2K/V','I_A/'+IU,'U_G2K/V','I_A/'+IU],
        rows:(function(){ var n3=Math.ceil(hi.length/2), out=[]; for(var i3=0;i3<n3;i3++){ var rw=[]; [i3, i3+n3].forEach(function(k3){ if(k3<hi.length){ rw.push(num(hi[k3][0],4), num(hi[k3][1],4)); } else { rw.push('',''); } }); out.push(rw); } return out; })()});
    }
    var procItems=[
      {title:'(1) 逐差法求第一激发电位', lines:[
        {k:'formula', t:'\\Delta U_i = U_{i+k} - U_i = k\\,U_0,\\qquad U_{0,i} = \\frac{\\Delta U_i}{k}\\quad(k='+kk+')'},
        {k:'note', t:'各峰电压（V）：'+Us.map(function(x){return num(x,4);}).join('、')},
        {k:'res', t:'U_0 = '+tn(U0)+'\\ '+V+',\\quad E_r = '+tn(Er,3)+'\\%'}]}
    ];
    if(hasStudy){
      procItems.push({title:'(2) '+pName+'对曲线的影响（'+dirTxt+' '+num(v.studyDelta,3)+' V）', lines:[
        {k:'formula', t:'\\eta = \\frac{\\bar{I}_{\\text{改}} - \\bar{I}_{\\text{原}}}{\\bar{I}_{\\text{原}}}\\times 100\\%'},
        {k:'sub', t:'\\bar{I}_{\\text{原}} = '+tn(baseMean)+'\\ '+IU+',\\quad \\bar{I}_{\\text{改}} = '+tn(stMean)+'\\ '+IU},
        {k:'res', t:'\\eta = '+tn(stPct,3)+'\\%'+(shift==null?'':'，\\quad 首峰位移 = '+tn(shift)+'\\ '+V)},
        {k:'note', t:'识别峰数：原曲线 '+basePk.length+' 个，改变后 '+stPk.length+' 个。'},
        {k:'note', t:studyNote()}]});
    }
    if(hasHi){
      procItems.push({title:'(3) 汞原子高激发电位', lines:[
        {k:'note', t:'须降温至 100~135℃、G₁G₂ 短接、切蓝色模式（电压限制 0~30V）；'+hiHow+'。'},
        {k:'formula', t:'U_{0,\\mathrm{high}} = \\frac{U_{\\text{第5峰}} - U_{\\text{第3峰}}}{2}'},
        {k:'sub', t:'U_{0,\\mathrm{high}} = \\frac{'+tn(U5)+' - '+tn(U3)+'}{2} = \\frac{'+tn(hiDiff)+'}{2}'},
        {k:'res', t:'U_{0,\\mathrm{high}} = '+tn(hiU0)+'\\ '+V+'\\ (\\approx '+tn(hiU0,3)+'\\ \\mathrm{eV})'},
        {k:'note', t:'汞 6³P₂ 能级约 5.46 eV、6¹P₁ 约 6.70 eV，可与测得值对照判断所激发的高能级。纪要表述为"第3、第5峰间电压差即为高激发电位"，两峰相隔 2 个间距，本工具按相邻峰间距计算，即差值的一半；若你讲义取差值本身，直接用 '+tn(hiDiff)+' V。'}]});
    }
    var resultLines=[
      {t:'汞第一激发电位 $U_0 = '+texExpr(U0,U,V)+'$'},
      {t:'拟合法 $U_0 = '+tn(fit.k)+'\\ '+V+'$；相对误差 $E_r = '+tn(Er,3)+'\\%$', secondary:true}
    ];
    if(hasStudy) resultLines.push({t:'(2) '+pName+dirTxt+' '+num(v.studyDelta,3)+' V：平均电流变化 $\\eta = '+tn(stPct,3)+'\\%$'+(shift==null?'':'，首峰位移 $'+tn(shift)+'\\ '+V+'$')});
    if(hasHi) resultLines.push({t:'(3) 高激发电位 $U_{0,\\mathrm{high}} = '+tn(hiU0)+'\\ '+V+'$（第5峰 '+tn(U5)+' V − 第3峰 '+tn(U3)+' V = '+tn(hiDiff)+' V）'});
    resultLines.push({t:'退激辐射波长 $\\lambda \\approx '+tn(lam,4)+'\\ \\mathrm{nm}$', secondary:true});
    var chartItems=[], cn=0;
    chartItems.push({caption:'图'+(++cn)+' (1) 低激发 I_A–U_G2K 曲线（0~60 V）', exportName:'弗兰克赫兹-低激发曲线',
      option: fhCurveOpt('低激发 I_A–U_G2K 曲线', 'U₀ = '+num(U0,4)+' V，r² = '+num(fit.r2,5), cu, 60, IU, null)});
    if(hasHi){
      var marks=[];
      if(U3!=null) marks.push({xAxis:U3, label:{formatter:'第3峰'}});
      if(U5!=null) marks.push({xAxis:U5, label:{formatter:'第5峰'}});
      chartItems.push({caption:'图'+(++cn)+' (3) 高激发 I_A–U_G2K 曲线（0~30 V，标出第3、第5峰）', exportName:'弗兰克赫兹-高激发曲线',
        option: fhCurveOpt('高激发 I_A–U_G2K 曲线', 'U₀(高) = '+num(hiU0,4)+' V（第5峰−第3峰 = '+num(hiDiff,4)+' V）', hi, 30, IU, marks)});
    }
    if(hasStudy){
      chartItems.push({caption:'图'+(++cn)+' (2) '+pName+dirTxt+' '+num(v.studyDelta,3)+' V 前后曲线对比', exportName:'弗兰克赫兹-参量影响对比',
        option: fhCmpOpt(pName+'对曲线的影响', '平均电流变化 '+num(stPct,3)+' %', cu, st, '原参数', pName+dirTxt+num(v.studyDelta,3)+'V', IU)});
    }
    return {
      title: '实验4.7 弗兰克-赫兹实验 数据处理报告',
      summary: 'U₀ = '+expr(U0,U,'V')+'（汞）'+(hasHi?'；高激发 '+num(hiU0,4)+' V':''),
      sections: [
        {type:'text', mixed:true, title:'实验原理', paras: EXP_FRANCK.principle.split('。').filter(function(x){return x.trim();}).map(function(x){return x+'。';})},
        {type:'text', title:'实验内容（简要介绍实验内容和步骤）', paras:[
          '接线（低激发）：四线独立连接——红 G2、黑 K、蓝 G1、黑 K 分别接入对应插孔，不短接。仪器贴有斜直线/故障标签的须立即更换，一人一台不得共用。',
          '设参数与自动验证：设定炉温约 200~210℃（升温约 15 min），按面板/铭牌设定 U_F、U_G1K、U_G2P；在采集箱触屏输入这三个参量，点右上角绿色"自动"生成 I_A–U_G2K 曲线，确认走势与课件示例一致且峰值明显后再手动测量（自动生成时步长可设 0.5V 提速）。',
          '手动测量（低激发，0~60V）：每 0.5V 记录一次 I_A；峰值附近减小步长（如 17V 附近改 0.1V）以保证峰形完整；在每个峰、谷处仔细调节，读准对应 U_G2K。本工作台示例为 1V 间隔 + 峰位补点共 60 组，可按需增删。',
          '曲线异常调参：自动曲线无峰或峰弱时，先适当调大 U_F 观察峰值变化；仍不理想再调 U_G1K、U_G2P，必要时调炉温。U_F 不可过大以免电流超量程；手动测量发现超量程应回调 U_F。',
          '选做·高激发电位：先把炉温降到 100~135℃，关采集电源后改接短接方式（蓝线与红线接在一起即 G₁G₂ 短接，两根黑线短接），待温度到位再开机；点屏幕上绿色三角使其变蓝（未变蓝则电压不会限制在 0~30V，曲线无效），在 0~30V 范围调出第 3 和第 5 个峰并记录。',
          '数据处理与作图：绘制 I_A–U_G2K 曲线并标出各峰坐标，用逐差法求 U₀，与汞公认值 4.9V 比较求相对误差；作图用软件或坐标纸，禁止在无坐标的空白纸上任意绘制。4:50 前完成数据检查与教师签字，5:00 结束。'
        ]},
        {type:'tables', title:'实验数据', items:tableItems},
        {type:'steps', title:'数据处理及实验结果', items:procItems},
        {type:'charts', title:'数据图表', items:chartItems},
        {type:'qa', title:'思考与小结（参考答案）', items:[
          {q:'汞原子电离能约 10 eV，为什么 U_G2K 大于此值时测得的仍是第一激发电位而不是电离能？',
           a:'因为电子在加速区中一旦能量达到第一激发能（4.9 eV）就优先与汞原子发生非弹性碰撞把能量交出，随后重新加速，很难一次性积累到 10 eV 的电离能；即电子能量被"钳制"在逐次激发、逐次损失的过程，曲线峰间距反映的是第一激发电位。只有极少量电子可能电离，不主导曲线。'},
          {q:'灯丝电压 U_F 对曲线形状和第一激发电位测量有何影响？',
           a:'U_F 增大→阴极温度升高、发射电子数增多→板极电流整体增大、曲线上移，且热电子平均初动能增大使第一峰左移；U_F 过低则电流太小、峰谷分辨差，过大易超量程并加速管子衰老。但峰间距（即 U₀）基本不变，故对 U₀ 测量影响小，主要影响曲线幅度与峰位。'},
          {q:'为什么阳极电流不是突然下降而是有一个宽度，且峰后电流不降为零？',
           a:'电子能量有分布（热发射初速分散、加速路径中碰撞位置不同），到达非弹性碰撞条件的电压有一个范围，故峰有宽度；部分电子未发生非弹性碰撞或碰撞后仍保留足够能量克服拒斥电压，故峰后电流不为零。'},
          {q:'为什么各谷点电流随 U_G2K 增加而增大？',
           a:'U_G2K 越高，电子总能量越大，即使经历非弹性碰撞损失一份能量后，剩余能量仍可能克服拒斥电压到达板极；且高能电子数目增多，故谷点电流随电压整体抬升。'}
        ]},
        {type:'qa', title:'讨论（参考示例）', items:[
          {q:'你在实验中遇到哪些困难？是如何克服的？',
           a:'（开放题，按自己实际情况写。示例）困难：自动曲线峰值不明显、手动测量时峰位读数不准。克服：先适当调大 U_F 增强峰谷对比，再微调 U_G1K、U_G2P；手动测量在峰谷附近把步长减小到 0.1V 反复细调读准 U_G2K；电流接近超量程时回调 U_F；用逐差法与拟合斜率互相印证减小读数误差。'}
        ]}
      ]
    };
  }
};

/* SECTION: exp-dici */
var EXP_DICI = {
  id: 'dici', name: '地磁场的测量（磁阻传感器法）', room: '107', cat: '电磁学', icon: 'compass',
  tags: ['传感器标定', '5 次重复', '磁倾角'],
  desc: '按报告实表 27.1–27.3：亥姆霍兹线圈标定灵敏度 k；水平分量 B∥ 与总场 B总 各重复 5 次；磁倾角 β 重复 5 次。',
  principle: "磁阻传感器在弱磁场中输出近似线性：$U_{\\mathrm{out}} = U_0 + k\\,B$。亥姆霍兹线圈通电流 $I$ 产生标准磁场 $B = \\frac{8\\mu_0 N I}{5\\sqrt{5}\\,R}$；对每个电流正、反向各测一次，取 $\\frac{U_1-U_2}{2}$ 消去地磁场与零点漂移；以 $B$ 为横坐标、$U_{\\mathrm{out}}$ 为纵坐标作直线拟合，斜率即灵敏度 $k$。水平分量 $B_{\\parallel} = \\frac{|U_1-U_2|}{2k}$；竖直面内转动传感器，最大、最小输出差给出总场 $B_{\\mathrm{tot}} = \\frac{|U_1'-U_2'|}{2k}$，磁倾角 $\\beta$ 取 5 次平均，垂直分量 $B_{\\perp} = B_{\\mathrm{tot}}\\sin\\beta$。",
  fields: [
    {key:'N', group:'亥姆霍兹线圈参数', label:'线圈匝数 N（每只）', unit:'匝', def:500, min:1},
    {key:'R', group:'亥姆霍兹线圈参数', label:'线圈半径 R', unit:'cm', def:15.00, min:1},
    {key:'cal', group:'灵敏度标定（实表 27.1，6 组）', label:'励磁电流与正反向输出电压', type:'table',
      cols:[{key:'I', label:'I', unit:'mA'},{key:'U1', label:'正向 U₁', unit:'mV'},{key:'U2', label:'反向 U₂', unit:'mV'}],
      rows:['10.00','20.00','30.00','40.00','50.00','60.00'],
      def:[[10.00,135.0,75.0],[20.00,164.9,45.1],[30.00,194.9,15.1],[40.00,224.9,-14.9],[50.00,254.9,-44.9],[60.00,284.9,-74.9]],
      hint:'正、反向输出为同一励磁电流下的读数'},
    {key:'bh', group:'水平分量 B∥（实表 27.2，5 次）', label:'水平最大/最小输出 U₁、U₂', type:'table',
      cols:[{key:'U1', label:'U₁', unit:'mV'},{key:'U2', label:'U₂', unit:'mV'}],
      rows:['第1次','第2次','第3次','第4次','第5次'],
      def:[[139.0,71.0],[139.2,70.8],[138.8,71.2],[139.1,70.9],[138.9,71.1]]},
    {key:'bt', group:'总场 B总（实表 27.2，5 次）', label:'竖直面最大/最小输出 U₁′、U₂′', type:'table',
      cols:[{key:'U1', label:'U₁′', unit:'mV'},{key:'U2', label:'U₂′', unit:'mV'}],
      rows:['第1次','第2次','第3次','第4次','第5次'],
      def:[[153.8,56.2],[153.6,56.4],[154.0,56.0],[153.7,56.3],[153.9,56.1]]},
    {key:'dip', group:'磁倾角 β（实表 27.3，5 次）', label:'磁倾角与对应总场输出', type:'table',
      cols:[{key:'b', label:'β', unit:'°'},{key:'U', label:'U总', unit:'mV'}],
      rows:['第1次','第2次','第3次','第4次','第5次'],
      def:[[45.5,153.8],[45.7,153.6],[45.6,154.0],[45.8,153.7],[45.4,153.9]]},
    {key:'dU', group:'仪器误差限（按讲义修改）', label:'电压读数 ΔU', unit:'mV', def:0.1, min:0},
    {key:'dR', group:'仪器误差限（按讲义修改）', label:'半径测量 ΔR', unit:'cm', def:0.05, min:0},
    {key:'db', group:'仪器误差限（按讲义修改）', label:'角度读数 Δβ', unit:'°', def:0.5, min:0}
  ],
  compute: function(v){
    var MU0 = 4*Math.PI*1e-7, R = v.R/100;
    var K = 8*MU0*v.N/(5*Math.sqrt(5)*R);
    var Bs = v.cal.map(function(r){ return K*r[0]/1000; });
    var Uouts = v.cal.map(function(r){ return (r[1]-r[2])/2; });
    var xs = Bs.map(function(b){ return b*1e4; });
    var fit = linfit(xs, Uouts);
    var ks = fit.k*1e4;
    var dh = v.bh.map(function(r){ return Math.abs(r[0]-r[1]); });
    var bhVals = dh.map(function(d){ return d/(2*ks); });
    var Bh = mean(bhVals);
    var dt = v.bt.map(function(r){ return Math.abs(r[0]-r[1]); });
    var btVals = dt.map(function(d){ return d/(2*ks); });
    var Bt = mean(btVals);
    var betas = v.dip.map(function(r){ return r[0]; });
    var beta = mean(betas);
    var Bp = Bt*Math.sin(beta*Math.PI/180);
    var meanDh = mean(dh), meanDt = mean(dt);
    var uBh = Bh*Math.sqrt(Math.pow(fit.sk/fit.k,2) + Math.pow(uB(v.dR)/v.R,2) + Math.pow(Math.sqrt(2)*uB(v.dU)/meanDh,2));
    var uBt = Bt*Math.sqrt(Math.pow(fit.sk/fit.k,2) + Math.pow(uB(v.dR)/v.R,2) + Math.pow(Math.sqrt(2)*uB(v.dU)/meanDt,2));
    var ubeta = comb(uA(betas), uB(v.db));
    var uBp = Bp*Math.sqrt(Math.pow(uBt/Bt,2) + Math.pow(Math.cos(beta*Math.PI/180)*ubeta*Math.PI/180/Math.sin(beta*Math.PI/180),2));
    var UBh = settings.k*uBh, UBt = settings.k*uBt, Ubeta = settings.k*ubeta, UBp = settings.k*uBp;
    var uT = '\\mu\\mathrm{T}', T = '\\mathrm{T}', deg = '^{\\circ}';

    return {
      title: '地磁场的测量 数据处理报告',
      summary: 'B∥=' + num(Bh*1e6,4) + ' μT，β=' + num(beta,4) + '°',
      sections: [
        {type:'text', mixed:true, title:'实验原理', paras:[
          '磁阻传感器在弱磁场中输出近似线性：$U_{\\mathrm{out}}=U_0+kB$。亥姆霍兹线圈通电流 $I$ 产生标准磁场 $B=\\frac{8\\mu_0NI}{5\\sqrt5R}$，其中 $N$ 为每只线圈匝数、$R$ 为半径。',
          '对每个电流正、反向各测一次，取 $\\frac{U_1-U_2}{2}$ 可消去地磁场与零点漂移；以 $B$ 为横坐标、$U_{\\mathrm{out}}$ 为纵坐标作直线拟合，斜率即灵敏度 $k$。',
          '地磁场水平分量 $B_\\parallel=\\frac{|U_1-U_2|}{2k}$；竖直面内转动传感器，最大、最小输出差给出总场 $B_{\\mathrm{tot}}$，磁倾角 $\\beta$ 取多次平均，$B_\\perp=B_{\\mathrm{tot}}\\sin\\beta$。'
          ,'传感器输出还受温度、供电电压和安装方向影响，实验前应预热并保持位置固定；亥姆霍兹线圈半径和匝数的误差会直接传递到灵敏度 k。正反向平均和 5 次重复可减小随机误差，实验前用指南针标定水平方向。'
          ,'实验采用 5 次重复测量，取平均值并计算标准偏差；线圈半径用游标卡尺测量，匝数按仪器铭牌读取。传感器与线圈同轴后用水平仪复核。'
        ]},
        {type:'text', title:'实验内容（简要介绍实验内容和步骤）', paras:[
          '按图连接亥姆霍兹线圈、磁阻传感器与毫伏表，预热后调零，并用指南针标定水平方向。',
          '线圈依次通 10、20、…、60 mA，每个电流换向前后各读一次输出电压 $U_1$、$U_2$，记入实表 27.1。',
          '传感器水平放置，缓慢转动 180°，读最大、最小输出，重复 5 次，记入实表 27.2。',
          '在竖直面内转动传感器，找最大、最小输出及对应角度 $\\beta$，重复 5 次，记入实表 27.3。',
          '记录线圈匝数、半径及仪器误差限，按公式拟合 $k$ 并计算 $B_\\parallel$、$B_{\\mathrm{tot}}$、$\\beta$、$B_\\perp$。'
          ,'每次读数前轻敲支架待示值稳定；同一电流点连续读两次，偏差过大时重测；实验结束先降电流再断电。记录时同时核对电流方向与输出电压符号。'
          ,'读数时避免人体或磁性物品靠近传感器；每次换向前后确认电流表指示归零。'
          ,'记录时保留原始读数，不随意涂改，便于复核。'
        ]},
        {type:'tables', title:'实验数据', items:[
          {caption:'实表 27.1 测量磁阻传感器的灵敏度 k', head:['组次','I / mA','B / (×10⁻⁴ T)','U₁ / mV','U₂ / mV','(U₁−U₂)/2 / mV'],
            rows: v.cal.map(function(r,i){ return [String(i+1), num(r[0],4), num(xs[i],4), num(r[1],4), num(r[2],4), num(Uouts[i],4)]; })},
          {caption:'实表 27.2 地磁场水平分量 B∥（5 次）', head:['次数','U₁ / mV','U₂ / mV','|U₁−U₂| / mV','B∥ᵢ / (×10⁻⁴ T)'],
            rows: v.bh.map(function(r,i){ return [String(i+1), num(r[0],4), num(r[1],4), num(dh[i],4), num(bhVals[i]*1e4,4)]; })
              .concat([['平均','','', num(meanDh,4), num(Bh*1e4,4)]])},
          {caption:'实表 27.2 地磁场总场 B总（5 次）', head:['次数','U₁′ / mV','U₂′ / mV','|U₁′−U₂′| / mV','B总ᵢ / (×10⁻⁴ T)'],
            rows: v.bt.map(function(r,i){ return [String(i+1), num(r[0],4), num(r[1],4), num(dt[i],4), num(btVals[i]*1e4,4)]; })
              .concat([['平均','','', num(meanDt,4), num(Bt*1e4,4)]])},
          {caption:'实表 27.3 测量地磁场的磁倾角 β（5 次）', head:['次数','β / °','U总 / mV'],
            rows: v.dip.map(function(r,i){ return [String(i+1), num(r[0],4), num(r[1],4)]; })
              .concat([['平均', num(beta,4), '']])}
        ]},
        {type:'steps', title:'数据处理及实验结果', items:[
          {title:'(1) 线圈常数与灵敏度标定', lines:[
            {k:'formula', t:String.raw`B = \frac{8\mu_0 N\, I}{5\sqrt{5}\,R}`},
            {k:'sub', t:'K = \\frac{8\\times4\\pi\\times10^{-7}\\times ' + v.N + '}{5\\sqrt{5}\\times ' + tn(R) + '} = ' + tn(K) + '\\ \\mathrm{T/A}'},
            {k:'formula', t:String.raw`U_{\mathrm{out}} = U_0 + k\,B,\qquad U_{\mathrm{out}} = \frac{U_1 - U_2}{2}`},
            {k:'sub', t:'k\' = ' + tn(fit.k) + '\\ \\mathrm{mV}/(10^{-4}\\mathrm{T}),\\ U_0 = ' + tn(fit.b) + '\\ \\mathrm{mV},\\ r^2 = ' + tn(fit.r2)},
            {k:'res', t:'k = ' + tn(ks) + '\\ \\mathrm{mV/T} = ' + tn(ks/1000) + '\\ \\mathrm{V/T}'}]},
          {title:'(2) 水平分量 B∥', lines:[
            {k:'formula', t:String.raw`B_{\parallel i} = \frac{\left|U_{1i}-U_{2i}\right|}{2k},\qquad \bar B_{\parallel} = \frac{1}{5}\sum B_{\parallel i}`},
            {k:'res', t:'\\bar B_{\\parallel} = ' + tn(Bh*1e6) + '\\ ' + uT}]},
          {title:'(3) 总场与磁倾角', lines:[
            {k:'formula', t:String.raw`B_{\mathrm{tot},i} = \frac{\left|U_{1i}'-U_{2i}'\right|}{2k},\qquad \bar B_{\mathrm{tot}} = \frac{1}{5}\sum B_{\mathrm{tot},i}`},
            {k:'formula', t:String.raw`\bar\beta = \frac{1}{5}\sum\beta_i,\qquad B_{\perp} = \bar B_{\mathrm{tot}}\sin\bar\beta`},
            {k:'res', t:'\\bar B_{\\mathrm{tot}} = ' + tn(Bt*1e6) + '\\ ' + uT + ',\\quad \\bar\\beta = ' + tn(beta) + deg + ',\\quad B_{\\perp} = ' + tn(Bp*1e6) + '\\ ' + uT}]},
          {title:'(4) 不确定度', lines:[
            {k:'formula', t:String.raw`\frac{u(B_\parallel)}{B_\parallel} = \sqrt{\left(\frac{u_k}{k}\right)^2+\left(\frac{u_R}{R}\right)^2+\left(\frac{\sqrt2\,u_U}{|\overline{U_1-U_2}|}\right)^2}`},
            {k:'res', t:'U(B_{\\parallel}) = ' + tn(UBh*1e6) + '\\ ' + uT + ',\\ U(B_{\\mathrm{tot}}) = ' + tn(UBt*1e6) + '\\ ' + uT},
            {k:'res', t:'U(\\beta) = ' + tn(Ubeta) + deg + ',\\ U(B_{\\perp}) = ' + tn(UBp*1e6) + '\\ ' + uT}]}
        ]},
        {type:'result', title:'实验结果汇总', lines:[
          {t:'$B_{\\parallel} = ' + texExpr(Bh*1e6, UBh*1e6, uT) + '$'},
          {t:'$B_{\\mathrm{tot}} = ' + texExpr(Bt*1e6, UBt*1e6, uT) + '$，$B_{\\perp} = ' + texExpr(Bp*1e6, UBp*1e6, uT) + '$'},
          {t:'磁倾角 $\\beta = ' + texExpr(beta, Ubeta, deg) + '$'}
        ]},
        {type:'charts', title:'数据图表', items:[
          {caption:'图1 传感器标定 U–B 拟合', exportName:'地磁场-传感器标定',
            option: fitChartOpt('传感器标定 U–B', 'k = ' + num(ks,4) + ' mV/T，r² = ' + num(fit.r2,5), xs, Uouts, fit, 'B / (×10⁻⁴ T)', 'U / mV', 2, 1)}
        ]},
        {type:'qa', title:'思考与小结（参考答案）', items:[
          {q:'讨论实验中几种设计方案的误差和优劣。',
           a:'本实验用磁阻传感器法：优点是灵敏度高、可直读、便于重复；误差主要来自传感器线性与零点漂移、亥姆霍兹线圈常数和半径、线圈与传感器是否共轴、地磁背景及读数。正切电流计法设备简单，但受地磁、线圈常数和偏转角读数限制，精度较低；霍尔传感器法响应快，但零点和温度漂移更明显。共同做法是正反向测量取平均、固定支架、重复测量并做不确定度评定。'}
        ]},
        {type:'qa', title:'讨论（参考答案）', items:[
          {q:'你在实验中遇到哪些困难？是如何克服的？',
           a:'主要困难是零点漂移、地磁背景叠加、线圈与传感器不易共轴、角度定位和读数不稳。解决方法是开机预热后调零；每个电流点正、反向各测一次取平均；用水平仪和固定支架保证共轴与水平；转动时单向、轻敲后读数，并重复 5 次取平均。'}
        ]}
      ]
    };
  }
};
/* SECTION: exp-oil */
var EXP_OIL = {
  id:'oil', name:'密立根油滴实验', room:'实验4.1', cat:'近代物理', icon:'drop',
  tags:['平衡法','动态法','元电荷','电荷量子化'],
  desc:'按实验二十四报告书：平衡法(实表24.1)与动态法(实表24.2)各3滴，逐滴代入求 q、n、e，再求 ē 与相对误差。',
  principle:'用喷雾器把油滴喷入两块水平平行极板之间，油滴因摩擦带电。带电油滴在极板间受重力、电场力与空气黏滞阻力作用，把对微观电荷量 $q$ 的测量转化为对宏观运动速度的测量。平衡法：调节极板电压 $U$ 使油滴静止，电场力与重力平衡 $q\\frac{U}{d}=mg$，$d$ 为板间距。油滴质量难以直接测量，把它看成密度 $\\rho$、半径 $a$ 的小球，则 $m=\\frac{4}{3}\\pi a^3\\rho$。撤去电压后油滴加速下落，很快达到收尾速度 $v_g$ 做匀速运动，由斯托克斯定律 $6\\pi a\\eta v_g=mg$，得 $a=\\sqrt{\\frac{9\\eta v_g}{2\\rho g}}$，其中 $v_g=\\frac{l}{t_g}$，$l$ 为下落距离、$t_g$ 为下落时间。因油滴半径与空气分子平均自由程可比拟，空气不能视为连续介质，黏滞系数须修正为 $\\eta\'=\\frac{\\eta}{1+\\frac{b}{pa}}$，$b$ 为修正系数、$p$ 为大气压。代入仪器常量（$\\rho=981$、$g=9.797$、$\\eta=1.83\\times10^{-5}$、$l=1.00$ mm、$b=8.22\\times10^{-3}$、$p=1.013\\times10^5$、$d=5.00$ mm）即得 $q=\\frac{5.05\\times10^{-15}}{[t(1+2.77\\times10^{-2}\\sqrt{t})]^{3/2}}\\cdot\\frac{1}{U}$。动态法：加电压使油滴匀速上升，测上升时间 $t_e$，由 $q\\frac{U}{d}=mg+6\\pi a\\eta\' v_e$ 得 $q=\\frac{5.05\\times10^{-15}}{[t_g(1+2.77\\times10^{-2}\\sqrt{t_g})]^{3/2}}\\cdot\\frac{t_g+t_e}{t_e}\\cdot\\frac{1}{U}$。取 $n=[q/e_0]$ 为最接近整数，$e=q/n$，多滴求平均即验证电荷量子化并测得元电荷。',
  fields:[
    {key:'K', group:'仪器常量（按讲义，可改）', label:'合并常量 K', unit:'C·V·s¹·⁵', def:5.05e-15, min:0, hint:'由 ρ=981、g=9.797、η=1.83e-5、l=1.00mm、d=5.00mm 合并得到'},
    {key:'c', group:'仪器常量（按讲义，可改）', label:'修正常量 c', unit:'s⁻⁰·⁵', def:2.77e-2, min:0, hint:'由 b=8.22e-3、p=1.013e5 等合并得到'},
    {key:'e0', group:'仪器常量（按讲义，可改）', label:'元电荷公认值 e₀', unit:'×10⁻¹⁹ C', def:1.602, min:0.1},
    {key:'st', group:'(1) 平衡法数据（实表24.1，3 滴）', label:'每滴：平衡电压 U₁U₂U₃ 与下落 1mm 时间 t₁t₂t₃', type:'table', dynamic:true, cols:[{key:'U1',label:'U₁',unit:'V'},{key:'U2',label:'U₂',unit:'V'},{key:'U3',label:'U₃',unit:'V'},{key:'t1',label:'t₁',unit:'s'},{key:'t2',label:'t₂',unit:'s'},{key:'t3',label:'t₃',unit:'s'}], rows:['油滴1','油滴2','油滴3'], def:[[233,234,233,14.99,15.04,14.96],[296,295,296,20.01,19.96,19.99],[219,219,221,12.04,12.02,11.95]], min:0},
    {key:'dy', group:'(2) 动态法数据（实表24.2，3 滴）', label:'每滴：外加电压 U、下落时间 tg₁tg₂tg₃、上升时间 te₁te₂te₃', type:'table', dynamic:true, cols:[{key:'U',label:'U',unit:'V'},{key:'g1',label:'tg₁',unit:'s'},{key:'g2',label:'tg₂',unit:'s'},{key:'g3',label:'tg₃',unit:'s'},{key:'e1',label:'te₁',unit:'s'},{key:'e2',label:'te₂',unit:'s'},{key:'e3',label:'te₃',unit:'s'}], rows:['油滴1','油滴2','油滴3'], def:[[200,15.06,15.06,15.02,20.91,20.86,20.84],[250,20,19.95,19.96,6.17,6.14,6.2],[180,11.99,12.04,12,33.22,33.2,33.22]], min:0}
  ],
  compute:function(v){
    var K=v.K, c=v.c, e0=v.e0*1e-19, C='\\mathrm{C}';
    function qS(t,U){ return K/Math.pow(t*(1+c*Math.sqrt(t)),1.5)/U; }
    function qD(tg,te,U){ return qS(tg,U)*(tg+te)/te; }
    var st=(v.st||[]).filter(function(r){ return r.every(isFinite); });
    var dy=(v.dy||[]).filter(function(r){ return r.every(isFinite); });
    var S=st.map(function(r){ var U=(r[0]+r[1]+r[2])/3, t=(r[3]+r[4]+r[5])/3, q=qS(t,U), n=Math.max(1,Math.round(q/e0)); return {U:U,t:t,q:q,n:n,e:q/n}; });
    var D=dy.map(function(r){ var U=r[0], tg=(r[1]+r[2]+r[3])/3, te=(r[4]+r[5]+r[6])/3, q=qD(tg,te,U), n=Math.max(1,Math.round(q/e0)); return {U:U,tg:tg,te:te,q:q,n:n,e:q/n}; });
    var all=S.map(function(x){return x.e;}).concat(D.map(function(x){return x.e;}));
    var ebar=all.length?mean(all):null;
    var Er=ebar!=null?Math.abs(ebar-e0)/e0*100:null;
    function stTable(){
      return {caption:'实表24.1 平衡法实验数据表', head:['油滴','U₁/V','U₂/V','U₃/V','平均U/V','t₁/s','t₂/s','t₃/s','平均t/s','q/C','n','e测/C'],
        rows:st.map(function(r,i){ var x=S[i]; return [String(i+1),num(r[0],4),num(r[1],4),num(r[2],4),num(x.U,4),num(r[3],4),num(r[4],4),num(r[5],4),num(x.t,4),num(x.q,4),String(x.n),num(x.e,4)]; })};
    }
    function dyTable(){
      return {caption:'实表24.2 动态法实验数据表', head:['油滴','U/V','tg₁/s','tg₂/s','tg₃/s','平均tg/s','te₁/s','te₂/s','te₃/s','平均te/s','q/C','n','e测/C'],
        rows:dy.map(function(r,i){ var x=D[i]; return [String(i+1),num(r[0],4),num(r[1],4),num(r[2],4),num(r[3],4),num(x.tg,4),num(r[4],4),num(r[5],4),num(r[6],4),num(x.te,4),num(x.q,4),String(x.n),num(x.e,4)]; })};
    }
    var items=[];
    if(S.length){
      var lines=[];
      S.forEach(function(x,i){
        lines.push({k:'formula', t:'q_'+(i+1)+' = \\frac{'+tn(K,3)+'}{[t_'+(i+1)+'(1+'+tn(c,3)+'\\sqrt{t_'+(i+1)+'})]^{3/2}}\\cdot\\frac{1}{U_'+(i+1)+'}'});
        lines.push({k:'sub', t:'q_'+(i+1)+' = \\frac{'+tn(K,3)+'}{['+tn(x.t,4)+'\\times(1+'+tn(c,3)+'\\times\\sqrt{'+tn(x.t,4)+'})]^{3/2}}\\times\\frac{1}{'+tn(x.U,4)+'} = '+tn(x.q,4)+'\\ '+C});
        lines.push({k:'res', t:'n_'+(i+1)+' = \\left[\\frac{q_'+(i+1)+'}{e_0}\\right] = '+x.n+',\\qquad e_'+(i+1)+' = \\frac{q_'+(i+1)+'}{n_'+(i+1)+'} = '+tn(x.e,4)+'\\ '+C});
      });
      items.push({title:'(1) 平衡法：逐滴求 q、n、e', lines:lines});
    }
    if(D.length){
      var lines2=[];
      D.forEach(function(x,i){
        lines2.push({k:'formula', t:'q_'+(i+1)+' = \\frac{'+tn(K,3)+'}{[t_{g'+(i+1)+'}(1+'+tn(c,3)+'\\sqrt{t_{g'+(i+1)+'}})]^{3/2}}\\cdot\\frac{t_{g'+(i+1)+'}+t_{e'+(i+1)+'}}{t_{e'+(i+1)+'}}\\cdot\\frac{1}{U_'+(i+1)+'}'});
        lines2.push({k:'sub', t:'q_'+(i+1)+' = \\frac{'+tn(K,3)+'}{['+tn(x.tg,4)+'(1+'+tn(c,3)+'\\sqrt{'+tn(x.tg,4)+'})]^{3/2}}\\times\\frac{'+tn(x.tg,4)+'+'+tn(x.te,4)+'}{'+tn(x.te,4)+'}\\times\\frac{1}{'+tn(x.U,4)+'} = '+tn(x.q,4)+'\\ '+C});
        lines2.push({k:'res', t:'n_'+(i+1)+' = '+x.n+',\\qquad e_'+(i+1)+' = '+tn(x.e,4)+'\\ '+C});
      });
      items.push({title:'(2) 动态法：逐滴求 q、n、e', lines:lines2});
    }
    if(ebar!=null){
      items.push({title:'(3) 元电荷平均值与相对误差', lines:[
        {k:'formula', t:String.raw`\bar{e} = \frac{1}{N}\sum e_i,\qquad E_r = \left|\frac{\bar{e}-e_0}{e_0}\right|\times 100\%`},
        {k:'sub', t:'N = '+all.length+'（平衡法 '+S.length+' 滴 + 动态法 '+D.length+' 滴）'},
        {k:'res', t:'\\bar{e} = '+tn(ebar,4)+'\\ '+C+',\\qquad E_r = '+tn(Er,3)+'\\%'}]});
    }
    var tabs=[]; if(S.length) tabs.push(stTable()); if(D.length) tabs.push(dyTable());
    return {
      title:'实验二十四 密立根油滴实验 数据处理报告',
      summary:'ē = '+(ebar!=null?sci(ebar,4):'—')+' C，Er = '+(Er!=null?num(Er,3):'—')+' %',
      sections:[
        {type:'text', mixed:true, title:'实验原理', paras:EXP_OIL.principle.split('。').filter(function(x){return x.trim();}).map(function(x){return x+'。';})},
        {type:'text', title:'实验内容（简要介绍实验内容和步骤）', paras:[
          '调节仪器：调平使水准仪气泡居中，保证电场力与重力平行；调照明与显微镜焦距，使监视器中油滴清晰。喷油一两下即可，过多会堵塞小孔。',
          '练习控制与选择油滴：先调平衡电压 200~300V，喷油后选一个加电压后运动缓慢的油滴，细调电压使其静止；用升降电压反复升降练习跟踪。选平衡电压 200V 以上、匀速下落 1mm 用时 10~25s 的油滴（过大带电多、过小受布朗运动影响）。',
          '平衡法测量：把油滴调到分划板中央某横线附近，细调平衡电压使其静止，记录 U；去掉电压让油滴先下落一格再开始计时，记录匀速下落 l=1.00mm 的时间 t_g。同一油滴重复 3 次（每次重新细调平衡电压），共测 3 个不同油滴，填入实表24.1。',
          '动态法测量：加电压使油滴匀速上升，记录上升 1mm 的时间 t_e 与下落 1mm 的时间 t_g，各重复 3 次，共 3 个油滴，填入实表24.2。',
          '数据处理：逐滴代入公式求 q，取 n=[q/e₀] 为最接近整数，e=q/n；求 ē 并与公认值 1.602×10⁻¹⁹ C 比较求相对误差。q 与 e 保留四位有效数字。'
        ]},
        {type:'tables', title:'实验数据', items:tabs},
        {type:'steps', title:'数据处理及实验结果', items:items},
        {type:'qa', title:'思考与小结（参考答案）', items:[
          {q:'如果油滴室内两极板不平行，对实验结果有何影响？',
           a:'极板不平行则板间电场不均匀、场强方向不再竖直，油滴受到的电场力与重力不在同一直线上，油滴会横向漂移甚至离开视场，难以保持静止与匀速；同时各处场强 E=U/d 不再一致，用统一板间距 d 计算会引入系统误差，使 q 与 e 的测量值偏离真值、重复性变差。'},
          {q:'为何每次重复测量时，要适当调节平衡电压？',
           a:'油滴在测量过程中会因蒸发、吸附离子或与其他粒子碰撞而改变质量与带电量，原来的平衡电压不再恰好平衡重力；且极板间电场、温度等条件也会缓慢变化。每次重新细调平衡电压，才能保证"电场力=重力"的平衡条件成立，使该次测得的 U 与 t_g 对应同一状态，减小系统误差。'},
          {q:'一般要选平衡电压高一些、去掉平衡电压后下落时间长一些的油滴，这样测出的 e 为什么准确可靠？',
           a:'平衡电压高说明油滴带电少而质量适中（q=mgd/U，U 大则 q 小），n 小、q 接近单个元电荷，取整误差小；下落时间长意味着 v_g 小、油滴半径小且计时相对误差小（Δt/t 小），同时布朗运动与气流影响相对减弱。两者结合使 q 的测量更准、n 判定更可靠，故 e 更准确。'},
          {q:'分析实验中的误差来源。',
           a:'① 计时误差：起止判断与反应时间，t_g 越小相对误差越大；② 平衡判断误差：油滴是否真正静止靠目视，电压读数有分辨力限制；③ 油滴状态变化：蒸发、带电量改变使质量与电荷不稳定；④ 布朗运动与气流扰动，尤其对小油滴；⑤ 仪器常量误差：ρ、η、b、p、d、l 的取值与温度变化；⑥ 极板不水平或不平行导致电场不均匀；⑦ 斯托克斯定律在油滴尺度需黏滞修正，修正本身有近似。'}
        ]},
        {type:'qa', title:'讨论（参考示例）', items:[
          {q:'你在实验中遇到哪些困难？是如何克服的？',
           a:'（开放题，按自己实际情况写。示例）困难：油滴容易丢失、平衡难调、计时不准。克服：喷油只喷一两下避免堵塞；选大小适中、运动缓慢的油滴并反复练习跟踪；每次测量前重新细调平衡电压；计时前先让油滴下落一格进入匀速段再开始，重复多次取平均；显微镜随时微调聚焦保持油滴清晰。'}
        ]}
      ]
    };
  }
};

/* SECTION: exp-bridge */
var EXP_BRIDGE = {
  id: 'bridge', name: '单双桥测电阻', room: '216', cat: '电磁学', icon: 'bridge',
  tags: ['惠斯通电桥', '开尔文双桥', '电桥灵敏度'],
  desc: 'Rx = K·R₀，多次测量取平均，按电阻箱与比例臂准确度等级评定不确定度。',
  principle: '单桥（惠斯通）：$R_x = \\frac{R_1}{R_2}\\,R_0 = K\\,R_0$；双桥（开尔文）测低电阻 $R_x = K\\,R_N$，形式相同。多次调节平衡读取 $R_0$ 取平均。不确定度来源：电阻箱等级 $a\\%$（$\\Delta R_0 = a\\%\\cdot\\bar{R}_0$）、比例臂等级 $b\\%$（$\\Delta K = b\\%\\cdot K$）与重复测量 A 类分量。本配置按通用方法编写，收到讲义后可进一步校准。',
  fields: [
    {key:'type', group:'电桥参数', label:'电桥类型', type:'select', options:[{v:'single', l:'单桥（惠斯通）'},{v:'double', l:'双桥（开尔文）'}], def:'single'},
    {key:'K', group:'电桥参数', label:'比例臂倍率 K = R₁/R₂', unit:'', def:1, min:0.0001},
    {key:'R0', group:'平衡读数（6 次）', label:'比较臂 R₀（双桥为标准电阻 R_N）', type:'table', cols:[{key:'R', label:'R₀', unit:'Ω'}], rows:['第1次','第2次','第3次','第4次','第5次','第6次'], def:[[120.05],[120.02],[120.08],[120.03],[120.06],[120.04]], min:0.0001},
    {key:'cls', group:'准确度等级（按仪器铭牌）', label:'电阻箱等级 a', unit:'%', def:0.1, min:0},
    {key:'clsk', group:'准确度等级（按仪器铭牌）', label:'比例臂等级 b', unit:'%', def:0.1, min:0}
  ],
  compute: function(v){
    var Rs = v.R0.map(function(r){ return r[0]; });
    var Rm = mean(Rs), Rx = v.K*Rm;
    var Rxs = Rs.map(function(r){ return v.K*r; });
    var uAa = uA(Rxs);
    var dR0 = v.cls/100*Rm, dK = v.clsk/100*v.K;
    var uB1 = v.K*uB(dR0), uB2 = Rm*uB(dK);
    var uc = comb(uAa, uB1, uB2), U = settings.k*uc;
    var flags = outlierFlags(Rs);
    var isD = v.type === 'double', OM = '\\Omega';
    return {
      title: (isD?'开尔文双桥':'惠斯通单桥') + '测电阻 数据处理报告',
      summary: 'Rx = ' + expr(Rx, U, 'Ω'),
      sections: [
        {type:'table', title:'原始数据记录', caption:'表1 电桥平衡读数（K = ' + num(v.K,5) + '）', head:['次数','R₀ / Ω','Rx_i = K·R₀ / Ω'],
          rows: Rs.map(function(r,i){ return [String(i+1), {t:num(r,6), cls:flags[i]?'outlier':''}, num(Rxs[i],6)]; }),
          sumRow: ['平均', num(Rm,6), num(Rx,6)],
          note: flags.some(Boolean) ? '红色为 3s 准则疑似异常值，请核查。' : '按 3s 准则检查，未发现异常值。', warn: flags.some(Boolean)},
        {type:'steps', title:'计算过程', items:[
          {title:'待测电阻', lines:[
            {k:'formula', t:String.raw`R_x = K\,\bar{R}_0`},
            {k:'sub', t:'R_x = ' + tn(v.K) + '\\times ' + tn(Rm)},
            {k:'res', t:'R_x = ' + tn(Rx) + '\\ ' + OM}]}
        ]},
        {type:'steps', title:'不确定度评定', items:[
          {title:'A 类分量', lines:[
            {k:'formula', t:String.raw`u_A = \frac{t_P\, s(R_{x,i})}{\sqrt{6}}`},
            {k:'res', t:'u_A = ' + tn(uAa) + '\\ ' + OM}]},
          {title:'B 类分量（仪器等级）', lines:[
            {k:'formula', t:String.raw`\Delta R_0 = a\%\cdot\bar{R}_0,\quad \Delta K = b\%\cdot K;\qquad u_{B1} = \frac{K\,\Delta R_0}{\sqrt{3}},\quad u_{B2} = \frac{\bar{R}_0\,\Delta K}{\sqrt{3}}`},
            {k:'sub', t:'\\Delta R_0 = ' + tn(dR0) + '\\ ' + OM + ',\\quad \\Delta K = ' + tn(dK,5)},
            {k:'res', t:'u_{B1} = ' + tn(uB1) + '\\ ' + OM + ',\\quad u_{B2} = ' + tn(uB2) + '\\ ' + OM}]},
          {title:'合成与扩展', lines:[
            {k:'formula', t:String.raw`u_c = \sqrt{u_A^2 + u_{B1}^2 + u_{B2}^2},\qquad U = k\,u_c`},
            {k:'res', t:'u_c = ' + tn(uc) + '\\ ' + OM + ',\\quad U = ' + tn(U) + '\\ ' + OM}]}
        ]},
        {type:'result', title:'实验结果汇总', lines:[
          {t:'$R_x = ' + texExpr(Rx, U, OM) + '$'},
          {t:'相对不确定度 $\\dfrac{U}{R_x} = ' + tn(U/Rx*100,3) + '\\%$', secondary:true}
        ]},
        {type:'chart', title:'数据图表', caption:'图1 各次测量结果与平均值', exportName:'电桥-测量结果',
          option: (function(){ var mob = window.innerWidth<=768; return {
            backgroundColor:'#ffffff',
            title:{text:'各次测量 Rx_i', subtext:'虚线为平均值 ' + num(Rx,4) + ' Ω', left:'center', top:mob?4:8, textStyle:{fontSize:mob?13:15,color:'#1c2b3a'}, subtextStyle:{fontSize:11,color:'#5b6774'}},
            tooltip:{trigger:'axis', axisPointer:{type:'shadow'}, formatter:function(ps){ if(!Array.isArray(ps))ps=[ps]; var p=ps[0]; return p.name + '<br/>Rx = ' + Number(p.value).toFixed(3) + ' Ω'; }},
            grid:{top:mob?'16%':'18%', bottom:'14%', left:'8%', right:'6%', containLabel:true},
            xAxis:{type:'category', data:Rs.map(function(_,i){ return '第'+(i+1)+'次'; }), axisLabel:{color:'#5b6774', interval:0}, axisLine:{lineStyle:{color:'#cbb98d'}}},
            yAxis:{type:'value', name:'Rx / Ω', scale:true, nameTextStyle:{color:'#1c2b3a'}, axisLabel:{color:'#5b6774', formatter:function(v){return Number(v).toFixed(2);}}, splitLine:{lineStyle:{color:'#ece4d2'}}},
            series:[{name:'Rx', type:'bar', barMaxWidth:42, itemStyle:{color:'#0d9463', borderRadius:[4,4,0,0]}, data:Rxs.map(function(x){return Number(x.toFixed(4));}),
              label:{show:true, position:'top', fontSize:10, color:'#334155', formatter:function(p){return Number(p.value).toFixed(2);}},
              markLine:{silent:true, symbol:'none', lineStyle:{color:'#d64545', type:'dashed'}, label:{color:'#d64545', formatter:'平均', position:'insideEndTop'}, data:[{yAxis:Number(Rx.toFixed(4))}]}}]
          }; })()}
      ]
    };
  }
};
/* SECTION: exp-spect */
var EXP_SPECT = {
  id: 'spect', name: '分光计测三棱镜折射率', room: '220', cat: '光学', icon: 'prism',
  tags: ['反射法测顶角', '5 条谱线', '双游标'],
  desc: '按报告实表 20.1、20.2：反射法测顶角 A；Hg 五条谱线测最小偏向角，逐条计算折射率 n。',
  principle: '分光计由平行光管、望远镜、载物台和双游标度盘组成。反射法测顶角时，三棱镜顶角正对平行光管，转动望远镜分别对准两个反射像，双游标读数差的一半即顶角 $A$。最小偏向角法：改变入射角，偏向角最小时为 $\\delta_{\\min}$，棱镜折射率 $n=\\frac{\\sin\\frac{A+\\delta_{\\min}}{2}}{\\sin\\frac{A}{2}}$。双游标可消除度盘偏心误差；Hg 灯五条谱线波长已知，逐条测 $\\delta_{\\min}$ 得 $n(\\lambda)$。',
  fields: [
    {key:'thLA', group:'顶角测量（反射法）', label:'反射光线1 左游标', unit:'°', def:95.30},
    {key:'thLB', group:'顶角测量（反射法）', label:'反射光线1 右游标', unit:'°', def:275.30},
    {key:'thRA', group:'顶角测量（反射法）', label:'反射光线2 左游标', unit:'°', def:215.30},
    {key:'thRB', group:'顶角测量（反射法）', label:'反射光线2 右游标', unit:'°', def:35.30},
    {key:'dL', group:'直射读数（双游标，固定一次）', label:'直射 游标A', unit:'°', def:180.00},
    {key:'dR', group:'直射读数（双游标，固定一次）', label:'直射 游标B', unit:'°', def:0.00},
    {key:'lines', group:'最小偏向角（实表 20.2，5 条谱线）', label:'各谱线最小偏向位置（左/右游标）', type:'table',
      cols:[{key:'L', label:'左游标', unit:'°'},{key:'R', label:'右游标', unit:'°'}],
      rows:['紫 436 nm','蓝绿 496 nm','绿 546 nm','黄 578 nm','红 612 nm'],
      def:[[218.95,38.92],[218.90,38.95],[218.96,38.90],[219.00,38.88],[219.05,38.85]]},
    {key:'dang', group:'仪器误差限（按讲义修改）', label:'分光计读数误差（1′）', unit:'°', def:0.0167, min:0}
  ],
  compute: function(v){
    function angDiff(a,b){ var d = Math.abs(a-b)%360; return d>180?360-d:d; }
    var LINES = [
      {i:'1', color:'紫', lambda:436},
      {i:'2', color:'蓝绿', lambda:496},
      {i:'3', color:'绿', lambda:546},
      {i:'4', color:'黄', lambda:578},
      {i:'5', color:'红', lambda:612}
    ];
    var A1 = angDiff(v.thLA, v.thRA)/2, A2 = angDiff(v.thLB, v.thRB)/2;
    var A = (A1+A2)/2;
    var deltas = v.lines.map(function(r){
      return (angDiff(v.dL, r[0]) + angDiff(v.dR, r[1]))/2;
    });
    var delta = mean(deltas);
    var Ar = A*Math.PI/180;
    var ns = deltas.map(function(dd){
      var drr = dd*Math.PI/180;
      return Math.sin((Ar+drr)/2)/Math.sin(Ar/2);
    });
    var n = mean(ns);
    var pts = LINES.map(function(l,i){ return [l.lambda, Number(ns[i].toFixed(5))]; });
    var nH = ns[3] + (ns[4]-ns[3])*(579.1-578)/(612-578);
    var ur = uB(v.dang);
    var uAang = Math.sqrt(2)*ur/2;
    var uD = comb(uA(deltas), Math.sqrt(2)*ur/2);
    var dr = delta*Math.PI/180;
    var dnD = Math.cos((Ar+dr)/2)/(2*Math.sin(Ar/2));
    var dnA = -Math.sin(dr/2)/(2*Math.pow(Math.sin(Ar/2),2));
    var un = Math.sqrt(Math.pow(dnA*uAang*Math.PI/180,2) + Math.pow(dnD*uD*Math.PI/180,2));
    var Un = settings.k*un;
    var deg = '^{\\circ}';

    return {
      title: '分光计测三棱镜折射率 数据处理报告',
      summary: 'A=' + num(A,4) + '°，n̄=' + num(n,5) + '（5 条谱线）',
      sections: [
        {type:'text', mixed:true, title:'实验原理', paras:[
          '分光计由平行光管、望远镜、载物台和双游标度盘组成。反射法测顶角时，三棱镜顶角正对平行光管，转动望远镜分别对准两个反射像，双游标读数差的一半即顶角 $A$。',
          '最小偏向角法：改变入射角，偏向角最小时为 $\\delta_{\\min}$，棱镜折射率 $n=\\frac{\\sin\\frac{A+\\delta_{\\min}}{2}}{\\sin\\frac{A}{2}}$。',
          '双游标可消除度盘偏心误差；Hg 灯五条谱线波长已知，逐条测 $\\delta_{\\min}$ 得 $n(\\lambda)$，再取平均。'
          ,'测量时保持三棱镜位置不变，只转动载物台；读数前确认望远镜叉丝对准谱线中心，左右游标分别记录。最小偏向角位置通过谱线反向转折判断。'
          ,'分光计读数采用双游标，左右游标相差 180°；测量前用自准直法检查望远镜光轴与度盘平面垂直。最小偏向角法适用于三棱镜，必须保证入射光为平行光，并让谱线尽量靠近视场中心。'
        ]},
        {type:'text', title:'实验内容（简要介绍实验内容和步骤）', paras:[
          '调节望远镜目镜使分划板清晰，调焦使远处平行光管狭缝成像清晰；用自准直法调平望远镜光轴，使绿十字像与分划板上方十字线重合。',
          '反射法测顶角：三棱镜顶角正对平行光管，转动望远镜找到两个反射像，分别读左右游标，记入实表 20.1。',
          '最小偏向角：放三棱镜于载物台，用汞灯照亮狭缝，转动载物台使谱线向偏向角减小方向移动，找到谱线反向转折点即最小偏向位置。',
          '对紫、蓝绿、绿、黄、红五条谱线分别读左右游标，记入实表 20.2；同时记录直射位置。',
          '按公式计算顶角 $A$、各谱线 $\\delta_i$ 与 $n_i$，取平均并评定不确定度。'
          ,'实验前先调平载物台，使三棱镜两个光学面都能反射绿十字像；汞灯预热后谱线更稳定。'
          ,'记录数据时同时写明谱线颜色和波长，避免五条谱线混淆。'
        ]},
        {type:'tables', title:'实验数据', items:[
          {caption:'实表 20.1 测量三棱镜的顶角实验数据记录表',
            head:['次数','反射光线1 左游标','反射光线1 右游标','反射光线2 左游标','反射光线2 右游标','顶角 A / °'],
            rows:[['1', num(v.thLA,4), num(v.thLB,4), num(v.thRA,4), num(v.thRB,4), num(A,4)]]},
          {caption:'实表 20.2 不同波长的光在三棱镜内的最小偏向角',
            head:['标号','颜色','波长 / nm','左游标 / °','右游标 / °','δᵢ / °','nᵢ'],
            rows: v.lines.map(function(r,i){
              return [LINES[i].i, LINES[i].color, String(LINES[i].lambda), num(r[0],4), num(r[1],4), num(deltas[i],4), num(ns[i],5)];
            }).concat([['平均','','','','', num(delta,4), num(n,5)]])}
        ]},
        {type:'steps', title:'数据处理及实验结果', items:[
          {title:'(1) 顶角 A', lines:[
            {k:'formula', t:String.raw`A = \frac{\left|\theta_{\mathrm{left}} - \theta_{\mathrm{right}}\right|}{2}`},
            {k:'sub', t:'A_{\\mathrm{A}} = ' + tn(A1) + deg + ',\\quad A_{\\mathrm{B}} = ' + tn(A2) + deg},
            {k:'res', t:'A = ' + tn(A) + deg}]},
          {title:'(2) 各谱线最小偏向角', lines:[
            {k:'formula', t:String.raw`\delta_i = \frac{\left|\alpha_L-\beta_{Li}\right|+\left|\alpha_R-\beta_{Ri}\right|}{2}`},
            {k:'res', t:'\\delta_i = ' + deltas.map(function(x){ return tn(x,4); }).join(',\\ ') + deg}]},
          {title:'(3) 折射率', lines:[
            {k:'formula', t:String.raw`n_i = \frac{\sin\dfrac{A+\delta_i}{2}}{\sin\dfrac{A}{2}}`},
            {k:'res', t:'n_i = ' + ns.map(function(x){ return tn(x,5); }).join(',\\ ')},
            {k:'res', t:'n = ' + tn(n,5) + ',\\quad u(n) = ' + tn(un,5) + ',\\quad U = ' + tn(Un,5)}]}
        ]},
        {type:'result', title:'实验结果汇总', lines:[
          {t:'顶角 $A = ' + tn(A) + deg + '$，平均最小偏向角 $\\bar\\delta = ' + texExpr(delta, uD, deg) + '$'},
          {t:'$n = ' + texExpr(n, Un, '') + '$（5 条谱线平均）'}
        ]},
        {type:'charts', title:'数据图表', items:[
          {caption:'图1 折射率 n 随波长 λ 的变化', exportName:'分光计-五谱线折射率',
            option: {
            backgroundColor:'#ffffff',
            title:{text:'折射率 n 随波长 λ 的变化',subtext:'5 条 Hg 谱线；菱形为 Hβ 579.1 nm 插值',left:'center'},
            grid:{top:88,left:70,right:36,bottom:64},
            tooltip:{trigger:'item',formatter:function(p){return p.value[0]+' nm · n='+Number(p.value[1]).toFixed(5);}},
            legend:{top:40,data:['n–λ 曲线','测量点','Hβ 579.1 nm']},
            xAxis:{type:'value',name:'波长 λ / nm',nameLocation:'middle',nameGap:32,min:400,max:650},
            yAxis:{type:'value',name:'折射率 n',nameLocation:'middle',nameGap:46,min:'dataMin',max:'dataMax',scale:true},
            series:[
              {name:'n–λ 曲线',type:'line',smooth:true,symbol:'none',lineStyle:{width:2,color:'#6d4fc4'},data:pts},
              {name:'测量点',type:'scatter',symbolSize:9,itemStyle:{color:'#2456d6'},data:pts,label:{show:true,position:'top',formatter:function(p){return Number(p.value[1]).toFixed(4);}}},
              {name:'Hβ 579.1 nm',type:'scatter',symbol:'diamond',symbolSize:11,itemStyle:{color:'#d97706'},data:[[579.1,Number(nH.toFixed(5))]],label:{show:true,position:'bottom',formatter:'n='+nH.toFixed(5)}}
            ]
          }}
        ]},
        {type:'qa', title:'思考与小结（参考答案）', items:[
          {q:'分光计为什么要设置两个读数游标？',
           a:'度盘中心与仪器转轴不可能严格重合，会产生偏心误差。两个游标相隔 180°，读数误差大小相等、符号相反，取两游标读数的平均值可抵消偏心误差，提高角度测量精度。'},
          {q:'半超调节法是指分别调节哪两个螺钉，使绿十字叉丝像与分划板上方十字线的高度差各减小一半？',
           a:'分别调节望远镜光轴的俯仰螺钉和载物台的调平螺钉。每调一次使高度差减小一半，反复逐步逼近，直到绿十字像与分划板上方十字线重合。'},
          {q:'测量顶角时，望远镜由 φ1 经 0 转到 φ2，则望远镜转过的角度 φ 为多少？如 φ1=30°0′，φ2=30°1′，则 φ=？',
           a:'若读数经过 0°，转过的角度为 φ=360°−|φ1−φ2|；若不经过 0°，则 φ=|φ1−φ2|。φ1=30°0′、φ2=30°1′ 时，若经 0° 则 φ=359°59′；若未过 0°，φ=1′。'},
          {q:'本实验是如何找出最小偏向角的？',
           a:'转动载物台改变入射角，同时用望远镜跟踪谱线；当谱线移动到某一位置后开始反向移动时，该转折点对应的偏向角最小，即为最小偏向角位置，此时读左右游标。'}
        ]},
        {type:'qa', title:'讨论（参考答案）', items:[
          {q:'你在实验中遇到哪些困难？是如何克服的？',
           a:'主要困难是分划板与狭缝像不易同时清晰、绿十字像难重合、最小偏向角转折点判断不准、双游标读数易混淆。解决方法是先调目镜再看远处、用自准直法反复微调；转动载物台时缓慢、单向，看到谱线停顿再反向时读数；左右游标分别记录并取平均。'}
        ]}
      ]
    };
  }
};
/* SECTION: exp-fit */
var EXP_FIT = {
  id: 'fit', name: '通用最小二乘直线拟合', room: '通用', cat: '通用工具', icon: 'fit',
  tags: ['最小二乘法', '相关系数', '斜率不确定度'],
  desc: '任意 x、y 数据：完整 Σ 过程、斜率截距、相关系数 r 与 s_k、s_b，散点+拟合线图。',
  principle: '设 $y = kx + b$：$k = \\frac{n\\sum xy - \\sum x\\sum y}{n\\sum x^2 - (\\sum x)^2}$，$b = \\bar{y} - k\\bar{x}$，$r = \\frac{n\\sum xy - \\sum x\\sum y}{\\sqrt{[n\\sum x^2-(\\sum x)^2][n\\sum y^2-(\\sum y)^2]}}$；$s_k = |k|\\sqrt{\\frac{1/r^2-1}{n-2}}$，$s_b = s_k\\sqrt{\\frac{\\sum x^2}{n}}$。适用于一切可化为直线关系的实验数据处理。',
  fields: [
    {key:'xname', group:'坐标设置', label:'横轴物理量名称', type:'text', required:true, def:'x'},
    {key:'xunit', group:'坐标设置', label:'横轴单位', type:'text', def:''},
    {key:'yname', group:'坐标设置', label:'纵轴物理量名称', type:'text', required:true, def:'y'},
    {key:'yunit', group:'坐标设置', label:'纵轴单位', type:'text', def:''},
    {key:'data', group:'数据（至少 3 组，可增删行）', label:'x 与 y', type:'table', dynamic:true, cols:[{key:'x', label:'x', unit:''},{key:'y', label:'y', unit:''}], rows:null, def:[[1,2.1],[2,3.9],[3,6.2],[4,7.8],[5,10.1],[6,12.2]]}
  ],
  compute: function(v){
    var xs = v.data.map(function(r){ return r[0]; }), ys = v.data.map(function(r){ return r[1]; });
    var f = linfit(xs, ys);
    var Uk = settings.k*f.sk, Ub = settings.k*f.sb;
    var xl = v.xname + (v.xunit?' / '+v.xunit:''), yl = v.yname + (v.yunit?' / '+v.yunit:'');
    var uk = (v.yunit && v.xunit) ? '\\mathrm{' + v.yunit + '/' + v.xunit + '}' : '';
    var ub = v.yunit ? '\\mathrm{' + v.yunit + '}' : '';
    var bsign = (f.b < 0 ? ' - ' : ' + ') + tn(Math.abs(f.b), 6);
    return {
      title: '最小二乘直线拟合 数据处理报告',
      summary: 'y = ' + num(f.k,5) + 'x' + sgn(f.b,4) + '，r²=' + num(f.r2,5),
      sections: [
        {type:'table', title:'原始数据与求和项', caption:'表1 数据表', head:['i','x','y','x²','xy'],
          rows: xs.map(function(x,i){ return [String(i+1), num(x,6), num(ys[i],6), num(x*x,6), num(x*ys[i],6)]; }),
          sumRow: ['Σ', num(f.Sx,6), num(f.Sy,6), num(f.Sxx,6), num(f.Sxy,6)]},
        {type:'steps', title:'拟合计算', items:[
          {title:'斜率', lines:[
            {k:'formula', t:String.raw`k = \frac{n\sum xy - \sum x\sum y}{n\sum x^2 - \left(\sum x\right)^2}`},
            {k:'sub', t:'k = \\frac{' + f.n + '\\times ' + tn(f.Sxy) + ' - ' + tn(f.Sx) + '\\times ' + tn(f.Sy) + '}{' + f.n + '\\times ' + tn(f.Sxx) + ' - ' + tn(f.Sx) + '^2}'},
            {k:'res', t:'k = ' + tn(f.k)}]},
          {title:'截距', lines:[
            {k:'formula', t:String.raw`b = \bar{y} - k\bar{x}`},
            {k:'res', t:'b = ' + tn(f.b)}]},
          {title:'相关系数', lines:[
            {k:'formula', t:String.raw`r = \frac{n\sum xy - \sum x\sum y}{\sqrt{\left[n\sum x^2 - (\sum x)^2\right]\left[n\sum y^2 - (\sum y)^2\right]}}`},
            {k:'res', t:'r = ' + tn(f.r) + ',\\quad r^2 = ' + tn(f.r2)}]},
          {title:'斜率与截距的标准差', lines:[
            {k:'formula', t:String.raw`s_k = |k|\sqrt{\frac{1/r^2 - 1}{n-2}},\qquad s_b = s_k\sqrt{\frac{\sum x^2}{n}}`},
            {k:'res', t:'s_k = ' + tn(f.sk) + ',\\quad s_b = ' + tn(f.sb)}]}
        ]},
        {type:'result', title:'拟合结果', lines:[
          {t:'$y = ' + tn(f.k,6) + '\\,x' + bsign + '$'},
          {t:'$k = ' + texExpr(f.k, Uk, uk) + '$，$b = ' + texExpr(f.b, Ub, ub) + '$'},
          {t:'$r^2 = ' + tn(f.r2,6) + '$', secondary:true}
        ]},
        {type:'chart', title:'数据图表', caption:'图1 散点与最小二乘拟合直线', exportName:'最小二乘拟合',
          option: fitChartOpt('最小二乘直线拟合', 'y = ' + num(f.k,4) + 'x' + sgn(f.b,4) + '，r² = ' + num(f.r2,5), xs, ys, f, xl, yl, 3, 3)}
      ]
    };
  }
};

/* SECTION: exp-meter */
Object.assign(ICONS, {
  meter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 17a8 8 0 0116 0"/><path d="M12 17l4.2-4.6"/><circle cx="12" cy="17" r="1.4" fill="currentColor" stroke="none"/><path d="M3 20h18" opacity=".5"/><path d="M7.5 12.5l1 1M12 10.2v1.5M16.5 12.5l-1 1" opacity=".6"/></svg>'
});
var METER_CLASSES = [0.1, 0.2, 0.5, 1.0, 1.5, 2.5, 5.0];
function meterGrade(gamma){
  for (var i = 0; i < METER_CLASSES.length; i++){ if (METER_CLASSES[i] >= gamma - 1e-9) return METER_CLASSES[i]; }
  return null;
}
function calChartOpt(title, sub, xs, ds, ss, xName, yName, dec, color){
  var mob = window.innerWidth <= 768;
  var idx = xs.map(function(_, i){ return i; }).sort(function(a,b){ return xs[a]-xs[b]; });
  var data = idx.map(function(i){ return [xs[i], ds[i], ss[i]]; });
  return {
    backgroundColor: '#ffffff',
    title: {text: title, subtext: sub, left: 'center', top: mob ? 4 : 8,
      textStyle: {fontSize: mob ? 13 : 15, color: '#1c2b3a'}, subtextStyle: {fontSize: 11, color: '#5b6774'}},
    tooltip: {trigger: 'item', formatter: function(p){
      if (p.componentType !== 'series' || !Array.isArray(p.value)) return '';
      return xName + ' = ' + Number(p.value[0]).toFixed(dec) + '<br/>校正值 = ' + Number(p.value[1]).toFixed(dec) + '<br/>标准表 = ' + Number(p.value[2]).toFixed(dec);
    }},
    grid: {top: mob ? '18%' : '20%', bottom: '14%', left: '10%', right: '6%', containLabel: true},
    xAxis: {type: 'value', name: xName, nameLocation: 'middle', nameGap: 30, scale: true,
      nameTextStyle: {color: '#1c2b3a', fontSize: 12},
      axisLabel: {color: '#5b6774', formatter: function(v){ return Number(v).toFixed(dec); }},
      splitLine: {lineStyle: {color: '#ece4d2'}}},
    yAxis: {type: 'value', name: yName, nameLocation: 'middle', nameGap: 52, scale: true,
      nameTextStyle: {color: '#1c2b3a', fontSize: 12},
      axisLabel: {color: '#5b6774', formatter: function(v){ return Number(v).toFixed(dec); }},
      splitLine: {lineStyle: {color: '#ece4d2'}}},
    series: [{name: '校正值', type: 'line', smooth: false, symbol: 'circle', symbolSize: 7,
      itemStyle: {color: color}, lineStyle: {width: 2, color: color}, data: data,
      markLine: {silent: true, symbol: 'none',
        lineStyle: {color: '#9aa4b2', type: 'dashed', width: 1},
        label: {color: '#5b6774', fontSize: 10, position: 'insideEndTop', formatter: '零修正线'},
        data: [{yAxis: 0}]}}]
  };
}
var EXP_METER = {
  id: 'meter', name: '电表的改装与校准', room: '实验29', cat: '电磁学', icon: 'meter',
  tags: ['分流/分压电阻', '校准折线图', '精度等级'],
  desc: '100 μA 表头改装为 2 mA 电流表与 2 V 电压表：计算分流/分压电阻，逐点校准画折线，按标定误差定精度等级。',
  principle: '改装电流表：表头并联分流电阻 $R_p = \\dfrac{I_g R_g}{I - I_g}$；改装电压表：表头串联分压电阻 $R_s = \\dfrac{U}{I_g} - R_g$。表头内阻 $R_g$ 用所选最精确方法（如替代法、半偏法）测出后填入。理论电阻按"改装表与标准表满量程一致"原则调整后取实际值。校准：逐点记录改装表读数 $I_x(U_x)$ 与标准表读数 $I_s(U_s)$，校正值 $\\Delta I = I_s - I_x$（$\\Delta U = U_s - U_x$）；以改装表读数为横轴、校正值为纵轴，相邻点用直线连成折线即校准曲线。标定误差 $\\gamma = \\dfrac{\\max|\\Delta|}{\\text{量程}}\\times 100\\%$，按国标七等级 0.1、0.2、0.5、1.0、1.5、2.5、5.0 取上限定级。',
  fields: [
    {key:'Ig', group:'表头参数', label:'表头满偏电流 I_g', unit:'μA', def:100, min:0.1},
    {key:'Rg', group:'表头参数', label:'表头内阻 R_g（实测值）', unit:'Ω', def:1000.0, min:0.1, hint:'用替代法、半偏法等最精确方法测出后填入'},
    {key:'gcls', group:'表头参数', label:'表头原精度等级', type:'select', options:[{v:'0.1',l:'0.1 级'},{v:'0.2',l:'0.2 级'},{v:'0.5',l:'0.5 级'},{v:'1.0',l:'1.0 级'},{v:'1.5',l:'1.5 级'},{v:'2.5',l:'2.5 级'},{v:'5.0',l:'5.0 级'}], def:'1.0'},
    {key:'IA', group:'电流表改装（微安表 → 毫安表）', label:'目标量程 I', unit:'mA', def:2.0, min:0.1},
    {key:'RpAct', group:'电流表改装（微安表 → 毫安表）', label:'分流电阻实际值 R_p′（满度校准后电阻箱读数）', unit:'Ω', def:52.5, min:0.01},
    {key:'UV', group:'电压表改装（微安表 → 电压表）', label:'目标量程 U', unit:'V', def:2.0, min:0.1},
    {key:'RsAct', group:'电压表改装（微安表 → 电压表）', label:'分压电阻实际值 R_s′（满度校准后电阻箱读数）', unit:'Ω', def:18980, min:0.1},
    {key:'calI', group:'电流表校准数据（逐点记录）', label:'改装表读数 I_x 与标准表读数 I_s', type:'table', dynamic:true, cols:[{key:'Ix', label:'I_x', unit:'mA'},{key:'Is', label:'I_s', unit:'mA'}], rows:null,
      def:[[0.20,0.202],[0.40,0.398],[0.60,0.601],[0.80,0.803],[1.00,0.997],[1.20,1.202],[1.40,1.399],[1.60,1.601],[1.80,1.802],[2.00,2.000]]},
    {key:'calU', group:'电压表校准数据（逐点记录）', label:'改装表读数 U_x 与标准表读数 U_s', type:'table', dynamic:true, cols:[{key:'Ux', label:'U_x', unit:'V'},{key:'Us', label:'U_s', unit:'V'}], rows:null,
      def:[[0.20,0.201],[0.40,0.402],[0.60,0.598],[0.80,0.801],[1.00,1.002],[1.20,1.199],[1.40,1.401],[1.60,1.603],[1.80,1.798],[2.00,2.000]]}
  ],
  compute: function(v){
    var IgA = v.Ig / 1e6, IA_A = v.IA / 1000;
    var RpTh = IgA * v.Rg / (IA_A - IgA);
    var RsTh = v.UV / IgA - v.Rg;
    var devP = (v.RpAct - RpTh) / RpTh * 100, devS = (v.RsAct - RsTh) / RsTh * 100;
    function cal(rows){
      var xs = rows.map(function(r){ return r[0]; }), ss = rows.map(function(r){ return r[1]; });
      var ds = ss.map(function(s,i){ return s - xs[i]; });
      var maxAbs = 0, maxIdx = 0;
      ds.forEach(function(d,i){ if (Math.abs(d) > maxAbs){ maxAbs = Math.abs(d); maxIdx = i; } });
      return {xs:xs, ss:ss, ds:ds, maxAbs:maxAbs, maxIdx:maxIdx};
    }
    var ci = cal(v.calI), cu = cal(v.calU);
    var gammaI = ci.maxAbs / v.IA * 100, gammaU = cu.maxAbs / v.UV * 100;
    var gradeI = meterGrade(gammaI), gradeU = meterGrade(gammaU);
    var gI = gradeI == null ? '超出 5.0 级' : String(gradeI);
    var gU = gradeU == null ? '超出 5.0 级' : String(gradeU);
    var origCls = parseFloat(v.gcls);
    var okI = gradeI != null && gradeI <= origCls, okU = gradeU != null && gradeU <= origCls;
    var OM = '\\Omega';
    function gradeNote(gamma, grade){
      if (grade == null) return '标定误差 ' + num(gamma,3) + '% 超过 5.0%，超出国标等级范围，改装不合格。';
      var lower = 0;
      for (var i = 0; i < METER_CLASSES.length; i++){ if (METER_CLASSES[i] < grade - 1e-9) lower = METER_CLASSES[i]; }
      return '标定误差 ' + num(gamma,3) + '%，按"取上限"原则（' + (lower ? lower + '%～' : '≤') + grade + '%）定为 ' + grade + ' 级。';
    }
    return {
      title: '电表的改装与校准 数据处理报告',
      summary: 'R_p=' + num(RpTh,4) + ' Ω，R_s=' + num(RsTh,5) + ' Ω；电流表 ' + gI + ' 级，电压表 ' + gU + ' 级',
      sections: [
        {type:'steps', title:'改装设计计算', items:[
          {title:'分流电阻理论值（电流表）', lines:[
            {k:'formula', t:String.raw`R_p = \frac{I_g\, R_g}{I - I_g}`},
            {k:'sub', t:'R_p = \\frac{' + tn(IgA) + '\\times ' + tn(v.Rg) + '}{' + tn(IA_A) + ' - ' + tn(IgA) + '}'},
            {k:'res', t:'R_p = ' + tn(RpTh) + '\\ ' + OM},
            {k:'note', t:'按满量程一致原则调整后实际值 R_p′ = ' + num(v.RpAct,5) + ' Ω，相对偏差 ' + num(devP,3) + ' %。'}]},
          {title:'分压电阻理论值（电压表）', lines:[
            {k:'formula', t:String.raw`R_s = \frac{U}{I_g} - R_g`},
            {k:'sub', t:'R_s = \\frac{' + tn(v.UV) + '}{' + tn(IgA) + '} - ' + tn(v.Rg)},
            {k:'res', t:'R_s = ' + tn(RsTh) + '\\ ' + OM},
            {k:'note', t:'按满量程一致原则调整后实际值 R_s′ = ' + num(v.RsAct,6) + ' Ω，相对偏差 ' + num(devS,3) + ' %。'}]}
        ]},
        {type:'table', title:'电流表校准数据', caption:'表1 毫安表逐点校准（量程 ' + num(v.IA,4) + ' mA）', head:['序号','I_x / mA','I_s / mA','ΔI = I_s − I_x / mA'],
          rows: ci.xs.map(function(x,i){ return [String(i+1), num(x,4), num(ci.ss[i],4), {t:num(ci.ds[i],4), cls: i===ci.maxIdx?'outlier':''}]; }),
          note:'红色为最大绝对误差所在刻度。ΔI 即该刻度的修正值。'},
        {type:'steps', title:'电流表标定误差与精度等级', items:[
          {title:'最大绝对误差', lines:[
            {k:'formula', t:String.raw`\Delta I_i = I_{s,i} - I_{x,i},\qquad \max\left|\Delta I\right|`},
            {k:'res', t:'\\max|\\Delta I| = ' + tn(ci.maxAbs) + '\\ \\mathrm{mA}'}]},
          {title:'标定误差', lines:[
            {k:'formula', t:String.raw`\gamma_I = \frac{\max\left|\Delta I\right|}{I_{\mathrm{range}}}\times 100\%`},
            {k:'sub', t:'\\gamma_I = \\frac{' + tn(ci.maxAbs) + '}{' + tn(v.IA) + '}\\times 100\\%'},
            {k:'res', t:'\\gamma_I = ' + tn(gammaI,3) + '\\%'}]},
          {title:'定级', lines:[
            {k:'note', t:gradeNote(gammaI, gradeI)},
            {k:'note', t: okI ? '改装后精度不低于表头原 ' + v.gcls + ' 级，符合原表头精度要求。' : '改装后等级低于表头原 ' + v.gcls + ' 级，未达到原表头精度要求。'}]}
        ]},
        {type:'table', title:'电压表校准数据', caption:'表2 电压表逐点校准（量程 ' + num(v.UV,4) + ' V）', head:['序号','U_x / V','U_s / V','ΔU = U_s − U_x / V'],
          rows: cu.xs.map(function(x,i){ return [String(i+1), num(x,4), num(cu.ss[i],4), {t:num(cu.ds[i],4), cls: i===cu.maxIdx?'outlier':''}]; }),
          note:'红色为最大绝对误差所在刻度。ΔU 即该刻度的修正值。'},
        {type:'steps', title:'电压表标定误差与精度等级', items:[
          {title:'最大绝对误差与标定误差', lines:[
            {k:'formula', t:String.raw`\Delta U_i = U_{s,i} - U_{x,i},\qquad \gamma_U = \frac{\max\left|\Delta U\right|}{U_{\mathrm{range}}}\times 100\%`},
            {k:'sub', t:'\\gamma_U = \\frac{' + tn(cu.maxAbs) + '}{' + tn(v.UV) + '}\\times 100\\%'},
            {k:'res', t:'\\max|\\Delta U| = ' + tn(cu.maxAbs) + '\\ \\mathrm{V},\\quad \\gamma_U = ' + tn(gammaU,3) + '\\%'}]},
          {title:'定级', lines:[
            {k:'note', t:gradeNote(gammaU, gradeU)},
            {k:'note', t: okU ? '改装后精度不低于表头原 ' + v.gcls + ' 级，符合原表头精度要求。' : '改装后等级低于表头原 ' + v.gcls + ' 级，未达到原表头精度要求。'}]}
        ]},
        {type:'result', title:'实验结果汇总', lines:[
          {t:'电流表：$R_p$ 理论 $= ' + tn(RpTh) + '\\ ' + OM + '$，实际 $R_p\' = ' + tn(v.RpAct) + '\\ ' + OM + '$；标定误差 $\\gamma_I = ' + tn(gammaI,3) + '\\%$，定为 $' + gI + '$ 级'},
          {t:'电压表：$R_s$ 理论 $= ' + tn(RsTh) + '\\ ' + OM + '$，实际 $R_s\' = ' + tn(v.RsAct) + '\\ ' + OM + '$；标定误差 $\\gamma_U = ' + tn(gammaU,3) + '\\%$，定为 $' + gU + '$ 级'},
          {t:'校准曲线见下图：读数可用曲线上对应刻度的修正值进行修正', secondary:true}
        ]},
        {type:'chart', title:'数据图表', caption:'图1 电流表校准曲线（相邻点直线连接成折线）', exportName:'电表改装-电流表校准曲线',
          option: calChartOpt('电流表校准曲线 ΔI–I_x', 'γ_I = ' + num(gammaI,3) + '% → ' + gI + ' 级', ci.xs, ci.ds, ci.ss, 'I_x / mA', 'ΔI / mA', 3, '#2456d6')},
        {type:'chart', title:'数据图表', caption:'图2 电压表校准曲线（相邻点直线连接成折线）', exportName:'电表改装-电压表校准曲线',
          option: calChartOpt('电压表校准曲线 ΔU–U_x', 'γ_U = ' + num(gammaU,3) + '% → ' + gU + ' 级', cu.xs, cu.ds, cu.ss, 'U_x / V', 'ΔU / V', 3, '#0d9463')}
      ]
    };
  }
};

/* SECTION: registry */
var EXPERIMENTS = [EXP_SANXIAN, EXP_DICI, EXP_SHENGSU, EXP_FRANCK, EXP_OIL, EXP_METER, EXP_BRIDGE, EXP_SPECT, EXP_FIT];
var CATS = ['全部','力学','声学','光学','电磁学','近代物理','通用工具'];

/* SECTION: device-adapt */
(function(){
  function detect(){
    var w = window.innerWidth || document.documentElement.clientWidth;
    var coarse = false;
    try { coarse = window.matchMedia('(pointer:coarse)').matches; } catch(e){}
    var d = (w < 768 || (coarse && w < 1024)) ? 'mobile' : (w < 1100 ? 'tablet' : 'desktop');
    if (document.body) document.body.dataset.device = d;
    return d;
  }
  detect();
  var t = null;
  window.addEventListener('resize', function(){ clearTimeout(t); t = setTimeout(function(){ detect(); }, 120); });
  window.addEventListener('orientationchange', function(){ setTimeout(detect, 200); });
  document.addEventListener('DOMContentLoaded', detect);
})();
/* SECTION: report-renderer */
var CALIB = {shengsu:'ok', franck:'ok', oil:'ok', sanxian:'ok', dici:'ok', meter:'warn', bridge:'ok', spect:'ok', fit:'tool'};
var chartInstances = [];
var lastModel = null;
function disposeCharts(){ for (var i=0;i<chartInstances.length;i++){ try{ chartInstances[i].dispose(); }catch(e){} } chartInstances = []; }
function cellEl(td, cell){
  var t = (cell && typeof cell === 'object') ? cell.t : cell;
  if (cell && typeof cell === 'object' && cell.cls) td.className = cell.cls;
  t = t == null ? '' : String(t);
  if (t.indexOf('$') >= 0) renderTexMixed(td, t);
  else if (/\\[a-zA-Z]|\^|_/.test(t)) renderTexMixed(td, '$'+t+'$');
  else td.textContent = t;
  return td;
}
function buildTableEl(head, rows, sumRow, caption){
  var wrap = h('div','rtable-wrap');
  var tb = h('table','rtable');
  if (caption){ var cp = h('caption'); renderTexMixed(cp, pretty(caption)); tb.appendChild(cp); }
  var thead = h('thead'), tr = h('tr');
  head.forEach(function(x){ var th=h('th'); renderTexMixed(th, pretty(x)); tr.appendChild(th); });
  thead.appendChild(tr); tb.appendChild(thead);
  var tbody = h('tbody');
  rows.forEach(function(r){ var tr2 = h('tr'); r.forEach(function(c){ tr2.appendChild(cellEl(h('td'), c)); }); tbody.appendChild(tr2); });
  if (sumRow){
    var srows = (Array.isArray(sumRow[0])) ? sumRow : [sumRow];
    srows.forEach(function(sr){ var trs = h('tr','sumrow'); sr.forEach(function(c){ trs.appendChild(cellEl(h('td'), c)); }); tbody.appendChild(trs); });
  }
  tb.appendChild(tbody); wrap.appendChild(tb);
  return wrap;
}
function loadMeta(){ return store.get('labwb.meta', {cls:'',name:'',sid:'',date:''}); }
function saveMeta(){
  var m={cls:($('#meta-class')||{}).value||'',name:($('#meta-name')||{}).value||'',sid:($('#meta-id')||{}).value||'',date:($('#meta-date')||{}).value||''};
  store.set('labwb.meta', m); updateReportMeta(m);
}
function metaLine(m){
  m = m || loadMeta();
  return '班级：' + (m.cls||'________') + '　姓名：' + (m.name||'________') + '　学号：' + (m.sid||'________') + '　完成时间：' + (m.date||'________');
}
function updateReportMeta(m){ var el=document.getElementById('rpt-meta-line'); if (el) el.textContent = metaLine(m); }
function buildMetaCard(){
  var strip = document.querySelector('.settings-strip'); if (!strip || document.getElementById('meta-card')) return;
  var mc = h('div','meta-card'); mc.id='meta-card';
  mc.appendChild(h('div','meta-head','报告信息（打印时显示在报告顶部，可留空）'));
  var mf = h('div','meta-fields');
  var m = loadMeta();
  [['meta-class','班级','如 机械2501',m.cls],['meta-name','姓名','',m.name],['meta-id','学号','',m.sid],['meta-date','完成时间','如 2026-11-26',m.date]].forEach(function(it){
    var lab = h('label'); lab.appendChild(document.createTextNode(it[1]));
    var inp = document.createElement('input'); inp.type='text'; inp.id=it[0]; inp.placeholder=it[2]; inp.value=it[3]||'';
    inp.addEventListener('input', saveMeta);
    lab.appendChild(inp); mf.appendChild(lab);
  });
  mc.appendChild(mf);
  strip.parentNode.insertBefore(mc, strip.nextSibling);
}
function mixedToPlain(s){
  return String(s).split(/\$([^$]+)\$/g).map(function(seg,i){ return i%2===1 ? latexToPlain(seg) : seg; }).join('');
}
function addChartBlock(box, item, chartQueue){
  var cb = h('div','chart-block');
  var cont = h('div','chart-container');
  cont.setAttribute('data-chart','true');
  cont.id = 'chart-' + chartQueue.length;
  cb.appendChild(cont);
  var cc=h('p','chart-caption'); renderTexMixed(cc, pretty(item.caption||'')); cb.appendChild(cc);
  var ca = h('div','chart-actions');
  var be = h('button','btn secondary small','导出此图 PNG'); be.type='button';
  be.addEventListener('click', function(){ exportChart(cont.id, item.exportName || '图表'); });
  ca.appendChild(be); cb.appendChild(ca);
  box.appendChild(cb);
  chartQueue.push({el: cont, option: item.option});
}
function renderReport(model, demo){
  disposeCharts();
  lastModel = model;
  var rep = $('#report'); rep.innerHTML = ''; rep.hidden = false;
  var tb = h('div','report-toolbar');
  var bPrint = h('button','btn secondary small','打印 / 保存 PDF'); bPrint.type='button';
  bPrint.addEventListener('click', function(){ window.print(); });
  var bCopy = h('button','btn secondary small','复制纯文本'); bCopy.type='button';
  bCopy.addEventListener('click', copyReportText);
  var bAll = h('button','btn secondary small','导出全部图表'); bAll.type='button';
  bAll.addEventListener('click', function(){ exportAllCharts(); });
  var bBack = h('button','btn ghost small','返回修改数据'); bBack.type='button';
  bBack.addEventListener('click', function(){ $('#exp-form').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}); });
  tb.appendChild(bPrint); tb.appendChild(bCopy); tb.appendChild(bAll); tb.appendChild(bBack);
  rep.appendChild(tb);
  var head = h('div','report-head');
  head.appendChild(h('h3',null,model.title));
  var mline=h('p','report-meta-line'); mline.id='rpt-meta-line'; mline.textContent=metaLine(); head.appendChild(mline);
  var meta = h('div','report-meta');
  var now = new Date();
  meta.appendChild(h('span',null,'生成时间 ' + now.getFullYear() + '-' + String(now.getMonth()+1).padStart(2,'0') + '-' + String(now.getDate()).padStart(2,'0') + ' ' + String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0')));
  meta.appendChild(h('span',null,model.method || ('P = ' + settings.P + '，k = ' + settings.k + '，t修正 ' + (settings.tCorr?'开':'关'))));
  if (demo) meta.appendChild(h('span','demo-flag','当前为示例数据，仅供演示'));
  head.appendChild(meta); rep.appendChild(head);
  var chartQueue = [];
  model.sections.forEach(function(sec, si){
    var box = h('section','rsection');
    box.appendChild(h('h4','rsection-title', CN_NUM[si] + '、' + sec.title));
    if (sec.type === 'table'){
      box.appendChild(buildTableEl(sec.head, sec.rows, sec.sumRows || sec.sumRow, sec.caption));
      if (sec.note){ var tn=h('p','table-note'+(sec.warn?' warn':'')); renderTexMixed(tn, pretty(sec.note)); box.appendChild(tn); }
    } else if (sec.type === 'tables'){
      sec.items.forEach(function(tb){
        box.appendChild(buildTableEl(tb.head, tb.rows, tb.sumRows || tb.sumRow, tb.caption));
        if (tb.note){ var tn2=h('p','table-note'+(tb.warn?' warn':'')); renderTexMixed(tn2, pretty(tb.note)); box.appendChild(tn2); }
      });
    } else if (sec.type === 'steps'){
      sec.items.forEach(function(it, ii){
        var st = h('div','step');
        var sh = h('div','step-head');
        sh.appendChild(h('span','step-no', String(ii+1)));
        var stt=h('span','step-title'); renderTexMixed(stt, pretty(it.title)); sh.appendChild(stt);
        st.appendChild(sh);
        it.lines.forEach(function(ln){
          if (ln.k === 'note'){ var sn=h('p','step-note'); renderTexMixed(sn, pretty(ln.t)); st.appendChild(sn); }
          else { var fd = h('div','formula' + (ln.k==='sub'?' sub':ln.k==='res'?' res':'')); renderTexDisplay(fd, ln.t); st.appendChild(fd); }
        });
        box.appendChild(st);
      });
    } else if (sec.type === 'result'){
      var rb = h('div','result-box');
      sec.lines.forEach(function(ln){ var rl = h('div','result-line' + (ln.secondary?' secondary':'')); renderTexMixed(rl, pretty(ln.t), true); rb.appendChild(rl); });
      box.appendChild(rb);
    } else if (sec.type === 'text'){
      sec.paras.forEach(function(pg){ var pe = h('p','rpara'); renderTexMixed(pe, pretty(pg)); box.appendChild(pe); });
    } else if (sec.type === 'qa'){
      sec.items.forEach(function(it, qi){
        var qd = h('div','qa-item');
        var qq=h('p','qa-q'); renderTexMixed(qq, pretty((qi+1)+'. '+it.q)); qd.appendChild(qq);
        var qa=h('p','qa-a'); renderTexMixed(qa, pretty(it.a)); qd.appendChild(qa);
        box.appendChild(qd);
      });
    } else if (sec.type === 'chart'){
      addChartBlock(box, sec, chartQueue);
    } else if (sec.type === 'charts'){
      sec.items.forEach(function(it){ addChartBlock(box, it, chartQueue); });
    }
    rep.appendChild(box);
  });
  rep.appendChild(h('p','report-foot','说明：本报告由数据处理工作台自动生成，公式以标准数学符号排版；仪器误差限、常量与公式约定请对照本校讲义核对。示例数据仅演示输入格式，请勿直接抄用。'));
  chartQueue.forEach(function(q){
    if (window.echarts){
      var inst = echarts.init(q.el, null, {renderer:'svg'});
      inst.setOption(LabUX.chartStyle(q.option,false,false,q.el.clientWidth));
      chartInstances.push(inst);
    } else {
      q.el.textContent = '图表库未加载，无法渲染图表。';
    }
  });
}
function chartBlob(dataURL){
  var parts=dataURL.split(','); var mime=(parts[0].match(/:(.*?);/)||[,'image/png'])[1];
  var bin=atob(parts[1]); var arr=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
  return new Blob([arr],{type:mime});
}
function saveWithPicker(url,fname){
  return window.showSaveFilePicker({suggestedName:fname,types:[{description:'PNG 图片',accept:{'image/png':['.png']}}]})
    .then(function(h){return h.createWritable();})
    .then(function(w){return w.write(chartBlob(url)).then(function(){return w.close();});})
    .then(function(){toast('已保存：'+fname);});
}
function exportChart(id, name){
  var el = document.getElementById(id);
  if (!el) return;
  var inst = window.echarts && echarts.getInstanceByDom(el);
  if (!inst){ toast('图表尚未渲染'); return; }
  var url = inst.getDataURL({type:'png', pixelRatio:2, backgroundColor: (inst.getOption().backgroundColor && inst.getOption().backgroundColor[0]) || '#ffffff'});
  var fname = name + '.png';
  if (canUsePicker()){
    saveWithPicker(url,fname).catch(function(e){
      if (e && e.name==='AbortError'){ toast('已取消导出'); }
      else { openExportModal(url,fname); }
    });
  } else { openExportModal(url,fname); }
}
function openImageView(dataURL, fname){
  var ov=h('div','imgview-overlay');
  ov.appendChild(h('p','imgview-hint','长按下方图片 → 选择"存储图像 / 保存到相册"。若长按无反应，点下方"换一种图片格式"后再长按。'));
  var body=h('div','imgview-body');
  var img=document.createElement('img'); img.src=dataURL; img.alt=fname;
  body.appendChild(img); ov.appendChild(body);
  var act=h('div','imgview-actions');
  var blobUrl=null, usingBlob=false;
  var bSwap=h('button','btn secondary small','换一种图片格式'); bSwap.type='button';
  bSwap.addEventListener('click',function(){
    if (!blobUrl) blobUrl=URL.createObjectURL(chartBlob(dataURL));
    usingBlob=!usingBlob;
    img.src = usingBlob ? blobUrl : dataURL;
    toast(usingBlob?'已换为直链图片，请再长按保存':'已换为内嵌图片，请再长按保存');
  });
  act.appendChild(bSwap);
  var bClose=h('button','btn ghost small','关闭'); bClose.type='button';
  bClose.addEventListener('click',function(){ if(blobUrl)URL.revokeObjectURL(blobUrl); if(ov.parentNode)ov.parentNode.removeChild(ov); });
  act.appendChild(bClose);
  ov.appendChild(act);
  document.body.appendChild(ov);
}
function openExportModal(url,fname){
  var blob=chartBlob(url);
  var blobUrl=URL.createObjectURL(blob);
  var isMobile=(document.body.dataset.device==='mobile');
  var file=new File([blob],fname,{type:'image/png'});
  var canShare=!!(navigator.canShare&&navigator.canShare({files:[file]}));
  var canCopy=!!(navigator.clipboard&&window.ClipboardItem);
  var ov=h('div','export-overlay');
  var box=h('div','export-modal');
  box.appendChild(h('h3',null,'导出图表 · '+fname));
  var img=document.createElement('img'); img.src=blobUrl; img.alt=fname; box.appendChild(img);
  box.appendChild(h('p','export-hint', isMobile
    ? '手机：优先点"保存到相册"（系统面板选"存储图像"）；若按钮不可用，点"全屏查看·长按保存"，在大图上长按选择"存储图像/保存到相册"。'
    : '电脑：点"选择位置保存"自选文件夹；也可复制或下载。'));
  var act=h('div','export-actions');
  if (isMobile && canShare){
    var bAlbum=h('button','btn primary small','保存到相册'); bAlbum.type='button';
    bAlbum.addEventListener('click',function(){ navigator.share({files:[file],title:fname}).then(function(){toast('已通过系统面板保存');},function(e){ if(e&&e.name==='AbortError')toast('已取消'); else toast('系统面板不可用，请用"全屏查看·长按保存"'); }); });
    act.appendChild(bAlbum);
  }
  if (isMobile){
    var bFull=h('button','btn primary small','全屏查看·长按保存'); bFull.type='button';
    bFull.addEventListener('click',function(){ openImageView(url, fname); });
    act.appendChild(bFull);
  }
  if (canUsePicker() && !isMobile){
    var bPick=h('button','btn primary small','选择位置保存'); bPick.type='button';
    bPick.addEventListener('click',function(){ saveWithPicker(url,fname).catch(function(e){ if(e&&e.name==='AbortError')toast('已取消导出'); }); });
    act.appendChild(bPick);
  }
  if (canCopy){
    var bCopy=h('button','btn secondary small','复制图片'); bCopy.type='button';
    bCopy.addEventListener('click',function(){
      navigator.clipboard.write([new ClipboardItem({'image/png':blob})]).then(function(){toast('已复制图片，可直接粘贴');},function(){toast('复制失败，请改用长按保存');});
    });
    act.appendChild(bCopy);
  }
  if (!isMobile){
    var bDown=h('button','btn secondary small','下载到默认目录'); bDown.type='button';
    bDown.addEventListener('click',function(){ var a=document.createElement('a'); a.href=url; a.download=fname; document.body.appendChild(a); a.click(); document.body.removeChild(a); toast('已下载到浏览器默认下载目录'); });
    act.appendChild(bDown);
  }
  var bClose=h('button','btn ghost small','关闭'); bClose.type='button';
  function close(){ URL.revokeObjectURL(blobUrl); if(ov.parentNode)ov.parentNode.removeChild(ov); }
  bClose.addEventListener('click',close);
  act.appendChild(bClose);
  box.appendChild(act);
  if (isMobile && !canShare){
    var bLast=h('button','export-last','以上都不行？点此下载到浏览器下载目录'); bLast.type='button';
    bLast.addEventListener('click',function(){ var a=document.createElement('a'); a.href=url; a.download=fname; document.body.appendChild(a); a.click(); document.body.removeChild(a); toast('已尝试下载，请到浏览器下载目录查看'); });
    box.appendChild(bLast);
  }
  ov.appendChild(box); document.body.appendChild(ov);
  ov.addEventListener('click',function(e){ if(e.target===ov)close(); });
}
function exportAllCharts(){
  if (!chartInstances.length){ toast('当前没有可导出的图表'); return; }
  var charts = [];
  ((lastModel && lastModel.sections) || []).forEach(function(s){ if (s.type === 'chart') charts.push(s); else if (s.type === 'charts') charts.push.apply(charts, s.items); });
  var conts = document.querySelectorAll('.chart-container');
  var items = [];
  conts.forEach(function(cont, i){
    var inst = window.echarts && echarts.getInstanceByDom(cont);
    if (!inst) return;
    var url = inst.getDataURL({type:'png', pixelRatio:2, backgroundColor:(inst.getOption().backgroundColor&&inst.getOption().backgroundColor[0])||'#ffffff'});
    items.push({name:(charts[i]&&charts[i].exportName)||('图表'+(i+1)), url:url});
  });
  if (!items.length){ toast('当前没有可导出的图表'); return; }
  if (canUseDirPicker()){
    window.showDirectoryPicker().then(function(dir){
      return items.reduce(function(pr,it){ return pr.then(function(){ return dir.getFileHandle(it.name+'.png',{create:true}).then(function(fh){return fh.createWritable();}).then(function(w){return w.write(chartBlob(it.url)).then(function(){return w.close();});}); }); }, Promise.resolve());
    }).then(function(){ toast('已保存 '+items.length+' 张图到所选文件夹'); })
      .catch(function(e){ if(e&&e.name==='AbortError'){toast('已取消导出');} else { fallbackDownloads(items); } });
  } else { fallbackDownloads(items); }
}
function fallbackDownloads(items){
  items.forEach(function(it,i){ setTimeout(function(){ var a=document.createElement('a'); a.href=it.url; a.download=it.name+'.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); }, i*350); });
  toast('已下载 '+items.length+' 张图到浏览器默认下载目录');
}
function canUsePicker(){
  try{
    if (window.top !== window.self) return false;
    return !!window.showSaveFilePicker && document.body.dataset.device !== 'mobile';
  }catch(e){ return false; }
}
function canUseDirPicker(){
  try{
    if (window.top !== window.self) return false;
    return !!window.showDirectoryPicker && document.body.dataset.device !== 'mobile';
  }catch(e){ return false; }
}
function downloadBlob(blob, fname){
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=fname;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){ try{ URL.revokeObjectURL(a.href); }catch(e){} }, 2000);
}
function exportData(){
  if (!currentExp) return;
  var obj={app:'labwb',exp:currentExp.id,name:currentExp.name,exportedAt:new Date().toISOString(),values:currentValues,settings:settings};
  var blob=new Blob([JSON.stringify(obj,null,1)],{type:'application/json'});
  var d=new Date(); var fname=currentExp.name+'-数据-'+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'.json';
  var file=new File([blob],fname,{type:'application/json'});
  var isMobile=(document.body.dataset.device==='mobile');
  if (isMobile && navigator.canShare && navigator.canShare({files:[file]})){
    navigator.share({files:[file],title:fname}).then(function(){toast('已保存到所选位置');},function(e){
      if (e && e.name==='AbortError'){ toast('已取消导出'); return; }
      downloadBlob(blob,fname); toast('已下载数据文件，请到浏览器下载目录查看');
    });
    return;
  }
  if (canUsePicker()){
    window.showSaveFilePicker({suggestedName:fname,types:[{description:'JSON',accept:{'application/json':['.json']}}]})
      .then(function(h){ return h.createWritable(); })
      .then(function(w){ return w.write(blob).then(function(){ return w.close(); }); })
      .then(function(){ toast('已导出数据文件'); })
      .catch(function(e){
        if (e && e.name==='AbortError'){ toast('已取消导出'); return; }
        downloadBlob(blob,fname);
        toast('当前环境不支持选择保存位置，已改为下载到浏览器下载目录');
      });
    return;
  }
  downloadBlob(blob,fname);
  toast('已下载数据文件到浏览器下载目录');
}
function importData(file){
  var r=new FileReader();
  r.onload=function(){
    try{
      var obj=JSON.parse(r.result);
      if (!obj || !obj.exp || obj.exp!==currentExp.id){ toast('这不是「'+currentExp.name+'」的数据文件'); return; }
      if (!obj.values || typeof obj.values!=='object'){ toast('文件内容不完整'); return; }
      currentValues=obj.values; demoFlag=false;
      renderForm(currentExp,currentValues); saveInputsSoon();
      toast('已导入数据，请核对后生成报告');
    }catch(e){ toast('读取失败：不是有效的数据文件'); }
  };
  r.readAsText(file);
}
function copyReportText(){
  if (!lastModel){ toast('请先生成报告'); return; }
  var lines = [lastModel.title, metaLine()]; if (demoFlag) lines.push('示例数据，仅供演示'); lines.push('');
  lastModel.sections.forEach(function(sec, si){
    lines.push(CN_NUM[si] + '、' + sec.title);
    if (sec.type === 'table'){
      if (sec.caption) lines.push(sec.caption);
      lines.push(sec.head.join(' | '));
      sec.rows.forEach(function(r){ lines.push(r.map(function(c){ return (c&&typeof c==='object')?c.t:c; }).join(' | ')); });
      if (sec.sumRow) lines.push(sec.sumRow.join(' | '));
      if (sec.note) lines.push(sec.note);
    } else if (sec.type === 'steps'){
      sec.items.forEach(function(it, ii){ lines.push('(' + (ii+1) + ') ' + it.title); it.lines.forEach(function(ln){ lines.push('  ' + (ln.k==='note'?mixedToPlain(pretty(ln.t)):latexToPlain(ln.t))); }); });
    } else if (sec.type === 'result'){
      sec.lines.forEach(function(ln){ lines.push(mixedToPlain(ln.t)); });
    } else if (sec.type === 'tables'){
      sec.items.forEach(function(tb){
        if (tb.caption) lines.push(tb.caption);
        lines.push(tb.head.join(' | '));
        tb.rows.forEach(function(r){ lines.push(r.map(function(c){ return (c&&typeof c==='object')?c.t:c; }).join(' | ')); });
        (tb.sumRows || (tb.sumRow?[tb.sumRow]:[])).forEach(function(sr){ lines.push(sr.join(' | ')); });
      });
    } else if (sec.type === 'charts'){
      sec.items.forEach(function(it){ lines.push('[图] ' + (it.caption || '')); });
    } else if (sec.type === 'text'){
      sec.paras.forEach(function(pg){ lines.push(mixedToPlain(pretty(pg))); });
    } else if (sec.type === 'qa'){
      sec.items.forEach(function(it, qi){ lines.push((qi+1)+'. '+mixedToPlain(pretty(it.q))); lines.push('答：'+mixedToPlain(pretty(it.a))); });
    } else if (sec.type === 'chart'){
      lines.push('[图] ' + (sec.caption || ''));
    }
    lines.push('');
  });
  var text = lines.join('\n');
  function done(){ toast('已复制纯文本报告'); }
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done, function(){ fallbackCopy(text); done(); });
  } else { fallbackCopy(text); done(); }
}
function fallbackCopy(text){
  var ta = document.createElement('textarea');
  ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); }catch(e){}
  document.body.removeChild(ta);
}
/* SECTION: form-renderer */
var currentExp = null, currentValues = null, demoFlag = true, saveTimer = null;
function defaultsFrom(exp){
  var v = {};
  exp.fields.forEach(function(f){
    if (f.type === 'table') v[f.key] = f.def.map(function(r){ return r.slice(); });
    else v[f.key] = f.def;
  });
  return v;
}
function renderForm(exp, values){
  var form = $('#exp-form'); form.innerHTML = '';
  var groups = [];
  exp.fields.forEach(function(f){ if (groups.indexOf(f.group) < 0) groups.push(f.group); });
  groups.forEach(function(g){
    var fs = h('fieldset','fieldset');
    fs.appendChild(h('legend','fs-title', g));
    var fields = exp.fields.filter(function(f){ return f.group === g; });
    var grid = h('div','field-grid');
    fields.forEach(function(f){
      if (f.type === 'table') return;
      var fd = h('div','field');
      var lab = h('label'); renderTexMixed(lab, pretty(f.label));
      if (f.unit){ lab.appendChild(h('span','unit','（' + f.unit + '）')); }
      fd.appendChild(lab);
      var inp;
      if (f.type === 'select'){
        inp = document.createElement('select');
        f.options.forEach(function(o){ var op = document.createElement('option'); op.value=o.v; op.textContent=o.l; inp.appendChild(op); });
        inp.value = values[f.key];
      } else {
        inp = document.createElement('input');
        inp.type = f.type === 'text' ? 'text' : 'number';
        if (f.type !== 'text') inp.step = 'any';
        inp.value = values[f.key] == null ? '' : values[f.key];
      }
      inp.dataset.key = f.key;
      fd.appendChild(inp);
      fd.appendChild(h('span','field-err'));
      if (f.hint){ var fh=h('span','field-hint'); renderTexMixed(fh, pretty(f.hint)); fd.appendChild(fh); }
      grid.appendChild(fd);
    });
    if (grid.childNodes.length) fs.appendChild(grid);
    fields.forEach(function(f){
      if (f.type !== 'table') return;
      var wrap = h('div');
      var tl=h('p','table-label'); renderTexMixed(tl, pretty(f.label)); wrap.appendChild(tl);
      if (f.hint) wrap.appendChild(h('p','fs-hint', f.hint));
      var scroll = h('div','table-scroll');
      var tb = h('table','data-table');
      var thead = h('thead'), tr = h('tr');
      tr.appendChild(h('th',null,'次序'));
      f.cols.forEach(function(c){ var th=h('th'); renderTexMixed(th, pretty(c.label + (c.unit?' / '+c.unit:''))); tr.appendChild(th); });
      thead.appendChild(tr); tb.appendChild(thead);
      var tbody = h('tbody');
      var rows = values[f.key] || [];
      rows.forEach(function(row, ri){
        var tr2 = h('tr');
        var rl = (f.rows && f.rows[ri]) ? f.rows[ri] : ('第' + (ri+1) + '行');
        tr2.appendChild(h('td','rowlab', rl));
        f.cols.forEach(function(c, ci){
          var td = h('td');
          var inp = document.createElement('input');
          inp.type='number'; inp.step='any';
          inp.value = row[ci] == null ? '' : row[ci];
          inp.dataset.tkey = f.key; inp.dataset.r = ri; inp.dataset.c = ci;
          td.appendChild(inp); tr2.appendChild(td);
        });
        tbody.appendChild(tr2);
      });
      tb.appendChild(tbody); scroll.appendChild(tb); wrap.appendChild(scroll);
      if (f.dynamic){
        var ra = h('div','row-actions');
        var bAdd = h('button','btn secondary small','＋ 添加一行'); bAdd.type='button';
        bAdd.addEventListener('click', function(){
          currentValues[f.key].push(f.cols.map(function(){ return ''; }));
          renderForm(currentExp, currentValues); saveInputsSoon();
        });
        var bDel = h('button','btn ghost danger small','－ 删除末行'); bDel.type='button';
        bDel.addEventListener('click', function(){
          if (currentValues[f.key].length > 1){ currentValues[f.key].pop(); renderForm(currentExp, currentValues); saveInputsSoon(); }
        });
        ra.appendChild(bAdd); ra.appendChild(bDel);
        if (currentExp.id === 'franck' && f.key === 'peaks'){
          var bPeak = h('button','btn secondary small','从曲线自动找峰'); bPeak.type='button';
          bPeak.addEventListener('click', autoPeaks);
          ra.appendChild(bPeak);
        }
        wrap.appendChild(ra);
      }
      fs.appendChild(wrap);
    });
    form.appendChild(fs);
  });
}
function autoPeaks(){
  var rows = currentValues.curve || [];
  var pts = rows.map(function(r){ return [parseFloat(r[0]), parseFloat(r[1])]; }).filter(function(p){ return isFinite(p[0]) && isFinite(p[1]); });
  if (pts.length < 5){ toast('曲线数据不足，请先填写 I–U 数据'); return; }
  var ys = pts.map(function(p){ return p[1]; });
  var ymax = Math.max.apply(null, ys), ymin = Math.min.apply(null, ys);
  var thr = (ymax - ymin) * 0.08;
  var peaks = [];
  for (var i = 1; i < pts.length-1; i++){
    if (pts[i][1] > pts[i-1][1] && pts[i][1] >= pts[i+1][1]){
      var lo = Math.min(pts[Math.max(0,i-2)][1], pts[Math.min(pts.length-1,i+2)][1]);
      if (pts[i][1] - lo > thr){
        if (!peaks.length || pts[i][0] - peaks[peaks.length-1] >= 2) peaks.push(pts[i][0]);
      }
    }
  }
  if (peaks.length < 4){ toast('找到的峰不足 4 个，请检查曲线数据或手动填写峰电压'); return; }
  currentValues.peaks = peaks.map(function(u){ return [u]; });
  demoFlag = false;
  renderForm(currentExp, currentValues); saveInputsSoon();
  toast('自动找到 ' + peaks.length + ' 个峰，已填入峰值表（请核对）');
}
function readInputs(exp){
  var form = $('#exp-form'), ok = true, v = {};
  exp.fields.forEach(function(f){
    if (f.type === 'table'){
      var inputs = form.querySelectorAll('input[data-tkey="' + f.key + '"]');
      var byRow = {}, elRow = {};
      inputs.forEach(function(inp){
        var ri = +inp.dataset.r, ci = +inp.dataset.c;
        if (!byRow[ri]){ byRow[ri] = []; elRow[ri] = []; }
        var raw = inp.value.trim();
        byRow[ri][ci] = raw === '' ? NaN : parseFloat(raw);
        elRow[ri][ci] = inp;
      });
      var rows = [];
      Object.keys(byRow).sort(function(a,b){ return a-b; }).forEach(function(k){
        var row = byRow[k], els = elRow[k];
        if (f.optional && row.every(function(c){ return !isFinite(c); })){
          els.forEach(function(e){ if (e) e.classList.remove('err'); });
          return;
        }
        row.forEach(function(val, ci){
          var bad = !isFinite(val) || (f.min != null && val < f.min) || (f.max != null && val > f.max);
          if (els[ci]) els[ci].classList.toggle('err', bad);
          if (bad) ok = false;
        });
        rows.push(row);
      });
      v[f.key] = rows;
    } else {
      var inp = form.querySelector('[data-key="' + f.key + '"]');
      if (!inp) return;
      inp.classList.remove('err');
      var errEl = inp.parentNode.querySelector('.field-err');
      if (f.type === 'select' || f.type === 'text'){
        v[f.key] = inp.value;
        if (f.type === 'text' && f.required && !inp.value.trim()){ inp.classList.add('err'); if (errEl) errEl.textContent = '必填'; ok = false; }
        else if (errEl && errEl.textContent === '必填') errEl.textContent = '';
      } else {
        var raw = inp.value.trim();
        var val = raw === '' ? NaN : parseFloat(raw);
        var bad = !isFinite(val) || (f.min != null && val < f.min) || (f.max != null && val > f.max);
        inp.classList.toggle('err', bad);
        if (errEl) errEl.textContent = bad ? (raw === '' ? '请填写数值' : '数值超出范围') : '';
        if (bad) ok = false;
        v[f.key] = val;
      }
    }
  });
  if (!ok){ toast('有数据未填写或超出范围，请检查红色标记处'); return null; }
  return v;
}
function saveInputsSoon(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function(){
    if (currentExp) store.set('labwb.inputs.' + currentExp.id, currentValues);
  }, 400);
}
/* SECTION: views & routing */
function showView(name){
  $('#view-home').hidden = name !== 'home';
  $('#view-exp').hidden = name !== 'exp';
  $('#view-guide').hidden = name !== 'guide';
  document.querySelectorAll('.nav-links a').forEach(function(a){
    a.classList.toggle('active', a.dataset.nav === name || (name === 'exp' && a.dataset.nav === 'home'));
  });
  if (name !== 'exp') disposeCharts();
  window.scrollTo({top:0});
}
function renderHome(){
  var stats = $('#stats-strip'); stats.innerHTML = '';
  [[String(EXPERIMENTS.length),'实验与工具'],['8','门必做实验'],['0','需要服务器'],['100%','本地计算']].forEach(function(s){
    var d = h('div','stat'); d.appendChild(h('b',null,s[0])); d.appendChild(h('span',null,s[1])); stats.appendChild(d);
  });
  var chips = $('#cat-chips'); chips.innerHTML = '';
  CATS.forEach(function(c){
    var b = h('button','chip' + (c===homeCat?' active':''), c); b.type='button';
    b.addEventListener('click', function(){ homeCat = c; renderHome(); });
    chips.appendChild(b);
  });
  renderCards();
}
var homeCat = '全部', homeQuery = '';
function renderCards(){
  var grid = $('#card-grid'); grid.innerHTML = '';
  var list = EXPERIMENTS.filter(function(e){
    var okCat = homeCat === '全部' || e.cat === homeCat;
    var q = homeQuery.toLowerCase();
    var okQ = !q || (e.name + e.desc + e.tags.join('') + e.cat).toLowerCase().indexOf(q) >= 0;
    return okCat && okQ;
  });
  $('#empty-tip').hidden = list.length > 0;
  list.forEach(function(e, i){
    var card = h('article','exp-card cat-' + e.cat);
    card.style.animationDelay = (i*0.05) + 's';
    card.dataset.id = e.id;
    var ic = h('div','card-icon'); ic.innerHTML = ICONS[e.icon] || ICONS.fit;
    card.appendChild(ic);
    card.appendChild(h('h3',null,e.name));
    var cd=h('p','card-desc'); renderTexMixed(cd, pretty(e.desc)); card.appendChild(cd);
    var tags = h('div','card-tags');
    tags.appendChild(h('span',null,e.cat));
    e.tags.slice(0,3).forEach(function(t){ tags.appendChild(h('span',null,t)); });
    var cs=CALIB[e.id];
    tags.appendChild(h('span','calib '+(cs==='warn'?'warn':cs==='tool'?'tool':'ok'), cs==='warn'?'未校正，仅参考':cs==='tool'?'通用工具':'已按报告书校准'));
    card.appendChild(tags);
    card.appendChild(h('div','card-go','开始处理 →'));
    card.addEventListener('click', function(){ location.hash = '#/exp/' + e.id; });
    grid.appendChild(card);
  });
}
function openExp(id){
  var exp = null;
  for (var i=0;i<EXPERIMENTS.length;i++) if (EXPERIMENTS[i].id === id) exp = EXPERIMENTS[i];
  if (!exp){ location.hash = '#/'; return; }
  currentExp = exp;
  var saved = store.get('labwb.inputs.' + id, null);
  var defs = defaultsFrom(exp);
  if (saved){
    currentValues = {};
    Object.keys(defs).forEach(function(k){ currentValues[k] = (saved[k] !== undefined && saved[k] !== null) ? saved[k] : defs[k]; });
  } else { currentValues = defs; }
  demoFlag = !saved && !exp.blankStart;
  $('#exp-icon').innerHTML = ICONS[exp.icon] || ICONS.fit;
  $('#exp-name').textContent = exp.name;
  var tags = $('#exp-tags'); tags.innerHTML = '';
  tags.appendChild(h('span',null,'实验室 ' + exp.room));
  tags.appendChild(h('span',null,exp.cat));
  exp.tags.forEach(function(t){ tags.appendChild(h('span',null,t)); });
  var pr = $('#exp-principle'); pr.innerHTML = '';
  exp.principle.split('。').forEach(function(s){ if (s.trim()){ var p = h('p'); renderTexMixed(p, s + '。'); pr.appendChild(p); } });
  renderForm(exp, currentValues);
  $('#report').hidden = true; lastModel = null; disposeCharts();
  showView('exp');
}
function runCompute(pushHistory){
  if (!currentExp) return;
  var v = readInputs(currentExp);
  if (!v) return;
  if (currentExp.id === 'franck'){
    if (!v.peaks || v.peaks.length < 4){ toast('峰值至少需要 4 个才能逐差，请补充或点"自动找峰"'); return; }
    if (!v.curve || v.curve.length < 5){ toast('请先填写 I–U 曲线数据'); return; }
  }
  if (currentExp.id === 'fit' && v.data.length < 3){ toast('拟合至少需要 3 组数据'); return; }
  if (currentExp.id === 'shengsu'){
    if (!v.L || v.L.length < 6){ toast('相位法需至少 6 个位置才能逐差（i+5），请补充数据'); return; }
    if (v.Ls && v.Ls.length > 0 && v.Ls.length < 6){ toast('驻波法为选做；若填写则需至少 6 个位置，或清空跳过'); return; }
    if (!v.tof || v.tof.length < 2){ toast('时差法至少需要 2 组 L、t 数据才能拟合'); return; }
  }
  if (!currentExp.blankStart) currentValues = v;
  saveInputsSoon();
  var model;
  try { model = currentExp.compute(v); }
  catch(e){ toast('计算出错：' + e.message); return; }
  renderReport(model, demoFlag);
  if (pushHistory){
    histRecords.unshift({id: Date.now(), expId: currentExp.id, name: currentExp.name, time: new Date().toLocaleString('zh-CN', {hour12:false}), values: JSON.parse(JSON.stringify(currentExp.blankStart ? currentValues : v)), settings: JSON.parse(JSON.stringify(settings)), summary: model.summary, demo: demoFlag});
    if (histRecords.length > 30) histRecords.length = 30;
    saveHistory(); renderHistory();
  }
  setTimeout(function(){ $('#report').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}); }, 60);
}
/* SECTION: history */
function renderHistory(){
  var list = $('#history-list'); list.innerHTML = '';
  if (!histRecords.length){ list.appendChild(h('div','drawer-empty','暂无处理记录。生成一次报告后会自动保存在这里。')); return; }
  histRecords.forEach(function(rec){
    var it = h('div','hist-item');
    var top = h('div','hi-top');
    top.appendChild(h('span','hi-name',rec.name));
    top.appendChild(h('span','hi-time',rec.time));
    it.appendChild(top);
    it.appendChild(h('div','hi-sum',rec.summary + (rec.demo?'（示例）':'')));
    var ac = h('div','hi-actions');
    var bR = h('button','btn secondary small','恢复'); bR.type='button';
    bR.addEventListener('click', function(){
      closeDrawer();
      settings = JSON.parse(JSON.stringify(rec.settings)); saveSettings(); syncSettingsUI();
      location.hash = '#/exp/' + rec.expId;
      setTimeout(function(){
        currentValues = JSON.parse(JSON.stringify(rec.values)); demoFlag = !!rec.demo;
        renderForm(currentExp, currentValues);
        runCompute(false);
      }, 60);
    });
    var bD = h('button','btn ghost danger small','删除'); bD.type='button';
    bD.addEventListener('click', function(){
      var idx = histRecords.indexOf(rec);
      histRecords.splice(idx,1); saveHistory(); renderHistory();
      toast('已删除该记录', {label:'撤销', fn:function(){ histRecords.splice(idx,0,rec); saveHistory(); renderHistory(); }});
    });
    ac.appendChild(bR); ac.appendChild(bD);
    it.appendChild(ac);
    list.appendChild(it);
  });
}
function openDrawer(){ renderHistory(); $('#drawer').classList.add('open'); $('#scrim').classList.add('open'); }
function closeDrawer(){ $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); }
/* SECTION: settings & init */
function applyFSize(){ document.body.dataset.fsize = settings.fsize || 'std'; }
function syncSettingsUI(){
  $('#set-P').value = settings.P;
  $('#set-k').value = String(settings.k);
  $('#set-ud').value = String(settings.uDigits);
  $('#set-t').checked = !!settings.tCorr;
  $('#set-fs').value = settings.fsize || 'std';
  applyFSize();
}
function renderGuideMath(){
  document.querySelectorAll('#view-guide .formula').forEach(function(el){
    if (el.dataset.texDone) return;
    var src = el.getAttribute('data-tex') || el.textContent;
    renderTexMixed(el, src);
    el.dataset.texDone = '1';
  });
}
function route(){
  var hash = location.hash || '#/';
  if (hash.indexOf('#/exp/') === 0){ openExp(hash.slice(6)); }
  else if (hash === '#/guide'){ showView('guide'); renderGuideMath(); }
  else { showView('home'); renderHome(); }
}
function init(){
  syncSettingsUI(); updateHistBadge();
  $('#btn-history').addEventListener('click', openDrawer);
  $('#drawer-close').addEventListener('click', closeDrawer);
  $('#scrim').addEventListener('click', closeDrawer);
  $('#btn-clear-history').addEventListener('click', function(){
    if (!histRecords.length){ toast('没有可清空的历史'); return; }
    var backup = histRecords.slice();
    histRecords = []; saveHistory(); renderHistory();
    toast('已清空全部历史', {label:'撤销', fn:function(){ histRecords = backup; saveHistory(); renderHistory(); }});
  });
  $('#btn-back').addEventListener('click', function(){ location.hash = '#/'; });
  $('#btn-sample').addEventListener('click', function(){
    if (!currentExp) return;
    currentValues = currentExp.example ? currentExp.example() : defaultsFrom(currentExp); demoFlag = true;
    renderForm(currentExp, currentValues); saveInputsSoon();
    toast('已载入示例数据（仅演示输入格式，请勿抄用结果）');
  });
  $('#btn-clear').addEventListener('click', function(){
    if (!currentExp) return;
    var previousDemo = demoFlag; var backup = JSON.parse(JSON.stringify(currentValues));
    var v = {};
    currentExp.fields.forEach(function(f){
      if (f.type === 'table') v[f.key] = (currentValues[f.key]||[]).map(function(r){ return r.map(function(){ return ''; }); });
      else v[f.key] = '';
    });
    currentValues = currentExp.blankStart ? defaultsFrom(currentExp) : v; demoFlag = false;
    renderForm(currentExp, currentValues); saveInputsSoon();
    toast('已清空输入', {label:'撤销', fn:function(){ currentValues = backup; demoFlag = previousDemo; renderForm(currentExp, currentValues); saveInputsSoon(); }});
  });
  buildMetaCard();

  $('#btn-run').addEventListener('click', function(){ runCompute(true); });
  $('#exp-form').addEventListener('input', function(e){
    var inp = e.target;
    inp.classList.remove('err');
    demoFlag = false;
    if (inp.dataset.tkey){
      var ri = +inp.dataset.r, ci = +inp.dataset.c;
      if (currentValues[inp.dataset.tkey] && currentValues[inp.dataset.tkey][ri]) currentValues[inp.dataset.tkey][ri][ci] = inp.value;
    } else if (inp.dataset.key){
      currentValues[inp.dataset.key] = inp.value;
      if (currentExp && currentExp.id === 'shengsu' && inp.dataset.key === 'temp'){
        var pv = psLookup(parseFloat(inp.value));
        if (pv != null){
          currentValues.ps = String(pv);
          var pi = $('#exp-form').querySelector('[data-key="ps"]');
          if (pi) pi.value = pv;
        }
      }
    }
    saveInputsSoon();
  });
  ['set-P','set-k','set-ud','set-t'].forEach(function(id){
    $('#' + id).addEventListener('change', function(){
      settings.P = $('#set-P').value;
      settings.k = parseInt($('#set-k').value, 10);
      settings.uDigits = parseInt($('#set-ud').value, 10);
      settings.tCorr = $('#set-t').checked;
      saveSettings();
      if (currentExp) LabUX.invalidate();
    });
  });
  $('#set-fs').addEventListener('change', function(){ settings.fsize = this.value; saveSettings(); applyFSize(); });
  $('#search-input').addEventListener('input', function(e){ homeQuery = e.target.value.trim(); renderCards(); });
  window.addEventListener('hashchange', route);
  window.addEventListener('resize', function(){ chartInstances.forEach(function(c){ try{ c.resize(); }catch(e){} }); });
  route();
}
document.addEventListener('DOMContentLoaded', init);
