/* =============================================================
 * main.js —— 启动入口与主循环
 * 抖音小游戏：由根目录 game.js 通过 require 触发；
 * 浏览器预览：由 index.html 内联脚本加载后自动启动。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var A = G.Adapter, Game = G.Game, CFG = G.CFG;

  function hideLoading() {
    if (A && A.isMiniGame) return;
    try {
      var el = document.getElementById('loading');
      if (el) el.style.display = 'none';
    } catch (e) {}
  }

  function bindKeyboard() {
    if (A && A.isMiniGame) return;
    var down = false;
    window.addEventListener('keydown', function (e) {
      if (e.code !== 'Space' && e.key !== ' ') return;
      e.preventDefault();
      if (down) return;
      down = true;
      var S = Game.state;
      if (S.modal === 'START') Game.start();
      else if (S.modal === 'RESULT') Game.closeResult();
      else if (S.modal === 'RECORDS') Game.closeRecords();
      else Game.pointerDown({ x: S.W / 2, y: S.H * 0.5 });
    });
    window.addEventListener('keyup', function (e) {
      if (e.code !== 'Space' && e.key !== ' ') return;
      e.preventDefault();
      down = false;
      Game.pointerUp();
    });
  }

  function boot() {
    try {
      /* 若已在 CFG.ops.adUnitId 填入抖音后台「激励视频」广告位，则初始化广告；
         留空（占位）时入口自动隐藏，绝不强制观看。 */
      if (CFG.ops && CFG.ops.adUnitId) A.initAd(CFG.ops.adUnitId);
      Game.init();
      hideLoading();
      bindKeyboard();
      var last = A.now();
      function loop() {
        var t = A.now();
        var dt = (t - last) / 1000;
        last = t;
        if (dt < 0) dt = 0;
        if (dt > 0.05) dt = 0.05;   // 切后台回来后的大跳变保护（与原版一致）
        Game.update(dt);
        Game.draw();
        A.raf(loop);
      }
      A.raf(loop);
      G.__booted = true;
      if (typeof console !== 'undefined' && console.info) {
        console.info('[' + CFG.name + '] v' + CFG.version + ' 启动完成 · ' +
          (A.isMiniGame ? '抖音小游戏运行时' : '浏览器预览模式'));
      }
    } catch (err) {
      if (typeof console !== 'undefined' && console.error) console.error(err);
      var mini = !!(A && A.isMiniGame);
      if (!mini) {
        try {
          var el = document.getElementById('loading');
          if (el) {
            el.style.display = 'block';
            el.textContent = '启动失败：' + ((err && err.message) || String(err));
          }
        } catch (e) {}
      }
    }
  }

  G.boot = boot;
  boot();
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
