/*!
 * 文章目录：按视口宽度决定初始折叠状态。
 *
 * 宽屏目录浮在正文右侧留白里，始终展开。
 * 窄屏目录落到标题下方，21 条就有 584px 高，正文起点被推到 909px，
 * 超出 750px 视口 —— 首屏一个字正文都看不到，所以默认收起。
 *
 * 必须用 JS：<details> 收起时内容是 display: none，纯 CSS 无法在不带 open
 * 的前提下让它可交互展开。HTML 里写死了 open，无 JS 时目录仍然可见。
 */
(function () {
  'use strict';

  // 与 design.styl 里的 @media (max-width: 1260px) 保持一致
  var NARROW = window.matchMedia('(max-width: 1260px)');

  var toc = document.querySelector('details.post-toc');
  if (!toc) return;

  function sync() {
    if (NARROW.matches) {
      toc.removeAttribute('open');
    } else {
      toc.setAttribute('open', '');
    }
  }

  // 只在跨越断点时同步一次，不监听 toggle：<details> 的 toggle 是异步派发的，
  // 靠它区分「脚本改的」和「用户点的」并不可靠。断点没变时用户手动
  // 展开/收起的状态不会被脚本覆盖。
  sync();
  NARROW.addEventListener('change', sync);
})();
