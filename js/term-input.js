/*!
 * 首页终端：真实的命令行输入。
 *
 * 原来那一行只是 CSS 画出来的闪烁光标，敲不了字。这里换成真 <input>：
 * 原生光标用 caret-color 隐藏，另放一个方块光标按文本宽度定位 ——
 * 保住终端的块状光标观感，同时支持中文输入法与真实输入。
 *
 * 数据直接读 hexo-generator-search 生成的 search.xml（标题、正文、标签），
 * 不额外往页面里塞 JSON，首页体积不变。
 */
(function () {
  'use strict';

  var line = document.querySelector('.term-input-line');
  var form = document.querySelector('.term-form');
  var input = document.getElementById('term-input');
  var mirror = document.querySelector('.term-mirror');
  var caret = document.querySelector('.term-caret');
  var out = document.getElementById('term-console');
  if (!form || !input || !out) return;

  var index = null;
  var loading = null;
  var history = [];
  var histPos = -1;

  // ── 光标：跟随插入点 ────────────────────────────────
  function placeCaret() {
    if (!mirror || !caret) return;
    var pos = input.selectionStart;
    if (typeof pos !== 'number') pos = input.value.length;
    mirror.textContent = input.value.slice(0, pos);
    caret.style.left = mirror.offsetWidth + 'px';
  }

  ['input', 'keyup', 'click', 'select', 'focus'].forEach(function (ev) {
    input.addEventListener(ev, placeCaret);
  });
  input.addEventListener('focus', function () {
    if (line) line.classList.add('is-focus');
    placeCaret();
  });
  input.addEventListener('blur', function () {
    if (line) line.classList.remove('is-focus');
    placeCaret();
  });

  // ── 输出 ────────────────────────────────────────────
  function row(cls) {
    var div = document.createElement('div');
    div.className = 'term-entry' + (cls ? ' ' + cls : '');
    out.appendChild(div);
    return div;
  }

  function echo(cmd) {
    var div = row('term-echo');
    var p = document.createElement('span');
    p.className = 'term-prompt';
    p.textContent = '$';
    div.appendChild(p);
    div.appendChild(document.createTextNode(' ' + cmd));
  }

  function link(href, text) {
    var a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    return a;
  }

  function error(msg) {
    row('term-err').textContent = msg;
  }

  // ── 数据 ────────────────────────────────────────────
  function stripHtml(html) {
    return html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      // search.xml 里的正文是「HTML 实体编码过的 HTML」，只解一层会残留
      // &#x2F; 之类的东西（实测出现过 "方法论 &#x2F; 理论依据"）。
      // 用 textarea 交给浏览器一次性解干净，比手写实体表可靠。
      .replace(/&[#\w]+;/g, function (ent) {
        return decode(ent);
      })
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n')
      .trim();
  }

  var decoder = null;
  function decode(ent) {
    if (!decoder) decoder = document.createElement('textarea');
    decoder.innerHTML = ent;
    return decoder.value;
  }

  function childText(el, tag) {
    var found = el.getElementsByTagName(tag)[0];
    return found ? found.textContent.trim() : '';
  }

  function load() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    loading = fetch('search.xml')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (xml) {
        var doc = new DOMParser().parseFromString(xml, 'text/xml');
        var entries = doc.getElementsByTagName('entry');
        var items = [];
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i];
          var linkEl = e.getElementsByTagName('link')[0];
          var tags = [];
          var tagEls = e.getElementsByTagName('tag');
          for (var j = 0; j < tagEls.length; j++) {
            var name = tagEls[j].textContent.trim();
            if (name) tags.push(name);
          }
          items.push({
            title: childText(e, 'title'),
            url: linkEl ? linkEl.getAttribute('href') : '',
            content: stripHtml(childText(e, 'content')),
            tags: tags
          });
        }
        index = items;
        return index;
      });
    return loading;
  }

  // ── 命令 ────────────────────────────────────────────
  var ROUTES = {
    home: '/',
    '~': '/',
    about: '/about/',
    writing: '/archives/',
    archives: '/archives/',
    posts: '/archives/',
    search: '/search/',
    tags: '/tags/',
    guestbook: '/guestbook/'
  };

  var HELP = [
    ['help', '列出可用命令'],
    ['ls', '最近的文章'],
    ['ls tags', '全部标签与篇数'],
    ['cd <dir>', '跳转：home / about / writing / search / tags / guestbook'],
    ['grep <关键词>', '全文检索'],
    ['guestbook', '打开留言板'],
    ['theme', '切换明暗'],
    ['clear', '清空输出']
  ];

  function cmdHelp() {
    var div = row();
    HELP.forEach(function (pair) {
      var l = document.createElement('div');
      var k = document.createElement('span');
      k.className = 'term-key';
      k.textContent = pair[0];
      l.appendChild(k);
      l.appendChild(document.createTextNode(pair[1]));
      div.appendChild(l);
    });
  }

  function cmdLs(arg) {
    return load().then(function (items) {
      if (arg === 'tags') {
        var counts = {};
        items.forEach(function (it) {
          it.tags.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
        });
        var names = Object.keys(counts).sort(function (a, b) {
          return counts[b] - counts[a] || a.localeCompare(b);
        });
        if (!names.length) { row().textContent = '(无标签)'; return; }
        var div = row();
        names.forEach(function (n, i) {
          if (i) div.appendChild(document.createTextNode('  '));
          div.appendChild(link('/tags/' + encodeURIComponent(n) + '/', n));
          var c = document.createElement('span');
          c.className = 'term-dim';
          c.textContent = ' ' + counts[n];
          div.appendChild(c);
        });
        return;
      }
      var div2 = row();
      items.slice(0, 10).forEach(function (it) {
        var l = document.createElement('div');
        l.appendChild(link(it.url, it.title || '(无标题)'));
        div2.appendChild(l);
      });
      var more = row('term-dim');
      more.appendChild(document.createTextNode('共 ' + items.length + ' 篇，'));
      more.appendChild(link('/archives/', '查看全部'));
    });
  }

  function cmdCd(arg) {
    if (!arg) { location.href = '/'; return; }
    if (arg === '..' || arg === '-' || arg === '~') { location.href = '/'; return; }
    var key = arg.replace(/^[./]+/, '').replace(/\/+$/, '').toLowerCase();
    if (ROUTES[key]) { location.href = ROUTES[key]; return; }
    error('cd: 没有那个目录: ' + arg + '（输入 help 查看可跳转的目录）');
  }

  function snippet(text, kw) {
    var at = text.toLowerCase().indexOf(kw.toLowerCase());
    if (at < 0) return '';
    var start = Math.max(0, at - 24);
    var end = Math.min(text.length, at + kw.length + 56);
    return (start ? '…' : '') + text.slice(start, end).replace(/\s+/g, ' ').trim() + (end < text.length ? '…' : '');
  }

  function cmdGrep(arg) {
    if (!arg) { error('grep: 用法 grep <关键词>'); return; }
    return load().then(function (items) {
      var kw = arg.toLowerCase();
      var hits = [];
      items.forEach(function (it) {
        var inTitle = it.title.toLowerCase().indexOf(kw) >= 0;
        var inBody = it.content.toLowerCase().indexOf(kw) >= 0;
        var inTags = it.tags.some(function (t) { return t.toLowerCase().indexOf(kw) >= 0; });
        if (inTitle || inBody || inTags) hits.push({ it: it, weight: inTitle ? 2 : 1 });
      });
      if (!hits.length) { row('term-dim').textContent = '(无匹配)'; return; }
      hits.sort(function (a, b) { return b.weight - a.weight; });
      hits.slice(0, 8).forEach(function (h) {
        var div = row();
        div.appendChild(link(h.it.url, h.it.title || '(无标题)'));
        var sn = snippet(h.it.content, arg);
        if (sn) {
          var p = document.createElement('div');
          p.className = 'term-dim';
          p.textContent = sn;
          div.appendChild(p);
        }
      });
      if (hits.length > 8) {
        row('term-dim').textContent = '… 另有 ' + (hits.length - 8) + ' 条未显示';
      }
    });
  }

  function cmdTheme() {
    var btn = document.getElementById('theme-toggle');
    if (!btn) { error('theme: 切换按钮不存在'); return; }
    btn.click();
    var label = document.querySelector('[data-theme-label]');
    row('term-dim').textContent = 'theme = ' + (label ? label.textContent : '?');
  }

  // 留言板：先给一行提示再跳，让人知道要发生什么
  function cmdGuestbook() {
    row('term-dim').textContent = 'opening guestbook …';
    setTimeout(function () { location.href = ROUTES.guestbook; }, 350);
  }

  var CMDS = {
    help: cmdHelp,
    ls: cmdLs,
    cd: cmdCd,
    grep: cmdGrep,
    guestbook: cmdGuestbook,
    theme: cmdTheme,
    clear: function () { out.innerHTML = ''; }
  };

  function run(raw) {
    var cmd = raw.trim();
    echo(cmd);
    if (!cmd) return;
    history.push(cmd);
    histPos = history.length;
    var parts = cmd.split(/\s+/);
    var name = parts[0].toLowerCase();
    var arg = parts.slice(1).join(' ');
    var fn = CMDS[name];
    if (!fn) {
      error('未找到命令: ' + parts[0] + '（输入 help 查看可用命令）');
      return;
    }
    var res;
    try { res = fn(arg); } catch (e) { error(name + ': ' + e.message); return; }
    if (res && typeof res.then === 'function') {
      res.catch(function (e) { error(name + ': 读取索引失败（' + e.message + '）'); });
    }
  }

  // ── 提交与历史 ──────────────────────────────────────
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = input.value;
    input.value = '';
    placeCaret();
    run(v);
  });

  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      histPos = Math.max(0, histPos - 1);
      input.value = history[histPos] || '';
      placeCaret();
    } else if (e.key === 'ArrowDown') {
      if (!history.length) return;
      e.preventDefault();
      histPos = Math.min(history.length, histPos + 1);
      input.value = history[histPos] || '';
      placeCaret();
    } else if (e.key === 'Escape') {
      input.value = '';
      placeCaret();
    } else if (e.key === 'Tab') {
      var v = input.value.trim().toLowerCase();
      if (!v || v.indexOf(' ') >= 0) return;
      e.preventDefault();
      var hit = Object.keys(CMDS).filter(function (k) { return k.indexOf(v) === 0; });
      if (hit.length === 1) { input.value = hit[0] + ' '; placeCaret(); }
    }
  });

  placeCaret();
})();
