/* =============================================================
 * extra.js —— 玩法扩充模块（打破「只会钓鱼」的单调感）
 *
 * 六大玩法：
 *  1. 钓位决策：4 个钓位，各自偏好不同鱼种，选错钓不到想要的鱼
 *  2. 天气 ×4：晴 / 多云 / 雨 / 雾，按 3 小时时间桶确定性轮换
 *  3. 时段 ×4：清晨 / 正午 / 黄昏 / 夜钓，改变咬口、稀有权重与画面明暗
 *  4. 杂物：偶尔钓到水草 / 旧靴子 / 空罐，给少量积分，不进图鉴
 *  5. 鱼群事件：短时间内连续几竿必中稀有鱼并加成
 *  6. 钓具养成：鱼竿 / 鱼线 / 鱼钩各 3 级，用积分升级并真实生效
 *  7. 抄网小游戏：大鱼起身后卡时机抄网，成功给额外积分
 *
 * 设计约束：纯本地、零网络、零素材；不改动原版九状态状态机结构，
 * 所有新能力都是对既有机制的「加维度」而非「改手感」。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var A = G.Adapter, CFG = G.CFG, T = CFG.text, E = CFG.extra;

  var save = function () {};
  function S() { return G.Game ? G.Game.state : null; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function hoursNow() { return Date.now() / 3600000; }

  /* ---------------- 钓位 ---------------- */
  function spotCfg() {
    var st = S(); if (!st || !st.extra) return E.spots[0];
    for (var i = 0; i < E.spots.length; i++) if (E.spots[i].id === st.extra.spot) return E.spots[i];
    return E.spots[0];
  }
  function setSpot(id) {
    var st = S(); if (!st || !st.extra) return;
    for (var i = 0; i < E.spots.length; i++) {
      if (E.spots[i].id === id) { st.extra.spot = id; save(); return true; }
    }
    return false;
  }
  /** 该鱼种在当前钓位的权重系数 */
  function spotWeight(sp) {
    var cfg = spotCfg();
    if (!cfg || !sp) return 1;
    return cfg.pref.indexOf(sp.id) >= 0 ? cfg.mult : E.spotOtherMult;
  }
  /** 钓位对最佳抛投距离的修正（米） */
  function spotDistBias() {
    var cfg = spotCfg();
    return (cfg && E.spotDistBias[cfg.id]) || 0;
  }

  /* ---------------- 天气 / 时段 ---------------- */
  function weather() {
    var bucket = Math.floor(hoursNow() / E.weatherHours);
    return E.weather[((bucket % E.weather.length) + E.weather.length) % E.weather.length];
  }
  function timeOfDay() {
    var h = new Date().getHours();
    if (h >= 5 && h < 9) return E.times[0];
    if (h >= 9 && h < 16) return E.times[1];
    if (h >= 16 && h < 20) return E.times[2];
    return E.times[3];
  }
  function env() {
    var w = weather(), tm = timeOfDay();
    return {
      weather: w, time: tm,
      night: tm.dark,                       // 0=白天 1=深夜
      rain: w.id === 'rain',
      fog: w.id === 'fog',
      cloud: w.id === 'cloud' || w.id === 'rain'
    };
  }
  /** 咬口等待倍率：>1 表示等待更短（更活跃） */
  function biteDelay() {
    return weather().bite * timeOfDay().bite;
  }
  /** 稀有鱼权重总倍率（天气 × 时段 × 鱼钩等级） */
  function rareMult() {
    return weather().rare * timeOfDay().rare * hookRareMult();
  }

  /* ---------------- 钓具 ---------------- */
  function gear() {
    var st = S(); if (!st || !st.extra) return { rod: 0, line: 0, hook: 0 };
    return st.extra.gear;
  }
  function gearLevel(id) { return gear()[id] || 0; }
  function gearCfg(id) {
    for (var i = 0; i < E.gear.length; i++) if (E.gear[i].id === id) return E.gear[i];
    return null;
  }
  function upgradeCost(id) {
    var c = gearCfg(id); if (!c) return null;
    var lv = gearLevel(id);
    if (lv >= c.costs.length) return null;
    return c.costs[lv];
  }
  function upgrade(id) {
    var st = S(); if (!st) return false;
    var cost = upgradeCost(id);
    if (cost === null || st.score < cost) return false;
    st.score -= cost;
    st.extra.gear[id] = gearLevel(id) + 1;
    save();
    return true;
  }
  function rodMaxDistance() {
    var lv = gearLevel('rod');
    return CFG.cast.maxDistance + [0, 6, 14][clamp(lv, 0, 2)];
  }
  function snapTension() {
    var lv = gearLevel('line');
    return CFG.fight.snapTension + [0, 0.06, 0.13][clamp(lv, 0, 2)];
  }
  function slackGrace() {
    var lv = gearLevel('line');
    return CFG.fight.slackGrace + [0, 0.4, 0.8][clamp(lv, 0, 2)];
  }
  function hookRareMult() { return [1, 1.2, 1.4][clamp(gearLevel('hook'), 0, 2)]; }
  function hookWaitMult() { return [1, 0.92, 0.85][clamp(gearLevel('hook'), 0, 2)]; }

  /* ---------------- 杂物 / 鱼群 ---------------- */
  function rollJunk() {
    var st = S(); if (!st) return null;
    if (Math.random() >= E.junkChance) return null;
    return E.junk[Math.floor(Math.random() * E.junk.length)];
  }
  function rollSwarm() {
    var st = S(); if (!st || !st.extra) return null;
    if (st.extra.swarm > 0) return null;
    if (Math.random() >= E.swarmChance) return null;
    st.extra.swarm = E.swarmCasts;
    var pool = E.swarmPool;
    var sp = null;
    for (var i = 0; i < CFG.species.length; i++) {
      if (CFG.species[i].id === pool[Math.floor(Math.random() * pool.length)]) { sp = CFG.species[i]; break; }
    }
    st.extra.swarmSpecies = sp ? sp.id : null;
    save();
    return sp;
  }
  function swarmLeft() { var st = S(); return st && st.extra ? st.extra.swarm : 0; }
  function consumeSwarm() {
    var st = S(); if (!st || !st.extra) return;
    if (st.extra.swarm > 0) st.extra.swarm -= 1;
    if (st.extra.swarm <= 0) st.extra.swarmSpecies = null;
    save();
  }
  function swarmSpecies() {
    var st = S(); if (!st || !st.extra || !st.extra.swarmSpecies) return null;
    for (var i = 0; i < CFG.species.length; i++) {
      if (CFG.species[i].id === st.extra.swarmSpecies) return CFG.species[i];
    }
    return null;
  }

  /* ---------------- 抄网小游戏 ---------------- */
  function netStart(rec) {
    var st = S(); if (!st) return false;
    if (!E.net.enabled) return false;
    if (st.extra && st.extra.netUsed && st.extra.netUsed === rec) return false;   // 每条鱼只抄一次
    var N = E.net;
    st.net = {
      on: true, t: 0, marker: 0.5, dir: 1,
      zone: 0.18 + Math.random() * 0.64, zw: N.zoneW, speed: N.speed,
      done: false, result: '', mult: 1, bonus: 0, rec: rec
    };
    if (st.extra) st.extra.netUsed = rec;
    return true;
  }
  function netUpdate(net, dt) {
    if (!net || !net.on || net.done) return;
    net.t += dt;
    net.speed = E.net.speed + net.t * E.net.speedUp;
    net.marker += net.dir * net.speed * dt;
    if (net.marker > 1) { net.marker = 1; net.dir = -1; }
    else if (net.marker < 0) { net.marker = 0; net.dir = 1; }
    if (net.t >= E.net.timeLimit) {
      net.done = true; net.result = 'fail'; net.mult = 1; net.bonus = 0;
    }
  }
  /** 返回 'perfect' | 'good' | 'fail' */
  function netTry(net) {
    if (!net || !net.on || net.done) return null;
    var d = Math.abs(net.marker - net.zone);
    var N = E.net;
    if (d <= N.perfect) { net.done = true; net.result = 'perfect'; net.mult = N.perfectMult; }
    else if (d <= N.zw / 2) { net.done = true; net.result = 'good'; net.mult = N.goodMult; }
    else { net.done = true; net.result = 'fail'; net.mult = 1; }
    net.bonus = net.result === 'fail' ? 0 : Math.round(N.goodScore * net.mult);
    return net.result;
  }
  function netNeeded(rec) {
    if (!E.net.enabled || !rec) return false;
    if (rec.junk) return false;
    return rec.weight >= E.net.minWeight || rec.rarity <= E.net.minRarity;
  }

  /* ---------------- 初始化 ---------------- */
  function init(persist) {
    if (typeof persist === 'function') save = persist;
    var st = S(); if (!st) return;
    if (!st.extra) st.extra = { spot: E.spots[0].id, gear: { rod: 0, line: 0, hook: 0 }, swarm: 0, swarmSpecies: null, netUsed: null, junkCount: 0 };
    if (!st.extra.gear) st.extra.gear = { rod: 0, line: 0, hook: 0 };
    if (!st.extra.spot) st.extra.spot = E.spots[0].id;
    if (typeof st.extra.swarm !== 'number') st.extra.swarm = 0;
    if (typeof st.extra.junkCount !== 'number') st.extra.junkCount = 0;
  }

  G.Extra = {
    init: init,
    spotCfg: spotCfg, setSpot: setSpot, spotWeight: spotWeight, spotDistBias: spotDistBias,
    weather: weather, timeOfDay: timeOfDay, env: env, biteDelay: biteDelay, rareMult: rareMult,
    gear: gear, gearLevel: gearLevel, gearCfg: gearCfg, upgradeCost: upgradeCost, upgrade: upgrade,
    rodMaxDistance: rodMaxDistance, snapTension: snapTension, slackGrace: slackGrace,
    hookRareMult: hookRareMult, hookWaitMult: hookWaitMult,
    rollJunk: rollJunk, rollSwarm: rollSwarm, swarmLeft: swarmLeft, consumeSwarm: consumeSwarm,
    swarmSpecies: swarmSpecies,
    netStart: netStart, netUpdate: netUpdate, netTry: netTry, netNeeded: netNeeded
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.Extra;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
