/**
 * 窄屏导航：点汉堡图标展开/收起导航项。
 *
 * 主题原版还带着文章页汉堡面板（#menu / #footer-post / #menu-icon）那套
 * 滚动显隐逻辑 —— 那两个 partial 已经随「目录进侧栏、上下篇进文末」的重构
 * 一起删掉了，这里只留顶部导航这一处真正在用的行为。
 */
if (!!$.prototype.justifiedGallery) {
  $(".article-gallery").justifiedGallery({
    rowHeight: 140,
    margins: 4,
    lastRow: "justify"
  });
}

$(document).ready(function () {
  $("#header > #nav > ul > .icon").click(function () {
    $("#header > #nav > ul").toggleClass("responsive");
  });
});
