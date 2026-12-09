/* =============================================================
 * adapter.js —— 运行时适配层
 * 同一份核心代码同时运行于「抖音小游戏(tt)」与「浏览器预览」。
 * 抖音小游戏运行时无 DOM / BOM，仅有 tt 系列 API 与 GameGlobal。
 * 本文件把所有平台差异收敛到 Lake.Adapter 一个模块里。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var isMG = (typeof tt !== 'undefined') && (typeof tt.createCanvas === 'function');

  var canvas = null, ctx = null;
  var W = 0, H = 0, dpr = 1, safeTop = 0, safeBottom = 0, sys = {};
  var showOpts = { launch_from: '', location: '', scene: '' };
  var _ac = null;
  var _ad = null;

  /* ---------- 系统与画布 ---------- */
  function readSystem() {
    if (isMG) {
      try { sys = tt.getSystemInfoSync() || {}; } catch (e) { sys = {}; }
      W = sys.windowWidth || sys.screenWidth || 375;
      H = sys.windowHeight || sys.screenHeight || 667;
      dpr = Math.min(sys.pixelRatio || 1, 3);
      var sa = sys.safeArea || {};
      safeTop = Math.max(0, sa.top || 0);
      safeBottom = Math.max(0, H - (sa.bottom || H));
    } else {
      W = window.innerWidth || 375;
      H = window.innerHeight || 667;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      safeTop = 0;
      safeBottom = 0;
    }
    return { W: W, H: H, dpr: dpr, safeTop: safeTop, safeBottom: safeBottom };
  }

  function makeCanvas() {
    /* 抖音小游戏只有第一次 createCanvas 会返回上屏画布；
       重复调用会创建离屏画布导致画面不再更新，因此这里只创建一次。 */
    if (!canvas) {
      canvas = isMG ? tt.createCanvas() : document.getElementById('game');
      ctx = canvas.getContext('2d');
    }
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (!isMG) {
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
    }
    return ctx;
  }

  /** 每帧开始调用：把绘制坐标系设为「设计坐标 * dpr * scale」 */
  function resetTransform(scale) {
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  }

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  /** 离屏画布：用于原版 drawFish 的鱼形绘制。
      抖音小游戏首次 createCanvas 返回上屏画布，其后调用返回离屏画布。 */
  function offscreen(w, h) {
    try {
      var cv = isMG ? tt.createCanvas() : document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w));
      cv.height = Math.max(1, Math.round(h));
      return cv;
    } catch (e) { return null; }
  }

  /* ---------- 触摸事件（统一为设计坐标下的 x / y，由外部再除 scale） ---------- */
  function xy(e) {
    var t;
    if (e && e.touches && e.touches.length) t = e.touches[0];
    else if (e && e.changedTouches && e.changedTouches.length) t = e.changedTouches[0];
    else t = e;
    if (!t) return null;
    var rect = null;
    if (!isMG && canvas.getBoundingClientRect) {
      try { rect = canvas.getBoundingClientRect(); } catch (err) { rect = null; }
    }
    var cx = (t.clientX !== undefined && t.clientX !== null) ? t.clientX : (t.x || 0);
    var cy = (t.clientY !== undefined && t.clientY !== null) ? t.clientY : (t.y || 0);
    return { x: cx - (rect ? rect.left : 0), y: cy - (rect ? rect.top : 0) };
  }

  function onDown(cb) {
    var f = function (e) { var p = xy(e); if (p) cb(p); };
    if (isMG) {
      tt.onTouchStart(f);
    } else {
      canvas.addEventListener('touchstart', function (e) { e.preventDefault(); f(e); }, { passive: false });
      canvas.addEventListener('mousedown', f);
    }
  }
  function onMove(cb) {
    var f = function (e) { var p = xy(e); if (p) cb(p); };
    if (isMG) {
      tt.onTouchMove(f);
    } else {
      canvas.addEventListener('touchmove', function (e) { e.preventDefault(); f(e); }, { passive: false });
      window.addEventListener('mousemove', f);
    }
  }
  function onUp(cb) {
    var f = function (e) { var p = xy(e); cb(p); };
    if (isMG) {
      tt.onTouchEnd(f);
      tt.onTouchCancel(function () { cb(null); });
    } else {
      canvas.addEventListener('touchend', function (e) { e.preventDefault(); f(e); }, { passive: false });
      canvas.addEventListener('touchcancel', function () { cb(null); });
      window.addEventListener('mouseup', f);
      window.addEventListener('blur', function () { cb(null); });
    }
  }

  /* ---------- 存储（本地存档，不上传任何数据） ---------- */
  function get(key, def) {
    try {
      var v = isMG ? tt.getStorageSync(key) : window.localStorage.getItem(key);
      if (v === undefined || v === null || v === '') return def;
      return isMG ? v : JSON.parse(v);
    } catch (e) { return def; }
  }
  function set(key, val) {
    try {
      if (isMG) tt.setStorageSync(key, val);
      else window.localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* 存储不可用时静默降级，不影响游戏 */ }
  }

  /* ---------- 音频上下文（能力缺失时静音降级） ---------- */
  function audio() {
    if (_ac) return _ac;
    try {
      if (isMG) {
        if (typeof tt.createWebAudioContext === 'function') _ac = tt.createWebAudioContext();
        else if (typeof AudioContext !== 'undefined') _ac = new AudioContext();
      } else {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) _ac = new AC();
      }
    } catch (e) { _ac = null; }
    return _ac;
  }
  function resumeAudio() {
    var a = audio();
    try { if (a && a.state === 'suspended' && a.resume) a.resume(); } catch (e) {}
  }

  /* ---------- 生命周期（onShow 必须在 game.js 运行时机同步监听） ---------- */
  function onShow(cb) {
    if (isMG && typeof tt.onShow === 'function') {
      tt.onShow(function (op) {
        showOpts = op || {};
        cb(showOpts);
      });
    } else if (!isMG) {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) cb(showOpts);
      });
      cb(showOpts);
    }
  }
  function onHide(cb) {
    if (isMG && typeof tt.onHide === 'function') tt.onHide(cb);
    else document.addEventListener('visibilitychange', function () { if (document.hidden) cb(); });
  }
  function launchInfo() { return showOpts; }
  /** 是否由「抖音首页侧边栏」启动（必接复访能力的判定依据） */
  function isFromSidebar() {
    var o = showOpts || {};
    return o.location === 'sidebar_card' || o.scene === '021036' ||
      (o.launch_from === 'homepage' && o.location === 'sidebar_card');
  }

  /* ---------- 必接能力：侧边栏复访 ---------- */
  function toSidebar(cb) {
    if (isMG && typeof tt.navigateToScene === 'function') {
      try {
        tt.navigateToScene({
          scene: 'sidebar',
          success: function () { cb && cb(true); },
          fail: function () { cb && cb(false); }
        });
      } catch (e) { cb && cb(false); }
    } else {
      cb && cb('preview');   // 浏览器预览：模拟跳转成功
    }
  }

  /* ---------- 可选能力：激励视频（未配置广告位则入口不展示） ---------- */
  function initAd(unitId) {
    if (!isMG || !unitId || typeof tt.createRewardedVideoAd !== 'function') return false;
    try {
      _ad = tt.createRewardedVideoAd({ adUnitId: unitId });
      return true;
    } catch (e) { _ad = null; return false; }
  }
  function hasAd() { return !!_ad; }
  function showAd(onReward, onFail) {
    if (!_ad) { onFail && onFail(); return; }
    try {
      var done = false;
      if (_ad.offClose) _ad.offClose();
      _ad.onClose(function (res) {
        if (!done && res && res.isEnded) { done = true; onReward && onReward(); }
        else if (!done) { done = true; onFail && onFail(); }
      });
      if (_ad.onError) _ad.onError(function () { if (!done) { done = true; onFail && onFail(); } });
      var p = _ad.show();
      if (p && p.catch) {
        p.catch(function () {
          try { _ad.load().then(function () { return _ad.show(); }).catch(function () { onFail && onFail(); }); }
          catch (err) { onFail && onFail(); }
        });
      }
    } catch (e) { onFail && onFail(); }
  }

  /* ---------- 可选能力：分享（不强制、不影响核心玩法） ---------- */
  function share(text, cb) {
    if (isMG && typeof tt.shareAppMessage === 'function') {
      try { tt.shareAppMessage({ title: text, desc: '湖畔垂钓 · 轻钓鱼', channel: 'video' }); cb && cb(true); }
      catch (e) { cb && cb(false); }
    } else { cb && cb('preview'); }
  }
  function onShare(cb) {
    if (isMG && typeof tt.onShareAppMessage === 'function') {
      try { tt.onShareAppMessage(function () {
        return cb && cb() || { title: '湖畔垂钓 · 轻钓鱼', desc: '清晨的湖面很安静，只等一次咬口' };
      }); } catch (e) {}
    }
  }

  /* ---------- 可选能力：订阅消息召回（用户主动授权，用于主动触达） ---------- */
  function requestSubscribe(tmplIds, cb) {
    if (isMG && typeof tt.requestSubscribeMessage === 'function') {
      try {
        tt.requestSubscribeMessage({
          tmplIds: tmplIds || [],
          success: function () { cb && cb(true); },
          fail: function () { cb && cb(false); }
        });
      } catch (e) { cb && cb(false); }
    } else { cb && cb('preview'); }
  }

  /* ---------- 可选能力：开放数据域 · 好友/全服排行榜 ---------- */
  function setCloudStorage(key, value, cb) {
    if (isMG && typeof tt.setUserCloudStorage === 'function') {
      try {
        tt.setUserCloudStorage({
          KVDataList: [{ key: key, value: String(value) }],
          success: function () { cb && cb(true); },
          fail: function () { cb && cb(false); }
        });
      } catch (e) { cb && cb(false); }
    } else { cb && cb('preview'); }
  }
  function getCloudStorageByRelation(keyList, type, cb) {
    if (isMG && typeof tt.getCloudStorageByRelation === 'function') {
      try {
        tt.getCloudStorageByRelation({
          keyList: keyList || [],
          type: type || 'friend',
          success: function (res) { cb && cb(null, res && res.data ? res.data : []); },
          fail: function () { cb && cb('fail', []); }
        });
      } catch (e) { cb && cb('fail', []); }
    } else { cb && cb('preview', []); }
  }

  /* ---------- 其它 ----------
   * vibrate(ms, intensity)
   *   intensity: 0~1，越大震动越强（用于「越难钓的鱼力反馈越大」）
   *   - 抖音小游戏：用 tt.vibrateShort 的 light/medium/heavy 三档分级；
   *     最难钓的鱼（intensity≥0.8）追加一记，强化「搏斗」手感。
   *   - 浏览器：用 navigator.vibrate 的模式数组（多段）表达强度层级。
   *   桌面浏览器及不支持的设备静默降级，不会报错。 */
  function vibrate(ms, intensity) {
    try {
      intensity = (typeof intensity === 'number') ? intensity : 0;
      if (isMG) {
        if (typeof tt.vibrateShort === 'function') {
          var t = 'light';
          if (intensity >= 0.66) t = 'heavy';
          else if (intensity >= 0.33) t = 'medium';
          tt.vibrateShort({ type: t });
          // 最难钓的大物：再补一记，形成「双震」搏斗感
          if (intensity >= 0.8) {
            if (typeof tt.vibrateLong === 'function') {
              later(function () { try { tt.vibrateLong(); } catch (e) {} }, 130);
            } else {
              later(function () { try { tt.vibrateShort({ type: 'medium' }); } catch (e) {} }, 130);
            }
          }
        }
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        var p;
        if (intensity >= 0.8) p = [110, 50, 110, 50, 110];   // 最难：三连长震
        else if (intensity >= 0.55) p = [80, 40, 80];         // 难：双震
        else if (intensity >= 0.3) p = [55];                  // 中等：单震
        else p = [25];                                        // 易：轻点
        navigator.vibrate(p);
      }
    } catch (e) {}
  }
  function now() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }
  function raf(cb) {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(cb);
    else g.setTimeout(function () { cb(now()); }, 16);
  }
  function later(fn, ms) { return g.setTimeout(fn, ms); }
  function onResize(cb) {
    if (isMG && typeof tt.onWindowResize === 'function') tt.onWindowResize(cb);
    else window.addEventListener('resize', cb);
  }

  G.Adapter = {
    isMiniGame: isMG,
    get canvas() { return canvas; },
    get ctx() { return ctx; },
    get W() { return W; },
    get H() { return H; },
    get dpr() { return dpr; },
    get safeTop() { return Math.max(0, safeTop); },
    get safeBottom() { return Math.max(0, safeBottom); },
    readSystem: readSystem, makeCanvas: makeCanvas,
    resetTransform: resetTransform, clear: clear, offscreen: offscreen,
    onDown: onDown, onMove: onMove, onUp: onUp,
    get: get, set: set,
    audio: audio, resumeAudio: resumeAudio,
    onShow: onShow, onHide: onHide, launchInfo: launchInfo, isFromSidebar: isFromSidebar,
    toSidebar: toSidebar,
    initAd: initAd, hasAd: hasAd, showAd: showAd,
    share: share, onShare: onShare, requestSubscribe: requestSubscribe,
    setCloudStorage: setCloudStorage, getCloudStorageByRelation: getCloudStorageByRelation,
    vibrate: vibrate,
    now: now, raf: raf, later: later, onResize: onResize
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = G.Adapter;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
