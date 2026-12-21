/*!
 * 正文字号档位：14 / 16 / 18px 循环。
 *
 * 只缩放阅读内容（正文、标题、表格、代码块、文章列表），标题栏、导航、
 * 元信息、目录、页脚这些框架不动 —— 它们要么是固定宽度的侧栏（放大只会
 * 折行更碎），要么是坐标性质的界面元素。
 *
 * 状态存 localStorage；首屏的值由 head.ejs 的内联脚本先定好，这里只负责切换。
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'font';
  var SIZES = ['14', '16', '18'];

  function current() {
    var v = root.getAttribute('data-font');
    return SIZES.indexOf(v) >= 0 ? v : '14';
  }

  function apply(size) {
    root.setAttribute('data-font', size);
    var label = document.querySelector('[data-font-label]');
    if (label) label.textContent = size;
  }

  function bind() {
    var btn = document.getElementById('font-toggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = SIZES[(SIZES.indexOf(current()) + 1) % SIZES.length];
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
})();
