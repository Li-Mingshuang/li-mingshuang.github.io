/*!
 * 明暗主题切换
 * 状态存 localStorage；未手动选过则跟随系统 prefers-color-scheme。
 * 切换时派发 themechange 事件，让 Canvas 之类读不到 CSS 变量的部件同步。
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'theme';

  function current() {
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var label = document.querySelector('[data-theme-label]');
    if (label) label.textContent = theme;
    // Canvas 粒子颜色无法走 CSS 变量，用事件通知
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
  }

  function bind() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (e) {}
      apply(next);
    });
    apply(current());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }

  // 未手动选过时，跟随系统切换
  var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)');
  if (mq) {
    var onChange = function (e) {
      var saved = null;
      try { saved = localStorage.getItem(KEY); } catch (err) {}
      if (saved === 'light' || saved === 'dark') return;
      apply(e.matches ? 'light' : 'dark');
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
})();
