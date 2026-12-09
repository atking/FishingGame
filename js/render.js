/* =============================================================
 * render.js —— 纯 Canvas 2D 复刻原版视觉
 * 设计坐标 = CSS 像素，所有尺寸/配色/字距逐项对齐目标站点 CSS。
 * 无任何图片、字体、DOM 依赖。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var A = G.Adapter, CFG = G.CFG, V = CFG.vis, T = CFG.text;

  var FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
  var MONO = 'ui-monospace,Menlo,Consolas,monospace';

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function fillRR(c, x, y, w, h, r, fill, stroke, lw) {
    rr(c, x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  /* 本模块自持的小工具（不依赖 game.js / ops.js 的闭包作用域） */
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  /** 十六进制颜色按比例混合（用于昼夜/天气的渐变过渡） */
  function mix(c1, c2, t) {
    t = clamp(t, 0, 1);
    function p(h) {
      return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)];
    }
    var a = p(c1), b = p(c2);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' +
                    Math.round(a[1] + (b[1] - a[1]) * t) + ',' +
                    Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  /** 确定性伪随机（0~1），用于星星等静态散布 */
  function hash1(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  function lin(c, x0, y0, x1, y1, stops) {
    var gr = c.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    return gr;
  }
  /** 逐字绘制，还原 CSS letter-spacing */
  function spaced(c, text, x, y, size, color, sp, align, weight, mono) {
    var s = String(text);
    c.font = (weight || '400') + ' ' + size + 'px ' + (mono ? MONO : FONT);
    c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'middle';
    var chars = s.split(''), widths = [], total = 0;
    for (var i = 0; i < chars.length; i++) {
      widths[i] = c.measureText(chars[i]).width;
      total += widths[i] + (i ? sp : 0);
    }
    var sx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    for (var j = 0; j < chars.length; j++) { c.fillText(chars[j], sx, y); sx += widths[j] + sp; }
    return total;
  }
  function glass(c, x, y, w, h, r, overlay) {
    c.save();
    c.shadowColor = 'rgba(0,0,0,.48)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
    fillRR(c, x, y, w, h, r || 4, overlay || V.panel);
    c.restore();
    fillRR(c, x, y, w, h, r || 4, null, 'rgba(255,255,255,.10)', 1);
  }
  function chip(c, x, y, label, hot, id, compact) {
    var fs = compact ? 11 : 12.5;
    var w = 0;
    c.font = '400 ' + fs + 'px ' + FONT;
    for (var i = 0; i < label.length; i++) w += c.measureText(label[i]).width;
    w += (label.length - 1) * (fs * 0.14) + 28;
    var h = compact ? 26 : 29;
    fillRR(c, x, y, w, h, 3, 'rgba(255,255,255,.06)', 'rgba(255,255,255,.13)', 1);
    spaced(c, label, x + w / 2, y + h / 2 + 0.5, fs, V.text, fs * 0.14, 'center', '400');
    hot.push({ id: id, x: x, y: y, w: w, h: h });
    return w;
  }
  function mainBtn(c, x, y, w, h, label, hot, id) {
    c.save();
    c.shadowColor = 'rgba(201,154,88,.22)'; c.shadowBlur = 20; c.shadowOffsetY = 6;
    fillRR(c, x, y, w, h, 3, lin(c, x, y, x, y + h, [[0, V.btnA], [1, V.btnB]]));
    c.restore();
    spaced(c, label, x + w / 2, y + h / 2 + 1, 15, V.btnText, 3, 'center', '500');
    hot.push({ id: id, x: x, y: y, w: w, h: h });
  }
  function ghostBtn(c, x, y, w, h, label, hot, id, enabled) {
    fillRR(c, x, y, w, h, 3, 'rgba(255,255,255,.05)',
      enabled === false ? 'rgba(255,255,255,.10)' : 'rgba(230,189,124,.42)', 1);
    spaced(c, label, x + w / 2, y + h / 2 + 1, 12.5,
      enabled === false ? V.muted : V.gold, 1.5, 'center', '600');
    if (enabled !== false) hot.push({ id: id, x: x, y: y, w: w, h: h });
  }
  function tabBtn(c, x, y, w, h, label, active, hot, id) {
    fillRR(c, x, y, w, h, 6, active ? lin(c, x, y, x, y + h, [[0, V.btnA], [1, V.btnB]]) : 'rgba(255,255,255,.05)',
      active ? 'rgba(230,189,124,.5)' : 'rgba(255,255,255,.12)', 1);
    spaced(c, label, x + w / 2, y + h / 2 + 1, 12,
      active ? V.btnText : V.muted, 1, 'center', '600');
    hot.push({ id: id, x: x, y: y, w: w, h: h });
  }

  /* ---------------- 场景（2D 近似原版第三人称 3D 湖景） ---------------- */
  function drawScene(c, S, W, H) {
    var horizon = H * 0.415;
    var yaw = S.camYaw || 0;
    var shift = yaw * 26;
    /* 玩法扩充：天气与时段（夜晚 / 雨 / 雾 / 阴） */
    var env = (G.Extra && G.Extra.env) ? G.Extra.env() : { night: 0, rain: false, fog: false, cloud: false };
    var night = env.night || 0, rainy = !!env.rain, foggy = !!env.fog, cloudy = !!env.cloud;

    /* 天空 */
    var skyTop = mix('#245b83', '#070d1c', night);
    var skyMid = mix(V.skyTop, '#101c33', night);
    var skyHor = mix(V.skyHorizon, '#243550', night);
    c.fillStyle = lin(c, 0, 0, 0, horizon, [[0, skyTop], [0.55, skyMid], [1, skyHor]]);
    c.fillRect(0, 0, W, horizon + 2);

    /* 星星（夜间） */
    if (night > 0.38) {
      for (var st = 0; st < 70; st++) {
        var px = hash1(st * 3.7) * W;
        var py = hash1(st * 9.1) * horizon * 0.88;
        var tw = 0.35 + 0.65 * Math.abs(Math.sin(S.time * 1.4 + st * 1.7));
        c.fillStyle = 'rgba(255,255,255,' + (0.10 + 0.55 * tw) * clamp((night - 0.38) / 0.4, 0, 1) + ')';
        c.fillRect(px, py, 1.7, 1.7);
      }
    }

    /* 薄云 */
    c.fillStyle = 'rgba(' + Math.round(226 - 140 * night) + ',' + Math.round(232 - 150 * night) + ',' +
                  Math.round(228 - 150 * night) + ',' + (0.09 + (cloudy ? 0.10 : 0)) + ')';
    for (var i = 0; i < 5; i++) {
      var cw = W * (0.18 + i * 0.045), ch = H * 0.012;
      var cx = ((i * 0.27 * W + shift * 1.6 + S.time * 1.2) % (W * 1.4)) - W * 0.2;
      var cy = H * (0.10 + i * 0.048);
      c.beginPath(); c.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2); c.fill();
    }

    /* 太阳 / 月亮 + 光晕 */
    var sx = W * 0.60 + shift * 0.8, sy = H * 0.285, sr = Math.min(W, H) * 0.045;
    if (night >= 0.58) {
      /* 月亮 */
      c.fillStyle = '#e9eef7';
      c.beginPath(); c.arc(sx, sy, sr * 0.86, 0, Math.PI * 2); c.fill();
      c.fillStyle = skyTop;
      c.beginPath(); c.arc(sx - sr * 0.42, sy - sr * 0.30, sr * 0.78, 0, Math.PI * 2); c.fill();
    } else {
      var sunCol = mix('#fff4dc', '#ffab5e', clamp((night - 0.12) / 0.42, 0, 1));
      var halo = c.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 7);
      halo.addColorStop(0, 'rgba(255,240,208,' + (0.34 * (1 - night * 0.8)) + ')');
      halo.addColorStop(1, 'rgba(255,240,208,0)');
      c.fillStyle = halo; c.fillRect(sx - sr * 7, sy - sr * 7, sr * 14, sr * 14);
      c.fillStyle = sunCol; c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();
    }

    /* 远岸山线 */
    c.fillStyle = 'rgba(74,94,96,.55)';
    c.beginPath(); c.moveTo(0, horizon + 2);
    for (var x = 0; x <= W; x += 6) {
      var hgt = 4 + Math.abs(Math.sin((x + shift) * 0.008 + 0.7)) * 13 +
                Math.abs(Math.sin((x + shift) * 0.021)) * 5;
      c.lineTo(x, horizon + 2 - hgt);
    }
    c.lineTo(W, horizon + 4); c.closePath(); c.fill();
    c.fillStyle = 'rgba(58,78,82,.45)'; c.fillRect(0, horizon, W, 3);

    /* 湖面 */
    c.fillStyle = lin(c, 0, horizon, 0, H, [
      [0, '#9db2b2'], [0.10, '#6d9195'], [0.34, '#3f6a76'],
      [0.68, '#25505e'], [1, '#16333e']
    ]);
    c.fillRect(0, horizon, W, H - horizon);

    /* 阳光倒影带 */
    var gl = c.createLinearGradient(sx - W * 0.10, 0, sx + W * 0.10, 0);
    gl.addColorStop(0, 'rgba(255,232,190,0)');
    gl.addColorStop(0.5, 'rgba(255,232,190,.20)');
    gl.addColorStop(1, 'rgba(255,232,190,0)');
    c.fillStyle = gl; c.fillRect(sx - W * 0.10, horizon, W * 0.20, H * 0.50);

    /* 透视波纹：越近越长越疏 */
    c.lineWidth = 1;
    for (var k = 0; k < 46; k++) {
      var p = k / 46;
      var wy = horizon + Math.pow(p, 1.7) * (H * 0.46);
      var wlen = W * (0.02 + p * 0.17);
      var phase = S.time * (0.25 + p * 0.5) + k * 2.3;
      for (var q = 0; q < 5; q++) {
        var wx = ((q * 0.27 + (phase * 0.06) % 1) * W + shift * (0.3 + p)) % (W + wlen) - wlen / 2;
        var wob = Math.sin(phase + q) * wlen * 0.16;
        c.strokeStyle = 'rgba(226,240,235,' + (0.035 + p * 0.075) + ')';
        c.beginPath();
        c.moveTo(wx + wob, wy);
        c.quadraticCurveTo(wx + wlen / 2, wy - 1.5, wx + wlen, wy);
        c.stroke();
      }
    }

    /* 浮漂处涟漪 */
    if (S.bobber && (S.mode === 'WAITING' || S.mode === 'BITE' || S.mode === 'FIGHT' || S.mode === 'FLY')) {
      for (var ri = 0; ri < 3; ri++) {
        var rr2 = ((S.time * 26 + ri * 18) % 54);
        c.strokeStyle = 'rgba(230,244,238,' + (0.20 * (1 - rr2 / 54)) + ')';
        c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(S.bobber.x, S.bobber.y + 4, rr2, rr2 * 0.24, 0, 0, Math.PI * 2); c.stroke();
      }
    }

    /* 夜色压暗湖面（保留波纹质感） */
    if (night > 0.02) {
      c.fillStyle = 'rgba(6,12,26,' + (0.58 * night) + ')';
      c.fillRect(0, horizon, W, H - horizon);
    }

    /* 飞鸟 */
    c.strokeStyle = 'rgba(28,45,50,.55)'; c.lineWidth = 1.6;
    for (var b = 0; b < 4; b++) {
      var bx = ((S.time * (7 + b) + b * 137) % (W + 120)) - 60;
      var by = H * (0.13 + b * 0.035) + Math.sin(S.time * 0.8 + b) * 5;
      var bs = 5 + b;
      var flap = Math.sin(S.time * 7 + b) * 2.2;
      c.beginPath();
      c.moveTo(bx - bs, by + flap); c.quadraticCurveTo(bx - bs * 0.4, by - 2, bx, by);
      c.quadraticCurveTo(bx + bs * 0.4, by - 2, bx + bs, by + flap);
      c.stroke();
    }

    /* 近岸地形 + 芦苇 */
    var shoreY = H * 0.865;
    c.fillStyle = lin(c, 0, shoreY, 0, H, [[0, '#12262a'], [1, '#0a171b']]);
    c.beginPath(); c.moveTo(0, H);
    c.lineTo(0, shoreY + 6);
    for (var xx = 0; xx <= W; xx += 8) {
      c.lineTo(xx, shoreY + Math.sin(xx * 0.025) * 7 + Math.sin(xx * 0.071) * 3);
    }
    c.lineTo(W, H); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(120,142,110,.5)'; c.lineWidth = 1.4;
    for (var rr3 = 0; rr3 < 26; rr3++) {
      var rx = ((rr3 * 53 + shift * 0.4) % (W + 40)) - 20;
      var rh = 12 + (rr3 % 5) * 7;
      var ry = shoreY + 4 + Math.sin(rx * 0.025) * 7;
      var bend = Math.sin(S.time * 1.1 + rr3) * 3;
      c.beginPath(); c.moveTo(rx, ry);
      c.quadraticCurveTo(rx + bend, ry - rh * 0.6, rx + bend * 2, ry - rh); c.stroke();
    }

    /* 钓者剪影（第三人称背影） */
    var ax = W * 0.205, base = H * 0.955;
    c.fillStyle = '#0a1418';
    c.beginPath(); c.ellipse(ax, base + 4, W * 0.085, H * 0.018, 0, 0, Math.PI * 2); c.fill();
    c.beginPath();
    c.moveTo(ax - W * 0.052, base);
    c.quadraticCurveTo(ax - W * 0.062, base - H * 0.10, ax - W * 0.036, base - H * 0.135);
    c.lineTo(ax + W * 0.036, base - H * 0.135);
    c.quadraticCurveTo(ax + W * 0.062, base - H * 0.10, ax + W * 0.052, base);
    c.closePath(); c.fill();
    c.beginPath(); c.arc(ax, base - H * 0.155, W * 0.031, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(ax, base - H * 0.178, W * 0.066, H * 0.010, 0, 0, Math.PI * 2); c.fill();
    c.fillRect(ax - W * 0.030, base - H * 0.196, W * 0.060, H * 0.021);

    /* 夜钓提灯（暖光 + 轻微摇曳） */
    if (night > 0.40) {
      var lx = ax + W * 0.045, ly = base - H * 0.055 + Math.sin(S.time * 1.3) * 1.5;
      var lg = c.createRadialGradient(lx, ly, 2, lx, ly, 52);
      lg.addColorStop(0, 'rgba(255,206,132,' + (0.50 * night) + ')');
      lg.addColorStop(1, 'rgba(255,180,90,0)');
      c.fillStyle = lg; c.beginPath(); c.arc(lx, ly, 52, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,228,170,' + (0.85 * night) + ')';
      c.beginPath(); c.arc(lx, ly, 2.6, 0, Math.PI * 2); c.fill();
    }

    /* 鱼竿：从手部斜向右上，竿尖坐标由状态机提前算好（与鱼线共用） */
    var handX = ax + W * 0.036, handY = base - H * 0.105;
    var rt = S.rodTip || { x: handX + W * 0.42, y: handY - H * 0.34 };
    var tipX = rt.x, tipY = rt.y;
    c.strokeStyle = '#20272a'; c.lineWidth = 3.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(handX, handY);
    c.quadraticCurveTo((handX + tipX) / 2, (handY + tipY) / 2 - 8, tipX, tipY); c.stroke();
    c.strokeStyle = 'rgba(150,120,80,.55)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(handX, handY); c.lineTo(tipX, tipY); c.stroke();

    /* 鱼线 */
    if (S.bobber) {
      var sag = S.mode === 'BITE' ? 0.05 : S.mode === 'FIGHT' ? 0.02 + (1 - (S.fight ? S.fight.tension : .5)) * 0.32 : 0.30;
      c.strokeStyle = 'rgba(236,244,238,.58)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(tipX, tipY);
      c.quadraticCurveTo((tipX + S.bobber.x) / 2, (tipY + S.bobber.y) / 2 + sag * 46,
                         S.bobber.x, S.bobber.y); c.stroke();
    }

    /* 浮漂 */
    if (S.bobber) drawBobber(c, S, W, H);

    /* 萤火虫（夜钓） */
    if (night > 0.45) {
      for (var ff = 0; ff < 14; ff++) {
        var fx = ((hash1(ff * 5.3) * W + S.time * (6 + hash1(ff) * 10)) % (W + 40)) - 20;
        var fy = H * (0.74 + hash1(ff * 2.9) * 0.16) + Math.sin(S.time * 1.6 + ff) * 5;
        var blink = Math.max(0, Math.sin(S.time * 2.1 + ff * 1.9));
        c.fillStyle = 'rgba(216,255,160,' + (0.55 * blink * night) + ')';
        c.beginPath(); c.arc(fx, fy, 1.9, 0, Math.PI * 2); c.fill();
      }
    }

    /* 雨（斜向雨丝 + 水面雨点） */
    if (rainy) {
      c.strokeStyle = 'rgba(196,220,238,.32)'; c.lineWidth = 1;
      for (var ri = 0; ri < 110; ri++) {
        var rx = ((ri * 97.3 + S.time * 420) % (W + 90)) - 45;
        var ry = ((ri * 53.7 + S.time * 900) % (H + 70)) - 35;
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 4.5, ry + 14); c.stroke();
      }
      for (var rp = 0; rp < 16; rp++) {
        var pxp = hash1(rp * 3.1) * W, pyp = horizon + hash1(rp * 7.7) * (H - horizon);
        var pr = ((S.time * 1.6 + rp * 0.37) % 1) * 6;
        c.strokeStyle = 'rgba(210,232,244,.22)'; c.lineWidth = 1;
        c.beginPath(); c.ellipse(pxp, pyp, pr, pr * 0.28, 0, 0, Math.PI * 2); c.stroke();
      }
    }

    /* 雾（水平雾带 + 整体薄雾） */
    if (foggy) {
      var fg2 = c.createLinearGradient(0, horizon - 40, 0, horizon + H * 0.34);
      fg2.addColorStop(0, 'rgba(206,218,224,.34)');
      fg2.addColorStop(1, 'rgba(206,218,224,0)');
      c.fillStyle = fg2; c.fillRect(0, horizon - 40, W, H * 0.34 + 40);
      c.fillStyle = 'rgba(206,218,224,.09)'; c.fillRect(0, 0, W, H);
    }

    /* 抛投瞄准准星（待抛竿 / 蓄力时显示，可拖动选择落点） */
    if (S.aim && (S.mode === 'IDLE' || S.mode === 'CHARGING')) drawAim(c, S, W, H);
  }

  function drawAim(c, S, W, H) {
    var a = S.aim, t = S.time;
    var pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    var r = Math.min(W, H) * (0.022 + pulse * 0.006);
    /* 从竿尖到落点的虚线导引 */
    var rt = S.rodTip || { x: W * 0.62, y: H * 0.62 };
    c.save();
    c.setLineDash([6, 6]);
    c.strokeStyle = 'rgba(255,236,170,' + (0.30 + pulse * 0.20) + ')';
    c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(rt.x, rt.y); c.lineTo(a.x, a.y); c.stroke();
    c.restore();
    /* 准星圆环 + 十字 */
    c.strokeStyle = 'rgba(255,236,170,' + (0.65 + pulse * 0.30) + ')';
    c.lineWidth = 2;
    c.beginPath(); c.arc(a.x, a.y, r, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(a.x, a.y, r * 0.42, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(a.x - r * 1.4, a.y); c.lineTo(a.x - r * 0.5, a.y);
    c.moveTo(a.x + r * 0.5, a.y); c.lineTo(a.x + r * 1.4, a.y);
    c.moveTo(a.x, a.y - r * 1.4); c.lineTo(a.x, a.y - r * 0.5);
    c.moveTo(a.x, a.y + r * 0.5); c.lineTo(a.x, a.y + r * 1.4);
    c.stroke();
  }

  function drawBobber(c, S, W, H) {
    var b = S.bobber, t = S.time;
    var pulse = S.mode === 'BITE' ? 0.55 + Math.sin(t * 18) * 0.35 :
                (S.mode === 'WAITING' || S.mode === 'FIGHT') ? 0.16 : 0;
    if (pulse > 0) {
      var hg = c.createRadialGradient(b.x, b.y, 1, b.x, b.y, 42);
      hg.addColorStop(0, 'rgba(' + (S.mode === 'BITE' ? '255,179,92' : '255,227,176') + ',' + pulse + ')');
      hg.addColorStop(1, 'rgba(255,220,170,0)');
      c.fillStyle = hg; c.fillRect(b.x - 42, b.y - 42, 84, 84);
    }
    var tilt = S.mode === 'BITE' ? Math.sin(t * 30) * 0.25 : Math.sin(t * 2.1) * 0.12;
    c.save(); c.translate(b.x, b.y); c.rotate(tilt);
    c.fillStyle = '#f3f1e9';
    c.beginPath(); c.ellipse(0, 2, 4.2, 7.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d8563f'; c.fillRect(-4.2, -4, 8.4, 6);
    c.fillStyle = '#f7e6c8'; c.fillRect(-1.2, -11, 2.4, 7);
    c.fillStyle = '#d8563f'; c.beginPath(); c.arc(0, -12, 2.1, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /* ---------------- HUD ---------------- */
  function drawHUD(c, S, W, H, hot) {
    var cp = S.compact;
    var padX = cp ? 14 : 22, padY = cp ? 12 : 18;

    /* 顶栏 */
    var by = padY + 9 + (S.safeTop || 0);
    spaced(c, T.brand, padX, by, cp ? 12.5 : 14, 'rgba(234,241,238,.82)', 4.2, 'left', '400');
    c.font = '400 ' + (cp ? 12.5 : 14) + 'px ' + FONT;
    var bw = c.measureText(T.brand).width + T.brand.length * 4.2;
    spaced(c, T.brandBold, padX + bw, by, cp ? 12.5 : 14, V.gold, 4.2, 'left', '600');
    /* 叠加：累计积分（不改原版顶栏结构，仅在其下方补一行） */
    spaced(c, T.hudScore + S.score, padX, by + 19, cp ? 11 : 12.5, V.gold, 0.5, 'left', '600', true);
    /* 叠加：赛季积分（小字） */
    spaced(c, T.hudSeason + (S.season ? S.season.points : 0), padX, by + 34, cp ? 9.5 : 10.5, V.muted, 0.5, 'left', '400', true);
    /* 叠加：天气 · 时段（玩法扩充） */
    if (G.Extra && G.Extra.env) {
      var env2 = G.Extra.env();
      spaced(c, env2.weather.name + ' · ' + env2.time.name, padX, by + 48, cp ? 9.5 : 10.5, 'rgba(234,241,238,.55)', 0.4, 'left', '400');
    }
    /* 叠加：生效中的增益（黄金诱饵 / 双倍积分） */
    var buffs = [];
    if (S.adBuffs && S.adBuffs.goldenBait && S.adBuffs.goldenBait.left > 0)
      buffs.push(T.buffGolden + '×' + S.adBuffs.goldenBait.left);
    if (S.adBuffs && S.adBuffs.doubleScore && S.adBuffs.doubleScore.left > 0)
      buffs.push(T.buffDouble + '×' + S.adBuffs.doubleScore.left);
    if (buffs.length) {
      var bstr = buffs.join(' · '), bfs = cp ? 10 : 11;
      c.font = '400 ' + bfs + 'px ' + FONT;
      var bwdt = c.measureText(bstr).width + 16;
      fillRR(c, padX, by + 58, bwdt, 18, 9, 'rgba(230,189,124,.13)', 'rgba(230,189,124,.34)', 1);
      spaced(c, bstr, padX + 8, by + 67, bfs, V.gold, 0.4, 'left', '600');
    }

    var recLabel = T.recordsChip + S.records.length;
    var sndLabel = S.soundOn ? T.soundOn : T.soundOff;
    var fs = cp ? 11 : 12.5;
    c.font = '400 ' + fs + 'px ' + FONT;
    var w1 = 0, w2 = 0, i;
    for (i = 0; i < recLabel.length; i++) w1 += c.measureText(recLabel[i]).width;
    for (i = 0; i < sndLabel.length; i++) w2 += c.measureText(sndLabel[i]).width;
    w1 += (recLabel.length - 1) * fs * 0.14 + 28;
    w2 += (sndLabel.length - 1) * fs * 0.14 + 28;
    var ch = cp ? 26 : 29;
    var x2 = W - padX - w2, x1 = x2 - 9 - w1;
    chip(c, x1, by - ch / 2, recLabel, hot, 'records', cp);
    chip(c, x2, by - ch / 2, sndLabel, hot, 'sound', cp);

    /* 叠加：图鉴入口（圆形按钮，仅在游玩中显示，避免与弹窗冲突） */
    if (!S.modal) {
      var abR = cp ? 22 : 26, abx = W - padX - abR * 2, aby = H - (cp ? 60 : 76);
      fillRR(c, abx, aby, abR * 2, abR * 2, abR, 'rgba(255,255,255,.06)', 'rgba(255,255,255,.16)', 1);
      spaced(c, T.albumBtn, abx + abR, aby + abR, cp ? 10.5 : 12, V.gold, 1, 'center', '600');
      hot.push({ id: 'album', x: abx, y: aby, w: abR * 2, h: abR * 2 });
      /* 叠加：运营中心入口（左下，与图鉴对称） */
      var opR = abR, opx = padX, opy = aby;
      fillRR(c, opx, opy, opR * 2, opR * 2, opR, 'rgba(255,255,255,.06)', 'rgba(255,255,255,.16)', 1);
      spaced(c, T.opsBtn, opx + opR, opy + opR, cp ? 10.5 : 12, V.gold, 1, 'center', '600');
      hot.push({ id: 'ops', x: opx, y: opy, w: opR * 2, h: opR * 2 });
    }
    /* 叠加：运营化提示气泡（成就/奖励领取） */
    if (S.toastText && S.toastT > 0) {
      var tfs = 12.5, ta = Math.min(1, S.toastT / 0.4);
      c.font = '400 ' + tfs + 'px ' + FONT;
      var tw2 = c.measureText(S.toastText).width + 36;
      var tx = (W - tw2) / 2, ty = H * 0.20;
      c.save(); c.globalAlpha = ta;
      fillRR(c, tx, ty, tw2, 32, 16, 'rgba(20,28,32,.92)', 'rgba(230,189,124,.5)', 1);
      spaced(c, S.toastText, W / 2, ty + 16, tfs, V.gold, 1, 'center', '600');
      c.restore();
    }

    /* 浮漂视角画中画 */
    var pipModes = { FLY: 1, WAITING: 1, BITE: 1, FIGHT: 1 };
    if (pipModes[S.mode]) drawPip(c, S, W, H);

    /* 蓄力条 */
    if (S.mode === 'CHARGING') {
      var pw = cp ? W * 0.70 : Math.min(320, W * 0.50);
      var px = (W - pw) / 2, py = H - (cp ? 78 : 96);
      fillRR(c, px, py, pw, 6, 2, 'rgba(255,255,255,.12)');
      var fw = pw * S.power;
      if (fw > 0) fillRR(c, px, py, fw, 6, 2,
        lin(c, px, 0, px + pw, 0, [[0, V.powerA], [0.55, V.powerB], [1, V.powerC]]));
      spaced(c, T.power + Math.round(S.power * 100) + '%', W / 2, py + 20,
        11.5, 'rgba(234,241,238,.72)', 1.8, 'center', '300', true);
    }

    /* 遛鱼面板 */
    if (S.mode === 'FIGHT' && S.fight) drawFight(c, S, W, H);

    /* 提示胶囊 */
    if (S.hint) {
      var hs = cp ? 12 : 13.5;
      c.font = '400 ' + hs + 'px ' + FONT;
      var tw = c.measureText(S.hint).width + S.hint.length * hs * 0.08 + 44;
      tw = Math.min(tw, W * 0.92);
      var hx = (W - tw) / 2, hy = H - (cp ? 22 : 34) - 34;
      fillRR(c, hx, hy, tw, 34, 999, 'rgba(10,15,18,.62)',
        S.hintAlert ? 'rgba(255,190,110,.5)' : 'rgba(255,255,255,.09)', 1);
      if (S.hintAlert) {
        c.save(); c.shadowColor = 'rgba(255,170,80,.28)'; c.shadowBlur = 26;
        fillRR(c, hx, hy, tw, 34, 999, null, 'rgba(255,190,110,.5)', 1); c.restore();
      }
      c.save();
      c.beginPath(); rr(c, hx, hy, tw, 34, 17); c.clip();
      spaced(c, S.hint, W / 2, hy + 18, hs, S.hintAlert ? V.alert : 'rgba(234,241,238,.9)',
        hs * 0.08, 'center', '400');
      c.restore();
    }

    /* 玩法扩充：钓位切换（仅待抛竿时可选，先想清楚去哪儿钓） */
    if (!S.modal && S.mode === 'IDLE' && G.Extra && G.Extra.spotCfg) {
      var spots = CFG.extra.spots, cur = G.Extra.spotCfg();
      var sbY = H - (cp ? 150 : 176);
      var pw2 = (W - 24 - 18) / 4;
      for (var si = 0; si < spots.length; si++) {
        var spx = 12 + si * (pw2 + 6);
        var act = spots[si].id === cur.id;
        fillRR(c, spx, sbY, pw2, 26, 3,
          act ? lin(c, spx, sbY, spx, sbY + 26, [[0, V.btnA], [1, V.btnB]]) : 'rgba(255,255,255,.05)',
          act ? 'rgba(230,189,124,.55)' : 'rgba(255,255,255,.13)', 1);
        spaced(c, spots[si].name, spx + pw2 / 2, sbY + 13, cp ? 10.5 : 11.5,
          act ? V.btnText : V.muted, 0.5, 'center', '600');
        hot.push({ id: 'spot' + spots[si].id, x: spx, y: sbY, w: pw2, h: 26 });
      }
      spaced(c, T.spotTitle + '：' + cur.tip, W / 2, sbY - 14, cp ? 10 : 10.5,
        'rgba(234,241,238,.6)', 0.5, 'center', '400');
    }

    /* 玩法扩充：鱼群事件横幅（优先于限时鱼群横幅） */
    var swarmN = (G.Extra && G.Extra.swarmLeft) ? G.Extra.swarmLeft() : 0;
    var ev = (G.Ops && G.Ops.eventInfo) ? G.Ops.eventInfo() : null;
    var bannerText = '', bannerOn = false;
    if (swarmN > 0) { bannerText = T.swarmBanner + swarmN + T.swarmCasts; bannerOn = true; }
    else if (ev && ev.active && ev.species) {
      bannerText = T.eventFish + ' · ' + ev.species.name + ' · ' + T.eventBoost + ' · ' +
                   T.eventLeft + ' ' + ev.left + ' 分钟';
      bannerOn = true;
    }
    if (bannerOn && S.hint) {
      var efs = cp ? 11 : 12;
      c.font = '400 ' + efs + 'px ' + FONT;
      var ew = Math.min(c.measureText(bannerText).width + 24, W * 0.92);
      var ex = (W - ew) / 2, ey2 = H - (cp ? 22 : 34) - 34 - 42;
      c.save();
      c.shadowColor = 'rgba(230,189,124,.30)'; c.shadowBlur = 14;
      fillRR(c, ex, ey2, ew, 30, 15, 'rgba(230,189,124,.16)', 'rgba(230,189,124,.5)', 1);
      c.restore();
      spaced(c, bannerText, W / 2, ey2 + 15, efs, V.gold, 0.8, 'center', '600');
    }

    /* 咬口闪光 */
    if (S.biteFlash > 0) {
      var fg = c.createRadialGradient(W / 2, H * 0.55, 0, W / 2, H * 0.55, H * 0.62);
      fg.addColorStop(0, 'rgba(255,214,150,' + (0.28 * S.biteFlash) + ')');
      fg.addColorStop(0.62, 'rgba(255,170,80,0)');
      c.fillStyle = fg; c.fillRect(0, 0, W, H);
    }

    /* 叠加：连击 + 积分飘字（仅游玩中，避开月亮，带描边提升可读性） */
    if (!S.modal && S.comboPop > 0 && S.combo >= 2) {
      var ca = S.comboPop / 1.2; if (ca > 1) ca = 1; if (ca < 0) ca = 0;
      c.save(); c.globalAlpha = ca; c.lineJoin = 'round';
      c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 8;
      spaced(c, T.comboX + S.combo, W / 2, H * 0.36, 24, V.gold, 3, 'center', '700');
      spaced(c, T.comboGain + S.lastGain, W / 2, H * 0.36 + 28, 13, '#f3ead6', 0.5, 'center', '400', true);
      c.restore();
    }
  }

  function drawPip(c, S, W, H) {
    var cp = W < 760;
    var pw = cp ? Math.round(Math.min(200, Math.max(150, W * 0.42))) :
                  Math.round(Math.min(340, Math.max(260, W * 0.24)));
    var ph = Math.round(pw * 0.66);
    var px = cp ? 12 : 24, py = cp ? 58 : Math.round(H - 118 - ph);
    var bite = S.mode === 'BITE';
    c.save();
    c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
    fillRR(c, px, py, pw, ph, 12, '#12232a', bite ? '#ffb04a' : 'rgba(230,189,124,.42)', 1);
    c.restore();
    c.save(); rr(c, px + 1, py + 1, pw - 2, ph - 2, 11); c.clip();
    /* 小窗内：放大的水面与浮漂 */
    c.fillStyle = lin(c, 0, py, 0, py + ph, [[0, '#547c86'], [0.5, '#35616d'], [1, '#1e424e']]);
    c.fillRect(px, py, pw, ph);
    for (var i = 0; i < 12; i++) {
      var wy = py + (i / 12) * ph;
      var wob = Math.sin(S.time * 3 + i) * 8;
      c.strokeStyle = 'rgba(220,238,232,' + (0.05 + i * 0.008) + ')';
      c.beginPath(); c.moveTo(px + wob, wy);
      c.quadraticCurveTo(px + pw / 2, wy - 2, px + pw + wob, wy); c.stroke();
    }
    var bx = px + pw * 0.5 + Math.sin(S.time * 1.2) * 5;
    var by = py + ph * 0.58 + (bite ? 12 : Math.sin(S.time * 2) * 2);
    var scale = 1.7;
    c.save(); c.translate(bx, by); c.scale(scale, scale); c.rotate(bite ? Math.sin(S.time * 30) * 0.25 : 0);
    c.fillStyle = '#f3f1e9'; c.beginPath(); c.ellipse(0, 2, 4.2, 7.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#d8563f'; c.fillRect(-4.2, -4, 8.4, 6);
    c.fillStyle = '#f7e6c8'; c.fillRect(-1.2, -11, 2.4, 7);
    c.fillStyle = '#d8563f'; c.beginPath(); c.arc(0, -12, 2.1, 0, Math.PI * 2); c.fill();
    c.restore();
    if (bite) {
      c.strokeStyle = 'rgba(255,176,74,.75)'; c.lineWidth = 2;
      rr(c, px + 1, py + 1, pw - 2, ph - 2, 11); c.stroke();
    }
    c.restore();
    /* 标签 */
    var tagW = 84, stW = 58;
    fillRR(c, px + 8, py + 8, tagW, 19, 999, 'rgba(8,12,14,.62)', 'rgba(255,255,255,.12)', 1);
    c.fillStyle = '#ff5b3c';
    c.beginPath(); c.arc(px + 17, py + 17.5, 2.5, 0, Math.PI * 2); c.fill();
    spaced(c, T.pipTag, px + 25, py + 17.5, 9, '#e8f0ec', 1.2, 'left', '400');
    var ps = S.mode === 'BITE' ? T.pipBite : S.mode === 'FIGHT' ? T.pipFight :
             S.mode === 'FLY' ? T.pipFly : T.pipObserve;
    fillRR(c, px + pw - stW - 8, py + 8, stW, 19, 999, 'rgba(8,12,14,.62)',
      bite ? 'rgba(255,176,74,.55)' : 'rgba(255,255,255,.10)', 1);
    spaced(c, (bite ? '! ' : '') + ps, px + pw - stW / 2 - 8, py + 17.5, 9,
      bite ? '#ffcf8a' : '#b9cbc4', 0.8, 'center', '400');
  }

  function drawFight(c, S, W, H) {
    var f = S.fight, cp = S.compact;
    var pw = cp ? W - 24 : Math.min(300, W * 0.74);
    var px = cp ? 12 : W - 24 - pw;
    var ph = cp ? 208 : 224;
    var py = H - (cp ? 74 : 100) - ph;
    glass(c, px, py, pw, ph, 6);

    /* 左侧张力竖条 */
    var tw = cp ? 30 : 34, th = cp ? 132 : 162;
    var tx = px + 18, ty = py + 30;
    spaced(c, T.capSnap, tx + tw / 2, ty - 12, 9, 'rgba(220,232,228,.4)', 1.4, 'center', '300');
    fillRR(c, tx, ty, tw, th, 1, '#0a1113', 'rgba(255,255,255,.14)', 1);
    var F = CFG.fight;
    /* 黄 0-15% / 绿 15-75% / 红 75-100%，从下往上 */
    c.save(); rr(c, tx + 1, ty + 1, tw - 2, th - 2, 1); c.clip();
    var yTop = ty + th * (1 - F.greenMax);
    c.fillStyle = lin(c, 0, ty, 0, yTop, [[0, V.redB], [1, V.redA]]);
    c.fillRect(tx, ty, tw, th * 0.25);
    c.fillStyle = lin(c, 0, ty + th * 0.25, 0, ty + th * 0.85, [[0, V.greenB], [1, V.greenA]]);
    c.fillRect(tx, ty + th * 0.25, tw, th * 0.60);
    c.fillStyle = lin(c, 0, ty + th * 0.85, 0, ty + th, [[0, V.yellowA], [1, V.yellowB]]);
    c.fillRect(tx, ty + th * 0.85, tw, th * 0.15);
    c.strokeStyle = 'rgba(255,255,255,.06)';
    for (var q = 1; q < 8; q++) {
      c.beginPath(); c.moveTo(tx, ty + th * q / 8); c.lineTo(tx + tw, ty + th * q / 8); c.stroke();
    }
    var hotZone = f.zone === 'red' ? 0 : f.zone === 'yellow' ? 2 : 1;
    if (hotZone !== 1) {
      c.fillStyle = hotZone === 0 ? 'rgba(255,140,100,.30)' : 'rgba(255,226,150,.28)';
      c.fillRect(tx, hotZone === 0 ? ty : ty + th * 0.85, tw, hotZone === 0 ? th * 0.25 : th * 0.15);
    }
    c.restore();
    /* 指针 */
    var ny = ty + th * (1 - Math.min(1, f.tension)) - 1;
    var crit = f.tension > 0.92;
    c.fillStyle = crit ? '#ffd2a6' : '#ffffff';
    c.save(); c.shadowColor = 'rgba(255,255,255,.85)'; c.shadowBlur = 9;
    c.fillRect(tx - 2, ny, tw + 4, 2); c.restore();
    spaced(c, T.capSlack, tx + tw / 2, ty + th + 14, 9, 'rgba(220,232,228,.4)', 1.4, 'center', '300');

    /* 右侧数据 */
    var rx = tx + tw + 15, rw = px + pw - 18 - rx;
    spaced(c, T.labelProgress, rx, py + 30, 11.5, V.muted, 2, 'left', '300');
    var pv = Math.round(f.progress * 100) + '%';
    spaced(c, pv, px + pw - 18, py + 30, 11, V.gold, 0.7, 'right', '600', true);
    fillRR(c, rx, py + 42, rw, 8, 1, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.14)', 1);
    if (f.progress > 0) {
      c.save();
      c.shadowColor = 'rgba(150,220,170,.45)'; c.shadowBlur = 12;
      fillRR(c, rx, py + 42, rw * f.progress, 8, 1,
        lin(c, rx, 0, rx + rw, 0, [[0, V.progA], [0.72, V.progB], [1, V.progC]]));
      c.restore();
    }
    var rows = [
      [T.labelTension, Math.round(f.tension * 100) + '%'],
      [T.labelDist, f.castDist > 0 ? f.distance.toFixed(1) + ' m' : '— m'],
      [T.labelReel, f.zone === 'red' ? T.reelHigh :
        f.zone === 'yellow' ? '松线 ' + Math.max(0, F.slackGrace - f.slack).toFixed(1) + 's' :
        (S.holding ? T.reelHold : T.reelWait)]
    ];
    for (var i = 0; i < rows.length; i++) {
      var ry = py + 70 + i * 25;
      spaced(c, rows[i][0], rx, ry, 11, V.muted, 2, 'left', '300');
      var col = (i === 0 && f.zone === 'red') ? '#ff8a6b' :
                (i === 0 && f.zone === 'yellow') ? '#8fd0c0' : V.gold;
      if (i === 2 && f.zone === 'yellow') col = '#9ad8c8';
      if (i === 2 && f.zone === 'red') col = '#ff8a6b';
      spaced(c, rows[i][1], px + pw - 18, ry, 11, col, 0.3, 'right', '600', true);
    }

    /* 底部提示 */
    var fh = f.surgeLeft > 0 ? T.fightSurge : f.zone === 'red' ? T.fightRed :
             f.zone === 'yellow' ? T.fightYellow : S.holding ? T.fightHold : T.fightIdle;
    var warn = f.surgeLeft > 0 || f.zone !== 'green';
    c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(px + 18, py + ph - 40); c.lineTo(px + pw - 18, py + ph - 40); c.stroke();
    c.save();
    c.beginPath(); c.rect(px + 14, py + ph - 36, pw - 28, 32); c.clip();
    spaced(c, fh, px + pw / 2, py + ph - 20, 11.5,
      warn ? V.warn : 'rgba(234,241,238,.7)', 0.7, 'center', '400');
    c.restore();
  }

  /* ---------------- 弹窗 ---------------- */
  function dim(c, W, H, inner, outer) {
    var gr = c.createRadialGradient(W / 2, H * 0.40, 0, W / 2, H * 0.40, H * 0.78);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  }

  function drawStart(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(9,14,17,.35)', 'rgba(6,10,12,.86)');
    var cw = Math.min(560, W * 0.9), chh = Math.min(372, H * 0.80);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4, 'rgba(12,18,22,.66)');
    var pad = S.compact ? 22 : 40;

    var titleSize = S.compact ? 31 : 40;
    var tg = lin(c, 0, cy + 46, 0, cy + 90, [[0, '#fdf1d8'], [1, '#dcb072']]);
    /* 渐变文字 */
    c.font = '600 ' + titleSize + 'px ' + FONT;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = tg;
    var tt = T.startTitle, tw = 0, i;
    for (i = 0; i < tt.length; i++) tw += c.measureText(tt[i]).width;
    tw += (tt.length - 1) * titleSize * 0.28;
    var tx = W / 2 - tw / 2 + titleSize * 0.14;
    for (i = 0; i < tt.length; i++) {
      c.fillText(tt[i], tx + c.measureText(tt[i]).width / 2, cy + 62);
      tx += c.measureText(tt[i]).width + titleSize * 0.28;
    }
    spaced(c, T.startSub, W / 2, cy + 100, 12.5, 'rgba(219,231,228,.62)', 2.2, 'center', '400');

    var hx = cx + pad, hw = cw - pad * 2, hy = cy + 120, hh = 140;
    fillRR(c, hx, hy, hw, hh, 12, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.07)', 1);
    for (i = 0; i < T.howto.length; i++) {
      var ly = hy + 20 + i * 31;
      spaced(c, T.howto[i][0], hx + 18, ly, 12.5, V.gold, 1.5, 'left', '600');
      spaced(c, T.howto[i][1], hx + 18 + 48, ly, 12.5, 'rgba(226,236,233,.76)', 0.5, 'left', '400');
    }
    var bw = Math.min(220, hw), bh = 46;
    mainBtn(c, W / 2 - bw / 2, cy + chh - 34 - bh, bw, bh, T.btnStart, hot, 'start');
  }

  function drawResult(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(6,10,12,.55)', 'rgba(6,10,12,.72)');
    var r = S.lastRecord;
    if (!r) return;
    /* 玩法扩充：杂物结算变体 */
    if (r.junk) {
      var jw = Math.min(360, W * 0.88), jh = Math.min(280, H * 0.62);
      var jx = (W - jw) / 2, jy = (H - jh) / 2;
      glass(c, jx, jy, jw, jh, 4,
        lin(c, jx, jy, jx, jy + jh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
      fillRR(c, jx + 26, jy + 26, 92, 22, 999,
        lin(c, jx + 26, jy + 26, jx + 26, jy + 48, [[0, '#f2d49b'], [1, '#cf9f5c']]));
      spaced(c, T.junkTitle, jx + 26 + 46, jy + 37, 10.5, '#1d150b', 2.5, 'center', '400');
      spaced(c, r.name, jx + 26, jy + 80, 22, '#f7ead4', 4, 'left', '400');
      spaced(c, r.tip || '', jx + 26, jy + 108, 12, 'rgba(219,231,228,.6)', 1, 'left', '400');
      var jg = 2, jgw = (jw - 52 - jg * 8) / 2;
      var jvals = [[T.junkScore, '+' + (r.score || 0)], [T.junkAlbum, '—']];
      for (var j = 0; j < 2; j++) {
        var gxj = jx + 26 + j * (jgw + jg);
        fillRR(c, gxj, jy + 132, jgw, 52, 2, 'rgba(255,255,255,.028)', 'rgba(255,255,255,.10)', 1);
        spaced(c, jvals[j][0], gxj + jgw / 2, jy + 148, 10, 'rgba(210,224,220,.5)', 2, 'center', '400');
        spaced(c, jvals[j][1], gxj + jgw / 2, jy + 168, 14, '#efe3cd', 0.3, 'center', '600', true);
      }
      mainBtn(c, jx + 26, jy + jh - 26 - 44, jw - 52, 44, T.rContinue, hot, 'continue');
      return;
    }
    var cw = Math.min(420, W * 0.9), chh = Math.min(410, H * 0.86);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
    var pad = 30, iw = cw - pad * 2;

    fillRR(c, cx + pad, cy + 26, 92, 22, 999,
      lin(c, cx + pad, cy + 26, cx + pad, cy + 48, [[0, '#f2d49b'], [1, '#cf9f5c']]));
    spaced(c, T.rTag, cx + pad + 46, cy + 37, 10.5, '#1d150b', 2.5, 'center', '400');
    spaced(c, r.name, cx + pad, cy + 74, 25, '#f7ead4', 5, 'left', '400');
    spaced(c, r.latin.toUpperCase(), cx + pad, cy + 100, 11,
      'rgba(210,224,220,.42)', 2, 'left', '400');

    /* 鱼形（原版 drawFish 输出到离屏画布） */
    var fy = cy + 112, fh = Math.min(112, chh * 0.26);
    if (S.fishCanvas) {
      try { c.drawImage(S.fishCanvas, cx + pad, fy, iw, fh); } catch (e) {}
    }

    var gy = fy + fh + 8, gh = 56, gap = 10;
    var gw = (iw - gap * 2) / 3;
    var vals = [[T.rLen, r.length.toFixed(1) + ' cm'],
                [T.rWeight, r.weight.toFixed(2) + ' kg'],
                [T.rTime, r.time.toFixed(1) + ' s']];
    for (var i = 0; i < 3; i++) {
      var gx = cx + pad + i * (gw + gap);
      fillRR(c, gx, gy, gw, gh, 2, 'rgba(255,255,255,.028)', 'rgba(255,255,255,.10)', 1);
      spaced(c, vals[i][0], gx + gw / 2, gy + 18, 10, 'rgba(210,224,220,.5)', 2.2, 'center', '400');
      spaced(c, vals[i][1], gx + gw / 2, gy + 38, 15, '#efe3cd', 0.3, 'center', '400', true);
    }
    /* 小贴士（自动折行） */
    c.font = '400 11.5px ' + FONT;
    c.fillStyle = 'rgba(200,215,212,.55)'; c.textAlign = 'left'; c.textBaseline = 'middle';
    var tip = r.tip || '', line = '', ly = gy + gh + 20, maxW = iw;
    for (var j = 0; j < tip.length; j++) {
      if (c.measureText(line + tip[j]).width > maxW) {
        c.fillText(line, cx + pad, ly); ly += 18; line = '';
      }
      line += tip[j];
    }
    if (line) c.fillText(line, cx + pad, ly);
    /* 叠加：高光分享（不强制，引导裂变） */
    var sbY = cy + chh - 26 - 44 - 8 - 32;
    fillRR(c, cx + pad, sbY, iw, 32, 3, 'rgba(255,255,255,.05)', 'rgba(230,189,124,.42)', 1);
    spaced(c, T.shareBtn, cx + pad + iw / 2, sbY + 16, 13, V.gold, 2, 'center', '600');
    hot.push({ id: 'share', x: cx + pad, y: sbY, w: iw, h: 32 });
    mainBtn(c, cx + pad, cy + chh - 26 - 44, iw, 44, T.rContinue, hot, 'continue');
  }

  function drawRecords(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(6,10,12,.55)', 'rgba(6,10,12,.72)');
    var cw = Math.min(420, W * 0.9);
    /* 卡片高度随鱼获条数自适应（对齐原版 modal 内容高度 + 46vh 列表上限） */
    var shown = Math.min(S.records.length, Math.max(1, Math.floor((H * 0.46) / 51)));
    var chh = Math.min(H * 0.86, 126 + (S.records.length ? shown * 51 : 70) + 80);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
    var pad = 30, iw = cw - pad * 2;
    fillRR(c, cx + pad, cy + 26, 92, 22, 999,
      lin(c, cx + pad, cy + 26, cx + pad, cy + 48, [[0, '#f2d49b'], [1, '#cf9f5c']]));
    spaced(c, T.recTitle, cx + pad + 46, cy + 37, 10.5, '#1d150b', 2.5, 'center', '400');
    spaced(c, T.recH2, cx + pad, cy + 78, 25, '#f7ead4', 5, 'left', '400');
    var summary;
    if (!S.records.length) summary = T.recSummaryEmpty;
    else {
      var total = 0, best = S.records[0];
      for (var i = 0; i < S.records.length; i++) {
        total += S.records[i].weight;
        if (S.records[i].weight > best.weight) best = S.records[i];
      }
      summary = '共 ' + S.records.length + ' 尾 · 总重 ' + total.toFixed(2) +
                ' kg · 最大 ' + best.name + ' ' + best.weight.toFixed(2) + ' kg';
    }
    c.font = '400 11px ' + FONT; c.fillStyle = 'rgba(210,224,220,.42)';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(summary, cx + pad, cy + 106);

    var ly = cy + 126, maxBottom = cy + chh - 26 - 44 - 14;
    if (!S.records.length) {
      spaced(c, T.recEmpty, W / 2, ly + 40, 12, 'rgba(200,215,212,.4)', 1.2, 'center', '400');
    } else {
      for (var k = 0; k < S.records.length && ly + 46 < maxBottom; k++) {
        var rec = S.records[k];
        fillRR(c, cx + pad, ly, iw, 44, 9, 'rgba(255,255,255,.04)');
        spaced(c, rec.name, cx + pad + 12, ly + 15, 12.5, '#f0e3cd', 1, 'left', '400');
        spaced(c, rec.length.toFixed(1) + ' cm · ' + rec.weight.toFixed(2) + ' kg',
          cx + pad + 12, ly + 32, 11.5, V.muted, 0.5, 'left', '400');
        spaced(c, rec.time.toFixed(1) + ' s', cx + pad + iw - 12, ly + 22, 11.5,
          V.muted, 0.2, 'right', '400', true);
        ly += 51;
      }
    }
    mainBtn(c, cx + pad, cy + chh - 26 - 44, iw, 44, T.btnClose, hot, 'closeRecords');
  }

  /* 稀有度 → 1~5 星（与原版 rarity 越小越稀有对应） */
  function starsOf(r) {
    var s = Math.round((1.20 - r) / 0.23) + 1;
    return s < 1 ? 1 : (s > 5 ? 5 : s);
  }

  /* ---------------- 图鉴（15 鱼收集） ---------------- */
  function drawAlbum(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(6,10,12,.55)', 'rgba(6,10,12,.72)');
    var cw = Math.min(440, W * 0.92), pad = 24, iw = cw - pad * 2;
    var cols = 5, gap = 8, cellW = (iw - gap * (cols - 1)) / cols, cellH = cellW * 0.96;
    var caught = 0; for (var k in S.album) if (S.album.hasOwnProperty(k)) caught++;
    var gridH = cellH * 3 + gap * 2;
    var chh = Math.min(H * 0.90, 150 + gridH + 70);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
    fillRR(c, cx + pad, cy + 26, 92, 22, 999,
      lin(c, cx + pad, cy + 26, cx + pad, cy + 48, [[0, '#f2d49b'], [1, '#cf9f5c']]));
    spaced(c, T.albumTitle, cx + pad + 46, cy + 37, 10.5, '#1d150b', 2.5, 'center', '400');
    spaced(c, T.albumCount + ' ' + caught + '/' + CFG.species.length, cx + pad, cy + 76, 25, '#f7ead4', 5, 'left', '400');

    var gx0 = cx + pad, gy0 = cy + 116;
    for (var i = 0; i < CFG.species.length; i++) {
      var sp = CFG.species[i];
      var col = i % cols, row = Math.floor(i / cols);
      var gx = gx0 + col * (cellW + gap), gy = gy0 + row * (cellH + gap);
      var got = !!S.album[sp.id];
      fillRR(c, gx, gy, cellW, cellH, 6, got ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.02)',
        got ? 'rgba(230,189,124,.22)' : 'rgba(255,255,255,.06)', 1);
      var thumb = S._albumThumbs && S._albumThumbs[i];
      if (thumb) { try { c.drawImage(thumb, gx + 4, gy + 6, cellW - 8, cellH - 24); } catch (e) {} }
      if (got) {
        var st = starsOf(sp.rarity);
        for (var s = 0; s < 5; s++) {
          c.beginPath(); c.arc(gx + 7 + s * 7, gy + 9, 2.3, 0, Math.PI * 2);
          c.fillStyle = s < st ? V.gold : 'rgba(255,255,255,.12)'; c.fill();
        }
        spaced(c, '×' + S.album[sp.id].count, gx + cellW - 6, gy + 9, 9, '#f7ead4', 0, 'right', '600', true);
        spaced(c, sp.name, gx + cellW / 2, gy + cellH - 9, 9.5, '#f0e3cd', 0.3, 'center', '400');
      } else {
        spaced(c, '???', gx + cellW / 2, gy + cellH - 9, 10, 'rgba(159,176,173,.55)', 0.5, 'center', '400');
      }
    }
    mainBtn(c, cx + pad, cy + chh - 26 - 44, iw, 44, T.btnClose, hot, 'closeAlbum');
  }

  /* ---------------- 每日补给（含侧边栏复访入口 + 看广告补给） ---------------- */
  function drawDaily(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(6,10,12,.55)', 'rgba(6,10,12,.78)');
    var cw = Math.min(420, W * 0.9), pad = 30, iw = cw - pad * 2;
    var chh = Math.min(H * 0.92, 500);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
    fillRR(c, cx + pad, cy + 26, 92, 22, 999,
      lin(c, cx + pad, cy + 26, cx + pad, cy + 48, [[0, '#f2d49b'], [1, '#cf9f5c']]));
    spaced(c, T.dailyTitle, cx + pad + 46, cy + 37, 10.5, '#1d150b', 2.5, 'center', '400');
    spaced(c, T.dailyTitle, cx + pad, cy + 76, 26, '#f7ead4', 5, 'left', '400');
    spaced(c, T.dailySub, cx + pad, cy + 104, 12, 'rgba(219,231,228,.6)', 1.5, 'left', '400');

    var caught = 0; for (var k in S.album) if (S.album.hasOwnProperty(k)) caught++;
    var rows = [
      [T.dailyBonusLabel, (S.daily && S.daily.bonusLeft > 0) ? ('×' + S.daily.mult + ' · 剩 ' + S.daily.bonusLeft + T.dailyBonusUnit) : '今日已用完'],
      [T.albumCount, caught + '/' + CFG.species.length],
      [T.dailyScore, '' + S.score]
    ];
    var ry0 = cy + 138;
    for (var i = 0; i < rows.length; i++) {
      var ry = ry0 + i * 40;
      fillRR(c, cx + pad, ry, iw, 32, 8, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.08)', 1);
      spaced(c, rows[i][0], cx + pad + 14, ry + 16, 12, V.muted, 1.5, 'left', '400');
      spaced(c, rows[i][1], cx + pad + iw - 14, ry + 16, 12.5, V.gold, 0.5, 'right', '600', true);
    }
    /* 7 天连签条（断签自动重置；第 7 天额外 +黄金诱饵 ×5 竿） */
    var sg = S.signin || { streak: 0, signedToday: false };
    var sgy = ry0 + rows.length * 40 + 12;
    var nextIdx = sg.streak % CFG.ops.signin.length;
    spaced(c, T.signTitle + ' · ' + T.signStreak + ' ' + sg.streak + ' ' + T.signDayUnit,
      cx + pad, sgy + 8, 11.5, V.gold, 1, 'left', '600');
    var sbw = 62;
    if (sg.signedToday) ghostBtn(c, cx + pad + iw - sbw, sgy - 4, sbw, 26, T.signDone, hot, 'noop', false);
    else mainBtn(c, cx + pad + iw - sbw, sgy - 4, sbw, 26,
      T.signBtn + ' +' + CFG.ops.signin[nextIdx], hot, 'signBtn');
    var cells = CFG.ops.signin, cw3 = (iw - 6 * 4) / 7;
    for (var si = 0; si < cells.length; si++) {
      var cx3 = cx + pad + si * (cw3 + 4), cy3 = sgy + 20;
      var isToday = (si === sg.streak % cells.length) && !sg.signedToday;
      var done = (sg.signedToday ? ((sg.streak - 1) % cells.length) + 1 : sg.streak % cells.length) > si;
      fillRR(c, cx3, cy3, cw3, 30, 6,
        done ? 'rgba(230,189,124,.22)' : isToday ? 'rgba(230,189,124,.10)' : 'rgba(255,255,255,.03)',
        isToday ? 'rgba(230,189,124,.6)' : 'rgba(255,255,255,.08)', 1);
      spaced(c, T.signDay + (si + 1), cx3 + cw3 / 2, cy3 + 9, 8.5, done ? V.gold : V.muted, 0, 'center', '400');
      spaced(c, T.signPlus + cells[si], cx3 + cw3 / 2, cy3 + 21, 9, done || isToday ? V.gold : V.muted, 0, 'center', '600');
    }
    /* 按钮从底部向上排布：开始 / 看广告补给 / 侧边栏复访 */
    var goY = cy + chh - 26 - 44;
    var daY = goY - 8 - 36;
    var sbY = daY - 8 - 44;
    mainBtn(c, cx + pad, goY, iw, 44, T.dailyGo, hot, 'dailyGo');
    fillRR(c, cx + pad, daY, iw, 36, 3, 'rgba(255,255,255,.05)', 'rgba(230,189,124,.4)', 1);
    spaced(c, T.dailyAd, cx + pad + iw / 2, daY + 18, 12.5, V.gold, 1, 'center', '600');
    hot.push({ id: 'dailyAd', x: cx + pad, y: daY, w: iw, h: 36 });
    var sbLabel = (S.daily && S.daily.sidebarDone) ? T.dailySidebarDone : T.dailySidebar;
    mainBtn(c, cx + pad, sbY, iw, 44, sbLabel, hot, 'dailySidebar');
  }

  /* ---------------- 复活（看广告原地再抛） ---------------- */
  function drawRevive(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(6,10,12,.55)', 'rgba(6,10,12,.82)');
    var cw = Math.min(380, W * 0.9), chh = Math.min(320, H * 0.82);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
    var pad = 26, iw = cw - pad * 2;
    fillRR(c, cx + pad, cy + 26, 92, 22, 999,
      lin(c, cx + pad, cy + 26, cx + pad, cy + 48, [[0, '#f2d49b'], [1, '#cf9f5c']]));
    spaced(c, T.reviveTitle, cx + pad + 46, cy + 37, 10.5, '#1d150b', 2.5, 'center', '400');
    spaced(c, T.reviveTitle, cx + pad, cy + 74, 24, '#f7ead4', 5, 'left', '400');
    c.font = '400 12px ' + FONT; c.fillStyle = 'rgba(219,231,228,.62)';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    var d = T.reviveDesc, dx = cx + pad, dy = cy + 108, dl = '';
    for (var j = 0; j < d.length; j++) {
      if (c.measureText(dl + d[j]).width > iw) { c.fillText(dl, dx, dy); dy += 20; dl = ''; }
      dl += d[j];
    }
    if (dl) c.fillText(dl, dx, dy);
    var by = cy + chh - 22 - 44, bw = iw, bh = 44;
    if (A.hasAd()) mainBtn(c, cx + pad, by, bw, bh, T.reviveAd, hot, 'reviveAd');
    else mainBtn(c, cx + pad, by, bw, bh, T.reviveFree, hot, 'reviveFree');
    ghostBtn(c, cx + pad, by - 10 - 36, iw, 36, T.reviveClose, hot, 'reviveClose');
  }

  /* ---------------- 运营中心（排行 / 赛季 / 成就 / 福利） ---------------- */
  function drawOps(c, S, W, H, hot) {
    dim(c, W, H, 'rgba(6,10,12,.55)', 'rgba(6,10,12,.82)');
    var cw = Math.min(480, W * 0.95), chh = Math.min(H * 0.94, 560);
    var cx = (W - cw) / 2, cy = (H - chh) / 2, pad = 24, iw = cw - pad * 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.97)'], [1, 'rgba(12,17,20,.98)']]));
    spaced(c, T.opsTitle, cx + pad, cy + 30, 20, '#f7ead4', 4, 'left', '600');
    /* 关闭按钮 */
    fillRR(c, cx + cw - pad - 26, cy + 16, 26, 26, 6, 'rgba(255,255,255,.06)', 'rgba(255,255,255,.14)', 1);
    spaced(c, '×', cx + cw - pad - 13, cy + 29, 16, V.muted, 0, 'center', '400');
    hot.push({ id: 'opsClose', x: cx + cw - pad - 26, y: cy + 16, w: 26, h: 26 });
    /* 标签栏 */
    var tabs = [['task', T.tabTask], ['season', T.tabSeason], ['rank', T.rankTitle], ['ach', T.tabAch], ['gear', T.gearTitle], ['reward', T.tabReward]];
    var tabIds = ['opsTabTask', 'opsTabSeason', 'opsTabRank', 'opsTabAch', 'opsTabGear', 'opsTabReward'];
    var tw = (iw - 20) / 6, ty = cy + 48;
    for (var t = 0; t < tabs.length; t++) {
      tabBtn(c, cx + pad + t * (tw + 4), ty, tw, 32, tabs[t][1], S.opsTab === tabs[t][0], hot, tabIds[t]);
    }
    var top = ty + 44, bottom = cy + chh - 18;
    if (S.opsTab === 'task') drawOpsTask(c, S, hot, cx, pad, iw, top, bottom);
    else if (S.opsTab === 'season') drawOpsSeason(c, S, hot, cx, pad, iw, top, bottom);
    else if (S.opsTab === 'gear') drawOpsGear(c, S, hot, cx, pad, iw, top, bottom);
    else if (S.opsTab === 'rank') drawOpsRank(c, S, hot, cx, pad, iw, top, bottom);
    else if (S.opsTab === 'ach') drawOpsAch(c, S, hot, cx, pad, iw, top, bottom);
    else drawOpsReward(c, S, hot, cx, pad, iw, top, bottom);
  }

  function drawOpsTask(c, S, hot, cx, pad, iw, top, bottom) {
    var list = CFG.ops.quests;
    var q = (S.quests && S.quests.items && S.quests.items.length === list.length) ? S.quests : null;
    spaced(c, T.taskTitle, cx + pad, top + 10, 13, V.gold, 1, 'left', '600');
    var y = top + 32;
    for (var i = 0; i < list.length; i++) {
      var d = list[i], it = q ? q.items[i] : { prog: 0, claimed: false };
      fillRR(c, cx + pad, y, iw, 56, 8, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.08)', 1);
      spaced(c, d.label, cx + pad + 12, y + 16, 12.5, V.text, 1, 'left', '400');
      spaced(c, '+' + d.reward, cx + pad + iw - 84, y + 16, 11.5, V.gold, 0.5, 'right', '600', true);
      var pw = iw - 110;
      fillRR(c, cx + pad + 12, y + 32, pw, 7, 2, 'rgba(255,255,255,.10)');
      var pr = Math.min(1, it.prog / d.goal);
      if (pr > 0) fillRR(c, cx + pad + 12, y + 32, pw * pr, 7, 2,
        lin(c, cx + pad, 0, cx + pad + pw, 0, [[0, V.progA], [1, V.progC]]));
      spaced(c, Math.min(it.prog, d.goal) + '/' + d.goal, cx + pad + iw - 84, y + 34, 10, V.muted, 0.5, 'right', '400', true);
      var bw = 64, bx = cx + pad + iw - bw - 8, byy = y + 26;
      if (it.claimed) ghostBtn(c, bx, byy, bw, 26, T.taskClaimed, hot, 'noop', false);
      else if (it.prog >= d.goal) mainBtn(c, bx, byy, bw, 26, T.taskClaim, hot, 'taskClaim' + i);
      else ghostBtn(c, bx, byy, bw, 26, T.taskClaim, hot, 'noop', false);
      y += 64;
    }
  }

  function drawOpsSeason(c, S, hot, cx, pad, iw, top, bottom) {
    var O = CFG.ops, tiers = O.season.tiers, pts = S.season ? S.season.points : 0;
    spaced(c, T.seasonTitle + ' ' + (S.season ? S.season.id : ''), cx + pad, top + 10, 13, V.gold, 1, 'left', '600');
    var dl = (G.Ops ? G.Ops.seasonDaysLeft() : 0);
    spaced(c, dl + ' ' + T.seasonDaysLeft, cx + pad + iw, top + 10, 12, V.muted, 1, 'right', '400', true);
    spaced(c, T.seasonProgress + ' ' + pts, cx + pad, top + 36, 12, V.text, 1, 'left', '400');
    var prev = 0, nextTier = null;
    for (var i = 0; i < tiers.length; i++) {
      if (pts >= tiers[i].points) prev = tiers[i].points;
      else { nextTier = tiers[i]; break; }
    }
    var range = nextTier ? (nextTier.points - prev) : 1;
    var prog = nextTier ? clamp((pts - prev) / range, 0, 1) : 1;
    fillRR(c, cx + pad, top + 50, iw, 8, 2, 'rgba(255,255,255,.10)');
    if (prog > 0) fillRR(c, cx + pad, top + 50, iw * prog, 8, 2,
      lin(c, cx + pad, 0, cx + pad + iw, 0, [[0, V.progA], [1, V.progC]]));
    if (nextTier) spaced(c, '距下一档还差 ' + (nextTier.points - pts) + ' 分', cx + pad + iw, top + 74, 11, V.muted, 0.5, 'right', '400', true);
    var ry = top + 92;
    for (var k = 0; k < tiers.length; k++) {
      var ti = tiers[k], got = pts >= ti.points, claimed = S.season && S.season.claimed && S.season.claimed[k];
      fillRR(c, cx + pad, ry, iw, 38, 8, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.08)', 1);
      spaced(c, ti.label, cx + pad + 12, ry + 14, 12.5, V.text, 1, 'left', '400');
      spaced(c, (got ? '已达成 ' : '需 ' + ti.points + ' 分'), cx + pad + 12, ry + 28, 10.5, got ? V.gold : V.muted, 0.5, 'left', '400');
      var bw = 64, bx = cx + pad + iw - bw - 8, byy = ry + 5;
      if (claimed) ghostBtn(c, bx, byy, bw, 28, T.seasonClaimed, hot, 'noop', false);
      else if (got) mainBtn(c, bx, byy, bw, 28, T.seasonClaim, hot, 'seasonClaim' + k);
      else ghostBtn(c, bx, byy, bw, 28, T.seasonClaim, hot, 'noop', false);
      ry += 44;
    }
  }

  function drawOpsRank(c, S, hot, cx, pad, iw, top, bottom) {
    var lb = S.leaderboard || {}, mode = lb.mode || 'friend';
    spaced(c, T.rankMyBest + ' ' + (lb.best || S.bestScore), cx + pad, top + 10, 12.5, V.text, 1, 'left', '400');
    spaced(c, T.rankMyRank + ' ' + (lb.rank ? ('# ' + lb.rank) : '—'), cx + pad + iw, top + 10, 12.5, V.gold, 1, 'right', '600', true);
    var tw = (iw - 8) / 2, ty = top + 24;
    tabBtn(c, cx + pad, ty, tw, 28, T.rankFriends, mode !== 'all', hot, 'rankFriend');
    tabBtn(c, cx + pad + tw + 8, ty, tw, 28, T.rankAll, mode === 'all', hot, 'rankAll');
    var ly = ty + 42;
    if (lb.loading) { spaced(c, '加载中…', cx + pad + iw / 2, ly + 20, 12, V.muted, 1, 'center', '400'); return; }
    var ents = lb.entries || [];
    if (!ents.length) {
      spaced(c, T.rankEmpty, cx + pad + iw / 2, ly + 16, 12, V.muted, 1, 'center', '400');
      if (lb.note) { c.font = '400 10.5px ' + FONT; c.fillStyle = 'rgba(159,176,173,.7)';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lb.note, cx + pad + iw / 2, ly + 40); }
      return;
    }
    var maxRows = Math.max(1, Math.floor((bottom - ly) / 30));
    for (var i = 0; i < ents.length && i < maxRows; i++) {
      var e = ents[i];
      fillRR(c, cx + pad, ly, iw, 26, 6, i < 3 ? 'rgba(230,189,124,.10)' : 'rgba(255,255,255,.03)');
      spaced(c, '#' + (i + 1), cx + pad + 10, ly + 13, 12, i < 3 ? V.gold : V.muted, 1, 'left', '600', true);
      spaced(c, e.name, cx + pad + 40, ly + 13, 12, V.text, 0.5, 'left', '400');
      spaced(c, '' + e.score, cx + pad + iw - 10, ly + 13, 12, V.gold, 0.3, 'right', '600', true);
      ly += 30;
    }
  }

  function drawOpsAch(c, S, hot, cx, pad, iw, top, bottom) {
    var list = CFG.ops.achievements, cols = (iw > 320 ? 2 : 1);
    var gap = 8, cw2 = (iw - gap * (cols - 1)) / cols, ch2 = 64;
    for (var i = 0; i < list.length; i++) {
      var a = list[i], st = (S.achievements && S.achievements[a.id]) || { unlocked: false, claimed: false };
      var col = i % cols, row = Math.floor(i / cols);
      var gx = cx + pad + col * (cw2 + gap), gy = top + row * (ch2 + gap);
      var unlocked = st.unlocked;
      fillRR(c, gx, gy, cw2, ch2, 8, unlocked ? 'rgba(230,189,124,.08)' : 'rgba(255,255,255,.02)',
        unlocked ? 'rgba(230,189,124,.3)' : 'rgba(255,255,255,.08)', 1);
      spaced(c, a.name, gx + 10, gy + 16, 12.5, unlocked ? '#f7ead4' : V.muted, 1, 'left', '600');
      c.font = '400 9.5px ' + FONT; c.fillStyle = 'rgba(159,176,173,.75)';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      var dl = '', dy = gy + 32;
      for (var j = 0; j < a.desc.length; j++) {
        if (c.measureText(dl + a.desc[j]).width > cw2 - 20) { c.fillText(dl, gx + 10, dy); dy += 13; dl = ''; }
        dl += a.desc[j];
      }
      if (dl) c.fillText(dl, gx + 10, dy);
      var bw = 50, bx = gx + cw2 - bw - 8, byy = gy + ch2 - 30;
      if (st.claimed) ghostBtn(c, bx, byy, bw, 22, T.achGot, hot, 'noop', false);
      else if (unlocked) mainBtn(c, bx, byy, bw, 22, T.achClaim, hot, 'achClaim' + a.id);
      else ghostBtn(c, bx, byy, bw, 22, T.achLocked, hot, 'noop', false);
    }
  }

  function drawOpsReward(c, S, hot, cx, pad, iw, top, bottom) {
    spaced(c, T.rewardTitle, cx + pad, top + 10, 13, V.gold, 1, 'left', '600');
    var items = [
      [T.rewardGolden, 'rewardGolden'],
      [T.rewardDouble, 'rewardDouble'],
      [T.rewardSupply, 'rewardSupply']
    ];
    var y = top + 28;
    for (var i = 0; i < items.length; i++) {
      fillRR(c, cx + pad, y, iw, 44, 8, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.08)', 1);
      spaced(c, items[i][0], cx + pad + 14, y + 22, 12.5, V.text, 1, 'left', '400');
      var bw = 86, bx = cx + pad + iw - bw - 10, byy = y + 8;
      mainBtn(c, bx, byy, bw, 28, '看广告', hot, items[i][1]);
      y += 52;
    }
    /* 订阅召回 */
    var sy = y + 6;
    fillRR(c, cx + pad, sy, iw, 86, 8, 'rgba(255,255,255,.03)', 'rgba(255,255,255,.08)', 1);
    spaced(c, T.subTitle, cx + pad + 14, sy + 18, 12.5, V.gold, 1, 'left', '600');
    c.font = '400 10.5px ' + FONT; c.fillStyle = 'rgba(219,231,228,.6)';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    var dl = '', dy = sy + 38;
    for (var k = 0; k < T.subDesc.length; k++) {
      if (c.measureText(dl + T.subDesc[k]).width > iw - 28) { c.fillText(dl, cx + pad + 14, dy); dy += 16; dl = ''; }
      dl += T.subDesc[k];
    }
    if (dl) c.fillText(dl, cx + pad + 14, dy);
    var btnLabel = S.subscribe && S.subscribe.authorized ? T.subDone : T.subBtn;
    var bw2 = 92, bx2 = cx + pad + iw - bw2 - 10, by2 = sy + 86 - 34;
    if (S.subscribe && S.subscribe.authorized) ghostBtn(c, bx2, by2, bw2, 26, btnLabel, hot, 'noop', false);
    else mainBtn(c, bx2, by2, bw2, 26, btnLabel, hot, 'subBtn');
  }

  /* ---------------- 抄网小游戏 ---------------- */
  function drawNet(c, S, W, H, hot) {
    var n = S.net; if (!n) return;
    dim(c, W, H, 'rgba(6,10,12,.30)', 'rgba(6,10,12,.62)');
    var cw = Math.min(360, W * 0.9), chh = Math.min(300, H * 0.72);
    var cx = (W - cw) / 2, cy = (H - chh) / 2;
    glass(c, cx, cy, cw, chh, 4,
      lin(c, cx, cy, cx, cy + chh, [[0, 'rgba(20,28,32,.95)'], [1, 'rgba(12,17,20,.97)']]));
    spaced(c, T.netTitle, W / 2, cy + 34, 22, V.gold, 4, 'center', '700');
    if (n.rec) spaced(c, n.rec.name, W / 2, cy + 62, 13, V.text, 1.5, 'center', '400');
    var tw = cw - 56, tx = cx + 28, ty = cy + 108, th = 26;
    fillRR(c, tx, ty, tw, th, 13, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.16)', 1);
    var zw = n.zw * tw, zx = tx + n.zone * tw - zw / 2;
    fillRR(c, zx, ty, zw, th, 13, 'rgba(110,200,140,.34)', 'rgba(150,225,175,.75)', 1);
    var mx = tx + n.marker * tw;
    c.save(); c.shadowColor = 'rgba(255,255,255,.8)'; c.shadowBlur = 8;
    c.fillStyle = '#ffffff'; c.fillRect(mx - 1.5, ty - 8, 3, th + 16); c.restore();
    var left = Math.max(0, CFG.extra.net.timeLimit - n.t);
    spaced(c, T.netTimeLeft + ' ' + left.toFixed(1) + 's', W / 2, ty + th + 22, 11, V.muted, 1, 'center', '400', true);
    if (!n.done) {
      spaced(c, T.netHint, W / 2, ty + th + 50, 12, 'rgba(234,241,238,.78)', 1, 'center', '400');
    } else {
      var msg = n.result === 'perfect' ? T.netPerfect : (n.result === 'good' ? T.netGood : T.netFail);
      var col = n.result === 'fail' ? '#ff8a6b' : V.gold;
      spaced(c, msg, W / 2, ty + th + 50, 16, col, 2, 'center', '700');
      if (S.netBonus) spaced(c, T.netBonus + ' +' + S.netBonus, W / 2, ty + th + 76, 12, V.gold, 1, 'center', '600', true);
    }
  }

  /* ---------------- 钓具（运营中心 · 装备页） ---------------- */
  function drawOpsGear(c, S, hot, cx, pad, iw, top, bottom) {
    var list = CFG.extra.gear;
    spaced(c, T.gearTitle, cx + pad, top + 10, 13, V.gold, 1, 'left', '600');
    var y = top + 32;
    for (var i = 0; i < list.length; i++) {
      var g = list[i], lv = G.Extra.gearLevel(g.id), cost = G.Extra.upgradeCost(g.id);
      fillRR(c, cx + pad, y, iw, 62, 8, 'rgba(255,255,255,.035)', 'rgba(255,255,255,.08)', 1);
      spaced(c, g.name, cx + pad + 12, y + 16, 12.5, V.text, 1, 'left', '600');
      spaced(c, g.desc, cx + pad + 12, y + 33, 10.5, V.muted, 0.5, 'left', '400');
      spaced(c, T.gearLevel + (lv + 1) + ' ' + g.levels[lv] + ' · ' + g.effects[lv],
        cx + pad + 12, y + 50, 10.5, V.gold, 0.4, 'left', '600');
      var bw = 74, bx = cx + pad + iw - bw - 8, byy = y + 16;
      if (cost === null) ghostBtn(c, bx, byy, bw, 30, T.gearMax, hot, 'noop', false);
      else if (S.score >= cost) mainBtn(c, bx, byy, bw, 30, T.gearUpgrade + ' ' + cost, hot, 'gearUp_' + g.id);
      else ghostBtn(c, bx, byy, bw, 30, T.gearUpgrade + ' ' + cost, hot, 'noop', false);
      y += 70;
    }
    spaced(c, '升级消耗积分并永久生效', cx + pad, y + 8, 10.5, V.muted, 0.5, 'left', '400');
  }

  /* ---------------- 主入口 ---------------- */
  function draw(S) {
    var c = A.ctx, W = S.W, H = S.H;
    if (!c || !W || !H) return [];
    A.clear();
    A.resetTransform(1);
    var hot = [];
    drawScene(c, S, W, H);
    if (S.modal !== 'START') drawHUD(c, S, W, H, hot);
    if (S.modal === 'START') drawStart(c, S, W, H, hot);
    else if (S.modal === 'RESULT') drawResult(c, S, W, H, hot);
    else if (S.modal === 'RECORDS') drawRecords(c, S, W, H, hot);
    else if (S.modal === 'ALBUM') drawAlbum(c, S, W, H, hot);
    else if (S.modal === 'DAILY') drawDaily(c, S, W, H, hot);
    else if (S.modal === 'REVIVE') drawRevive(c, S, W, H, hot);
    else if (S.modal === 'OPS') drawOps(c, S, W, H, hot);
    /* 抄网小游戏（覆盖在场景之上） */
    if (S.mode === 'NET') drawNet(c, S, W, H, hot);
    S.hotspots = hot;
    return hot;
  }

  G.Render = { draw: draw };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.Render;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
