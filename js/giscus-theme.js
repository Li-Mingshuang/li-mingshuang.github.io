/*!
 * 留言区主题跟随页面明暗。
 *
 * giscus 在自己的 iframe 里渲染，读不到宿主页面的 CSS 变量，
 * 所以主题得从外面告诉它：暗色一份 CSS、浅色一份 CSS。
 * 切换后用 postMessage 通知 iframe 换样式表，不用重新加载评论区
 * （重载会把正在写的评论冲掉）。
 *
 * 首屏主题由 giscus.ejs 直接写进 data-theme —— 那时脚本还没加载，
 * 页面还没绘制。等这里跑起来再按 data-theme 校准一次，
 * 覆盖「用户手动选过明暗」与「系统默认」不一致的情况。
 */
(function () {
  'use strict';

  var BASE = (function () {
    var s = document.querySelector('script[src*="giscus.app/client.js"]');
    // 两份主题 CSS 同在一个目录，砍掉文件名就是前缀
    var t = s ? s.getAttribute('data-theme') : '';
    return /^https?:\/\//.test(t) ? t.replace(/\/[^/]+$/, '') : 'https://li-mingshuang.github.io/css';
  })();

  function url() {
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    return BASE + (light ? '/giscus-theme-light.css' : '/giscus-theme.css');
  }

  function frame() {
    return document.querySelector('iframe.giscus-frame');
  }

  function send(theme) {
    var f = frame();
    if (!f || !f.contentWindow) return;
    f.contentWindow.postMessage({ giscus: { setConfig: { theme: theme } } }, 'https://giscus.app');
  }

  function sync() {
    var theme = url();
    // 脚本标签改掉，iframe 若还没建好就按新值初始化
    var s = document.querySelector('script[src*="giscus.app/client.js"]');
    if (s) s.setAttribute('data-theme', theme);
    send(theme);
  }

  // iframe 是 client.js 异步建的。建好不等于 widget 已经能收消息，
  // 所以装好后再隔几拍补发几次，覆盖它还在加载的情况。
  var tries = 0;
  var timer = setInterval(function () {
    if (++tries > 40) { clearInterval(timer); return; }
    if (!frame()) return;
    sync();
    if (tries > 12) clearInterval(timer);
  }, 250);

  // theme-toggle.js 切换时会派发这个事件
  window.addEventListener('themechange', sync);
})();
