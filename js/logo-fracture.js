/*!
 * logo 数字裂变
 * 思路：把 logo 拆成像素粒子，静止时是纯单色磷光绿剪影；
 *       触发「裂变」时，粒子按扫描线错位、漂移并逐个熄灭，
 *       随后从噪声中收敛。收敛的一瞬粒子露出插画原色
 *       （粉花盆、青绿茎叶），随即褪回单色 —— 复古电视信号里
 *       那种「闪一下就恢复正常」的质感。全部 Canvas 2D 逐像素绘制。
 */
(function () {
  'use strict';

  var DATA = window.__LOGO_PIXELS__;
  if (!DATA || !document.getElementById('logo-canvas')) return;

  // 尊重系统的「减少动态效果」偏好
  var reduce = window.matchMedia &&
               window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.getElementById('logo-canvas');
  var ctx = canvas.getContext('2d');

  // 粒子颜色读 CSS 变量，主题切换后重新取色
  function readInk() {
    var v = getComputedStyle(document.documentElement)
              .getPropertyValue('--g-hi').trim();
    var m = /^#([0-9a-f]{6})$/i.exec(v);
    if (!m) return [138, 255, 176];
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  var INK = readInk();
  var IS_LIGHT = false;

  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var l = (mx + mn) / 2, h = 0, s = 0;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }

  function hsl2rgb(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function f(t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    return [
      Math.round(f(h + 1 / 3) * 255),
      Math.round(f(h) * 255),
      Math.round(f(h - 1 / 3) * 255)
    ];
  }

  // 原色调校：让插画色在两种底色上都能看清，同时保留色相。
  //  - 彩色像素：在 HSL 空间只动亮度，色相与饱和度原样保留
  //    （直接向白混会把粉色冲淡成灰粉）
  //  - 近白像素（花盆白底）：暗底上会变成刺眼白斑，
  //    压成低饱和的暗色；浅底上则与纸面同色，压成极淡墨色
  function tune(rgb, light) {
    var nearWhite = Math.min(rgb[0], rgb[1], rgb[2]) > 225;
    if (nearWhite) {
      var kk = light ? 0.12 : 0.20;
      return [
        Math.round(rgb[0] + (INK[0] * 0.5 - rgb[0]) * kk),
        Math.round(rgb[1] + (INK[1] * 0.5 - rgb[1]) * kk),
        Math.round(rgb[2] + (INK[2] * 0.5 - rgb[2]) * kk)
      ];
    }
    var hsl = rgb2hsl(rgb[0], rgb[1], rgb[2]);
    if (light) {
      // 浅底：只压亮度，色相饱和度不动
      return hsl2rgb(hsl[0], hsl[1], Math.min(hsl[2], 0.45));
    }
    // 暗底：亮度压到 0.46 并小幅补饱和度，避免在黑底上发白。
    // 原图是画在白纸上的，茎叶本身很浅，直接搬上黑底会像褪色。
    // 饱和度补偿要克制 —— 补过头会变回荧光绿，和单色状态分不出区别。
    var l = Math.min(hsl[2], 0.46);
    var s = Math.min(1, hsl[1] * 1.12 + 0.03);
    return hsl2rgb(hsl[0], s, l);
  }

  function retune() {
    for (var i = 0; i < P.length; i++) {
      P[i].true = tune(P[i].raw, IS_LIGHT);
    }
  }

  // 网格尺寸：粒子数 = w * h
  var GW = DATA.w, GH = DATA.h;
  var CELLS = DATA.p;

  // 显示尺寸与像素密度：网格单元取整数像素避免模糊，
  // 显示高度固定 20px，宽度按网格宽高比推算（标题栏里 logo 只占一行）。
  // UNIT 向上取整保证清晰，CSS 尺寸再把整数像素缩回 20px，
  // 否则低 DPR 设备上 logo 会被放大到 38px。
  var DISPLAY_H = 20;
  var DPR = Math.min(window.devicePixelRatio || 1, 3);
  var UNIT = Math.max(1, Math.ceil((DISPLAY_H * DPR) / GH));   // 单个网格的整数像素
  var CW = GW * UNIT, CH = GH * UNIT;                   // canvas 实际像素

  canvas.width = CW;
  canvas.height = CH;
  canvas.style.height = DISPLAY_H + 'px';
  canvas.style.width = (DISPLAY_H * GW / GH).toFixed(2) + 'px';

  // 每个粒子的状态：基准位置 + 偏移 + 透明度 + 显色强度
  var P = CELLS.map(function (c) {
    return {
      x: c[0], y: c[1],
      a: c[5] / 255,                    // 采样不透明度，保留边缘抗锯齿
      raw: [c[2], c[3], c[4]],          // 插画原色
      true: [c[2], c[3], c[4]],         // 按主题调过亮度的原色
      ox: 0, oy: 0, alpha: 1,
      reveal: 0                         // 0 = 单色绿，1 = 插画原色
    };
  });

  function syncTheme() {
    INK = readInk();
    IS_LIGHT = document.documentElement.getAttribute('data-theme') === 'light';
    retune();
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      if (p.alpha <= 0.01) continue;
      var k = p.reveal;
      var r = Math.round(INK[0] + (p.true[0] - INK[0]) * k);
      var g = Math.round(INK[1] + (p.true[1] - INK[1]) * k);
      var b = Math.round(INK[2] + (p.true[2] - INK[2]) * k);
      ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' +
                      (p.a * p.alpha) + ')';
      ctx.fillRect(
        Math.round((p.x + p.ox) * UNIT),
        Math.round((p.y + p.oy) * UNIT),
        UNIT, UNIT
      );
    }
  }

  // ── 裂变序列 ────────────────────────────────────────
  // 阶段：扫描线自上而下 → 粒子沿 x 轴错位并逐个熄灭
  //       → 从噪声中重新收敛 → 归位后褪回单色
  // 显色时机：扫描线错位期间保持纯单色绿（突变会显得突兀），
  // 等到粒子开始逐个熄灭时，每个粒子在越过自己熄灭阈值的那一刻
  // 才染上插画原色 —— 颜色是「跟着粒子化一起发生的」，
  // 归位后卡住片刻再整体褪回单色。
  var DUR = 2600;   // 单次裂变总时长 ms
  var t0 = -1;
  var raf = null;

  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInOutCubic(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function frame(now) {
    if (t0 < 0) t0 = now;
    var t = (now - t0) / DUR;

    if (t >= 1) {
      // 复位
      for (var k = 0; k < P.length; k++) {
        P[k].ox = 0; P[k].oy = 0; P[k].alpha = 1; P[k].reveal = 0;
      }
      draw();
      raf = null;
      return;
    }

    // 扫描线位置：0 → 1 扫过整个 logo（占前 30% 时间）
    var scanT = Math.min(t / 0.30, 1);
    var scanY = easeInOutCubic(scanT) * GH;

    // 错位幅度：扫描线经过时达到峰值，随后衰减
    var amp;
    if (t < 0.30) amp = Math.sin(scanT * Math.PI);       // 0→1→0
    else amp = 0;

    // 熄灭进度：扫描完成后逐渐消散
    var fadeT = t > 0.28 ? (t - 0.28) / 0.22 : 0;
    fadeT = Math.min(Math.max(fadeT, 0), 1);

    // 收敛进度：0.45 → 0.65 从噪声回到原位
    var convT = t > 0.45 ? (t - 0.45) / 0.20 : 0;
    convT = easeOutCubic(Math.min(Math.max(convT, 0), 1));

    // 显色的整体包络：扫描阶段保持单色绿，粒子化时逐个染色（见下方 rv），
    // 归位后卡住片刻，末尾整体褪回单色。
    //   0.00 → 0.28  扫描线错位，纯单色绿
    //   0.28 → 0.50  粒子化，逐个染上原色
    //   0.50 → 0.86  归位并保持彩色
    //   0.86 → 1.00  褪回单色
    var revealT;
    if (t < 0.28) revealT = 0;
    else if (t < 0.86) revealT = 1;
    else revealT = 1 - (t - 0.86) / 0.14;
    revealT = Math.min(Math.max(revealT, 0), 1);

    for (var i = 0; i < P.length; i++) {
      var p = P[i];

      // 距扫描线的距离决定该粒子的错位强度
      var d = p.y - scanY;
      var near = Math.max(0, 1 - Math.abs(d) / 3.2);

      // 错位：整行水平滑移，越靠近扫描线越明显，方向按行哈希交替
      var dir = ((p.y * 7 + (p.x >> 2)) % 2 === 0) ? 1 : -1;
      var shift = dir * amp * near * 2.4;

      // 收敛阶段：从随机噪声位置回归
      var seed = (p.x * 73 + p.y * 151) % 97;
      var nx = ((seed % 13) - 6) / 6;
      var ny = ((seed % 11) - 5) / 5;
      var noiseAmt = (1 - convT) * (fadeT > 0 ? 1 : 0);

      p.ox = shift + nx * noiseAmt * 2.6;
      p.oy = ny * noiseAmt * 1.4;

      // 透明度：扫描线染色区保持，消散期降低，收敛期恢复
      var a = 1;
      // 染色进度：扫描结束前为 0；每个粒子越过自己的熄灭阈值后
      // 用一小段窗口平滑染上原色，而不是全屏同步渐变。
      // 熄灭下限不能压太低：染色与熄灭由同一个阈值触发，
      // 压到近乎不可见就等于「先消失、再冒出来时已是彩色」，
      // 看不到粒子化的过程里颜色是怎么爬上去的。
      var rv = 0;
      var DIM = 0.24;   // 熄灭态保留的可视度
      var RAMP = 0.20;  // 单个粒子从绿爬到彩的窗口长度
      var SPREAD = 0.80; // 阈值上限：留出 RAMP 的余量，保证染得完
      if (fadeT > 0 && convT < 1) {
        // 每个粒子有独立的熄灭阈值，形成「逐个熄灭」
        var th = ((p.x * 31 + p.y * 17) % 100) / 100 * SPREAD;
        a = fadeT > th ? DIM : 1;
        if (convT > 0) a = DIM + (1 - DIM) * convT;
        rv = Math.min(Math.max((fadeT - th) / RAMP, 0), 1);
      } else if (convT >= 1) {
        rv = 1;
      }
      p.alpha = a;
      p.reveal = revealT * rv;
    }

    // 扫描线本身：一条极淡的细线
    draw();
    if (t < 0.30) {
      var y = Math.round(scanY * UNIT);
      ctx.fillStyle = 'rgba(' + INK[0] + ',' + INK[1] + ',' + INK[2] + ',' +
                      (0.55 * amp) + ')';
      ctx.fillRect(0, y, canvas.width, Math.max(1, Math.round(DPR)));
    }

    raf = requestAnimationFrame(frame);
  }

  function trigger() {
    if (reduce || raf) return;
    t0 = -1;
    raf = requestAnimationFrame(frame);
  }

  syncTheme();
  window.addEventListener('themechange', syncTheme);

  if (!reduce) {
    // 首次进入：延迟后触发一次，之后每 5–8 秒随机触发
    var first = setTimeout(trigger, 1200);

    function schedule() {
      var wait = 5000 + Math.random() * 3000;
      setTimeout(function () { trigger(); schedule(); }, wait);
    }
    setTimeout(schedule, 1200 + DUR);

    // 悬浮时立即触发一次，可反复把玩
    var host = canvas.parentNode;
    if (host) {
      host.addEventListener('mouseenter', function () {
        clearTimeout(first);
        trigger();
      });
    }
  }
})();
