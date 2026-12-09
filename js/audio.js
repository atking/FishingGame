/* =============================================================
 * audio.js —— 程序合成音效（对齐原版 Sound 接口）
 * 零音频文件；能力缺失时全部静默降级，不影响玩法。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var A = G.Adapter;

  var Sound = { on: true };
  var lastTick = 0;

  function ctx() { return A.audio(); }

  /** 单个振荡器音符 */
  function tone(freq, dur, opt) {
    if (!Sound.on) return;
    var ac = ctx();
    if (!ac) return;
    opt = opt || {};
    try {
      var o = ac.createOscillator(), gn = ac.createGain();
      o.type = opt.type || 'sine';
      o.frequency.setValueAtTime(freq, ac.currentTime);
      if (opt.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), ac.currentTime + dur);
      var peak = opt.gain === undefined ? 0.10 : opt.gain;
      gn.gain.setValueAtTime(0.0001, ac.currentTime);
      gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), ac.currentTime + Math.min(0.02, dur * 0.3));
      gn.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      o.connect(gn); gn.connect(ac.destination);
      o.start(ac.currentTime); o.stop(ac.currentTime + dur + 0.02);
    } catch (e) {}
  }

  /** 噪声脉冲（水花 / 断线 / 沙沙声） */
  function noise(dur, opt) {
    if (!Sound.on) return;
    var ac = ctx();
    if (!ac) return;
    opt = opt || {};
    try {
      var n = Math.floor(ac.sampleRate * dur);
      if (n < 1) return;
      var buf = ac.createBuffer(1, n, ac.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = ac.createBufferSource(); src.buffer = buf;
      var flt = ac.createBiquadFilter();
      flt.type = opt.hp ? 'highpass' : 'lowpass';
      flt.frequency.value = opt.freq || 900;
      var gn = ac.createGain(); gn.gain.value = opt.gain === undefined ? 0.12 : opt.gain;
      src.connect(flt); flt.connect(gn); gn.connect(ac.destination);
      src.start();
    } catch (e) {}
  }

  Sound.ensure = function () { A.resumeAudio(); };

  Sound.cast = function () { tone(320, 0.18, { to: 760, gain: 0.07, type: 'triangle' }); noise(0.10, { hp: true, freq: 1400, gain: 0.05 }); };
  Sound.splash = function () { noise(0.30, { freq: 1100, gain: 0.16 }); tone(180, 0.22, { to: 90, gain: 0.06 }); };
  Sound.splashSmall = function () { noise(0.16, { freq: 1500, gain: 0.09 }); };
  Sound.bite = function () { tone(880, 0.09, { to: 520, gain: 0.13, type: 'triangle' }); tone(1320, 0.07, { gain: 0.06 }); };
  Sound.success = function () {
    [523, 659, 784, 1047].forEach(function (f, i) {
      A.later(function () { tone(f, 0.26, { gain: 0.09, type: 'triangle' }); }, i * 105);
    });
  };
  Sound.snap = function () { noise(0.09, { hp: true, freq: 2600, gain: 0.20 }); tone(1400, 0.07, { to: 220, gain: 0.10, type: 'square' }); };
  Sound.miss = function () { tone(300, 0.24, { to: 160, gain: 0.08, type: 'sine' }); };
  Sound.slackWarn = function () { tone(240, 0.10, { gain: 0.05, type: 'triangle' }); };
  Sound.strainWarn = function () { tone(620, 0.10, { to: 760, gain: 0.055, type: 'sawtooth' }); };
  Sound.tick = function () {
    var t = A.now();
    if (t - lastTick < 110) return;
    lastTick = t;
    tone(760, 0.035, { gain: 0.025, type: 'square' });
  };

  G.Sound = Sound;
  if (typeof module !== 'undefined' && module.exports) module.exports = Sound;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
