/* =============================================================
 * game.js —— 玩法状态机（严格 1:1 对齐原版）
 * IDLE | CHARGING | FLY | WAITING | BITE | FIGHT | LANDING | RESULT | RETRIEVE
 * 所有公式、阈值、文案、判定顺序均照搬目标站点。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var A = G.Adapter, CFG = G.CFG, T = CFG.text, Sound = G.Sound;

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, lambda, dt) { return lerp(a, b, 1 - Math.exp(-lambda * dt)); }
  function rand(a, b) { return a + Math.random() * (b - a); }

  /* ---------- 存档（本地、不上传任何数据） ---------- */
  function todayStr() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function loadSave() {
    try {
      var s = A.get('lakeside_save', {});
      if (s && typeof s === 'object') {
        if (typeof s.score === 'number') S.score = s.score;
        if (s.album && typeof s.album === 'object') S.album = s.album;
        if (s.daily && typeof s.daily === 'object') S.daily = s.daily;
        if (s.season && typeof s.season === 'object') S.season = s.season;
        if (s.achievements && typeof s.achievements === 'object') S.achievements = s.achievements;
        if (s.adBuffs && typeof s.adBuffs === 'object') S.adBuffs = s.adBuffs;
        if (typeof s.bestScore === 'number') S.bestScore = s.bestScore;
        if (typeof s.totalCaught === 'number') S.totalCaught = s.totalCaught;
        if (typeof s.bestCombo === 'number') S.bestCombo = s.bestCombo;
        if (s.subscribe && typeof s.subscribe === 'object') S.subscribe = s.subscribe;
        if (s.leaderboard && typeof s.leaderboard === 'object') S.leaderboard = s.leaderboard;
        if (s.quests && typeof s.quests === 'object') S.quests = s.quests;
        if (s.signin && typeof s.signin === 'object') S.signin = s.signin;
        if (s.extra && typeof s.extra === 'object') {
          S.extra = s.extra;
          if (!S.extra.gear) S.extra.gear = { rod: 0, line: 0, hook: 0 };
          if (!S.extra.spot) S.extra.spot = 'shore';
        }
      }
    } catch (e) {}
  }
  function save() {
    try {
      A.set('lakeside_save', {
        score: S.score, album: S.album, daily: S.daily, season: S.season,
        achievements: S.achievements, adBuffs: S.adBuffs, bestScore: S.bestScore,
        totalCaught: S.totalCaught, bestCombo: S.bestCombo,
        subscribe: S.subscribe, leaderboard: S.leaderboard,
        quests: S.quests, signin: S.signin, extra: S.extra
      });
    } catch (e) {}
  }
  /** 稀有度 → 1~5 星（rarity 越小越稀有、星越多） */
  function rarityStars(r) {
    return clamp(Math.round((1.20 - r) / 0.23) + 1, 1, 5);
  }

  var S = {
    mode: 'IDLE', time: 0, power: 0, chargeStart: 0,
    castDir: 0, castDistance: 0, castStart: 0,
    waitLeft: 0, nibbleLeft: 0, nibbleAnim: 0, biteLeft: 0,
    biteSpecies: null, flight: null, fight: null, landing: null,
    retrieveFrom: null, retrieveT: 0,
    records: [], holding: false, hint: '', hintAlert: false,
    message: '', hintLock: 0,
    modal: 'START', lastRecord: null, fishCanvas: null,
    soundOn: true, biteFlash: 0, hotspots: [],
    bobber: null, rodTip: null, camYaw: 0, dragFrom: null,
    aim: null, castTarget: null, didAim: false,
    W: 375, H: 667, dpr: 1, safeTop: 0, safeBottom: 0, compact: true,
    launchFromSidebar: false,
    forceSpecies: null, forceWeight: 0,
    /* 叠加留存系统（不影响原版玩法与外观） */
    score: 0, combo: 0, comboPop: 0, lastGain: 0,
    album: {}, _albumThumbs: null,
    daily: { day: '', bonusLeft: 0, mult: 1, shownDay: '', sidebarDone: false },
    _today: '',
    /* 激进运营化（见 js/ops.js） */
    season: { id: '', points: 0, claimed: {}, settled: false },
    achievements: {},
    adBuffs: { goldenBait: { left: 0 }, doubleScore: { left: 0 } },
    bestScore: 0, totalCaught: 0, bestCombo: 0,
    subscribe: { authorized: false },
    pendingRevive: null,
    opsTab: 'season',
    leaderboard: { mode: 'friend', entries: [], rank: 0, best: 0, loading: false, note: '' },
    quests: { day: '', items: [] },
    signin: { day: '', streak: 0, signedToday: false, lastDay: '' },
    /* 玩法扩充（钓位 / 钓具 / 鱼群 / 杂物 / 抄网） */
    extra: { spot: 'shore', gear: { rod: 0, line: 0, hook: 0 }, swarm: 0, swarmSpecies: null, netUsed: null, junkCount: 0 },
    net: null, netBonus: 0,
    toastText: '', toastT: 0
  };

  /* ---------- 提示（照原版 hintLock 机制） ---------- */
  function setHint(text, alert) {
    alert = !!alert;
    if (S.time < S.hintLock) return;
    if (S.message === text && S.hintAlert === alert) return;
    S.message = text; S.hintAlert = alert; S.hint = text;
  }
  function setHintLocked(text, dur, alert) {
    dur = dur || 2.2;
    S.hintLock = S.time + dur;
    S.message = text; S.hintAlert = alert !== false;
    S.hint = text;
  }

  /* ---------- 2D 场景坐标（把原版 3D 世界映射到屏幕） ---------- */
  function computeRodTip() {
    var W = S.W, H = S.H;
    var ax = W * 0.205, base = H * 0.955;
    var handX = ax + W * 0.036, handY = base - H * 0.105;
    var rodAng = S.mode === 'CHARGING' ? -0.30 : S.mode === 'FLY' ? 0.10 : 0;
    var rodLen = Math.min(W * 0.62, H * 0.50);
    return {
      x: handX + Math.cos(-0.72 + rodAng) * rodLen,
      y: handY + Math.sin(-0.72 + rodAng) * rodLen
    };
  }
  function homePoint() {
    var rt = computeRodTip();
    return { x: rt.x + 8, y: rt.y + 26 };
  }
  function landPoint(d) {
    var p = clamp((d - CFG.cast.minDistance) /
      (CFG.cast.maxDistance - CFG.cast.minDistance), 0, 1);
    return { x: S.W * 0.44 + p * S.W * 0.40, y: S.H * 0.60 - p * S.H * 0.14 };
  }
  /* 把瞄准点限制在水面可抛区域内：y 在 horizon 与近岸之间，x 在全宽内 */
  function clampToWater(x, y) {
    var horizon = S.H * 0.415;
    var yMin = horizon + S.H * 0.02, yMax = S.H * 0.835;
    return {
      x: clamp(x, S.W * 0.05, S.W * 0.95),
      y: clamp(y, yMin, yMax)
    };
  }
  /* 由瞄准点反推抛投距离（用于选鱼权重），以到竿尖的像素距离归一化 */
  function aimDistance() {
    var home = homePoint();
    var ref = Math.hypot(S.W * 0.52, S.H * 0.52);
    var d = Math.hypot((S.aim.x - home.x), (S.aim.y - home.y)) / ref;
    var maxD = G.Extra ? G.Extra.rodMaxDistance() : CFG.cast.maxDistance;
    var dist = clamp(d * maxD, CFG.cast.minDistance, maxD + 12);
    if (G.Extra) dist = clamp(dist + G.Extra.spotDistBias(), CFG.cast.minDistance, maxD + 12);
    return dist;
  }

  /* ---------- 抛竿 ---------- */
  function beginCharge() {
    if (S.mode !== 'IDLE') return;
    S.mode = 'CHARGING'; S.chargeStart = S.time; S.power = 0;
    Sound.ensure();
  }
  function releaseCharge() {
    if (S.mode !== 'CHARGING') return;
    var cfg = CFG.cast;
    var dist = aimDistance();                       // 落点由瞄准点决定，而非蓄力力度
    S.castDistance = dist;
    var from = homePoint(), to = { x: S.aim.x, y: S.aim.y };
    S.castTarget = to;
    S.flight = {
      t: 0, dur: 0.42 + dist * cfg.flightPerMeter,
      from: from, to: to, peak: S.H * (0.10 + dist * cfg.arcPerMeter * 0.006)
    };
    S.mode = 'FLY'; S.castStart = S.time;
    S.didAim = false;
    Sound.cast();
  }
  function onBobberLanded() {
    S.mode = 'WAITING';
    var sp = pickSpecies(S.castDistance);
    S.biteSpecies = sp;
    var fit = distanceFit(sp, S.castDistance);
    /* 天气 / 时段 / 鱼钩等级 → 咬口等待时间 */
    var delay = 1;
    if (G.Extra) delay = G.Extra.biteDelay() * G.Extra.hookWaitMult();
    S.waitLeft = rand(sp.wait[0], sp.wait[1]) * (1 + (1 - fit) * 1.4) / Math.max(0.2, delay);
    S.nibbleLeft = rand(CFG.bite.nibbleMin, CFG.bite.nibbleMax);
    Sound.splash();
  }
  function distanceFit(sp, d) {
    var mid = (sp.pref[0] + sp.pref[1]) / 2;
    var span = Math.max(1, (sp.pref[1] - sp.pref[0]) / 2);
    return Math.exp(-Math.pow((d - mid) / (span * 1.15), 2));
  }
  function pickSpecies(d) {
    if (S.forceSpecies) {
      for (var k = 0; k < CFG.species.length; k++) {
        if (CFG.species[k].id === S.forceSpecies) return CFG.species[k];
      }
    }
    /* 鱼群事件：连续几竿必中同一种稀有鱼 */
    if (G.Extra && G.Extra.swarmLeft() > 0) {
      var sw = G.Extra.swarmSpecies();
      if (sw) return sw;
    }
    var golden = S.adBuffs && S.adBuffs.goldenBait && S.adBuffs.goldenBait.left > 0;
    var ev = G.Ops ? G.Ops.eventInfo() : null;
    var rareM = G.Extra ? G.Extra.rareMult() : 1;
    var total = 0, weights = [], i;
    for (i = 0; i < CFG.species.length; i++) {
      var spx = CFG.species[i];
      var w = spx.rarity * (0.12 + distanceFit(spx, d) * 1.0);
      if (G.Extra) w *= G.Extra.spotWeight(spx);                 // 钓位偏好
      if (spx.rarity < 0.5) w *= rareM;                          // 天气 / 时段 / 鱼钩 → 稀有权重
      if (golden && spx.rarity < 0.5) w *= CFG.ops.goldenBaitRareBoost;
      if (ev && ev.active && ev.species && spx.id === ev.species.id) w *= ev.boost;
      weights[i] = w; total += w;
    }
    var r = Math.random() * total;
    for (i = 0; i < CFG.species.length; i++) {
      r -= weights[i];
      if (r <= 0) return CFG.species[i];
    }
    return CFG.species[0];
  }

  /* ---------- 咬口 / 扬竿 / 起鱼 ---------- */
  function triggerBite() {
    S.mode = 'BITE';
    S.biteLeft = S.biteSpecies.window;
    Sound.bite();
    S.biteFlash = 1;
  }
  function hookFish() {
    var sp = S.biteSpecies;
    S.biteLeft = 0; S.biteFlash = 0;
    /* 玩法扩充：偶尔钩到杂物（水草 / 旧靴子 / 空罐），不进入遛鱼 */
    if (G.Extra) {
      var jk = G.Extra.rollJunk();
      if (jk) {
        S.mode = 'LANDING';
        S.landing = { t: 0, species: null, junk: jk,
          from: S.bobber ? { x: S.bobber.x, y: S.bobber.y } : homePoint(),
          duration: S.time - S.castStart };
        S.fight = null;
        Sound.miss();
        return;
      }
    }
    var d = S.castDistance;
    S.fight = {
      species: sp, tension: CFG.fight.startTension, progress: 0,
      progressSec: clamp(6.6 + (sp.staminaSec - 6.5) * 0.42, 6.5, 34),
      castDist: d, distance: d, dir: 0, dirTarget: 0, dirTimer: 1.4,
      surgeLeft: 0, surgeAge: 0, surgeTimer: 1.8 + Math.random() * 1.4,
      slack: 0, t: 0, lateral: 0, vibrate: 0, zone: 'green', zoneLatch: 0,
      /* 鱼线等级 → 张力上限与松线宽限 */
      snapT: G.Extra ? G.Extra.snapTension() : CFG.fight.snapTension,
      grace: G.Extra ? G.Extra.slackGrace() : CFG.fight.slackGrace
    };
    S.mode = 'FIGHT';
    Sound.splashSmall();
  }
  function landFish() {
    var f = S.fight, sp = f.species;
    S.mode = 'LANDING';
    S.landing = { t: 0, species: sp, from: S.bobber ? { x: S.bobber.x, y: S.bobber.y } : homePoint(),
                  duration: S.time - S.castStart };
    var w = S.forceWeight || lerp(sp.weight[0], sp.weight[1], Math.pow(Math.random(), 2.0));
    var len = sp.lengthK * Math.cbrt(w);
    S.records.unshift({
      id: sp.id, name: sp.name, latin: sp.latin, color: sp.color,
      weight: w, length: len, time: S.landing.duration, tip: sp.tip
    });
    Sound.success();
    /* 上鱼力反馈：越难钓（rarity 越低）震动越强，仅在手机端生效。
       将 rarity 全区间 [0.04, 1.20] 归一化为 difficulty ∈ [0,1]。 */
    var diff = clamp((1.20 - sp.rarity) / 1.16, 0, 1);
    A.vibrate(0, diff);

    /* ---- 叠加：积分 / 连击 / 图鉴收集 ---- */
    var base = Math.round((1.40 - sp.rarity) * 120 + sp.weight[1] * 8 + sp.strength * 30);
    var comboMult = 1 + Math.min(Math.max(S.combo, 0), CFG.score.comboCap) * CFG.score.comboStep;
    var dailyMult = (S.daily && S.daily.bonusLeft > 0) ? S.daily.mult : 1;
    var doubleOn = (S.adBuffs && S.adBuffs.doubleScore && S.adBuffs.doubleScore.left > 0);
    var dblMult = doubleOn ? 2 : 1;
    var swarmOn = (G.Extra && G.Extra.swarmLeft() > 0);
    var swarmMult = swarmOn ? CFG.extra.swarmMult : 1;
    var gain = Math.round(base * comboMult * dailyMult * dblMult * swarmMult);
    S.score += gain;
    S.lastGain = gain;
    S.combo += 1;
    S.comboPop = 1.2;
    if (S.daily && S.daily.bonusLeft > 0) S.daily.bonusLeft -= 1;
    if (doubleOn) S.adBuffs.doubleScore.left -= 1;
    if (!S.album[sp.id]) S.album[sp.id] = { count: 0, maxW: 0 };
    S.album[sp.id].count += 1;
    if (w > S.album[sp.id].maxW) S.album[sp.id].maxW = w;
    S._albumThumbs = null;   // 图鉴缩略图缓存失效，下次打开重建
    /* 黄金诱饵：本竿已用掉一次加成机会 */
    if (S.adBuffs && S.adBuffs.goldenBait && S.adBuffs.goldenBait.left > 0) S.adBuffs.goldenBait.left -= 1;
    /* 复活/强制鱼种仅对当竿有效 */
    S.pendingRevive = null; S.forceSpecies = null;
    /* 鱼群事件：本次消耗 1 竿，并可能触发新的鱼群 */
    if (G.Extra) {
      if (swarmOn) G.Extra.consumeSwarm();
      G.Extra.rollSwarm();
    }
    save();
    /* 运营化：赛季积分 / 成就 / 排行榜同步 */
    if (G.Ops) G.Ops.onCatch({ name: sp.name, length: S.records[0] ? S.records[0].length : 0, weight: w }, sp);
  }
  function endFight(reason) {
    var lost = S.fight ? S.fight.species : null;
    var lostDist = S.fight ? S.fight.castDist : S.castDistance;
    S.mode = 'RETRIEVE';
    S.retrieveFrom = S.bobber ? { x: S.bobber.x, y: S.bobber.y } : homePoint();
    S.retrieveT = 0; S.fight = null;
    /* 黄金诱饵：本竿已消耗一次加成机会（无论上鱼与否） */
    if (S.adBuffs && S.adBuffs.goldenBait && S.adBuffs.goldenBait.left > 0) S.adBuffs.goldenBait.left -= 1;
    S.forceSpecies = null;
    if (G.Ops) G.Ops.onLoss();
    /* 遛鱼中跑鱼（断线 / 脱钩）清零连击；仅错过扬竿窗口不破连击 */
    if (reason === 'snap' || reason === 'slack') S.combo = 0;
    if (reason === 'snap') { Sound.snap(); setHintLocked(T.lockSnap, 2.4); }
    else if (reason === 'slack') { Sound.miss(); setHintLocked(T.lockSlack, 2.4); }
    else if (reason === 'miss') { Sound.miss(); setHintLocked(T.lockMiss, 2.2); }
    else setHint(T.lockRetrieve);
    /* 激进运营化：真鱼跑掉（断线/脱钩）后给一次「看广告复活」机会 */
    if ((reason === 'snap' || reason === 'slack') && lost && !S.modal) {
      S.pendingRevive = { species: lost, dist: lostDist };
      S.modal = 'REVIVE';
    }
  }
  function showResult() {
    /* 玩法扩充：杂物结算（不入图鉴、不算连击，仅少量积分） */
    if (S.landing && S.landing.junk) {
      var jk = S.landing.junk;
      S.records.unshift({
        junk: true, id: 'junk_' + jk.id, name: jk.name, latin: '', color: '#7f8a7a',
        weight: 0, length: 0, time: S.landing.duration, tip: jk.tip, score: jk.score
      });
      S.score += jk.score;
      S.lastGain = jk.score;
      if (S.extra) S.extra.junkCount = (S.extra.junkCount || 0) + 1;
      save();
      S.lastRecord = S.records[0];
      S.fishCanvas = null;
      S.modal = 'RESULT'; S.mode = 'RESULT';
      return;
    }
    var rec = S.records[0];
    if (!rec) return;
    S.lastRecord = rec;
    var sp = null;
    for (var i = 0; i < CFG.species.length; i++) {
      if (CFG.species[i].id === rec.id) { sp = CFG.species[i]; break; }
    }
    var cv = A.offscreen(360, 150);
    if (cv && G.drawFish && !rec.junk) {
      try { G.drawFish(cv, sp || CFG.species[0], rec.length); S.fishCanvas = cv; }
      catch (e) { S.fishCanvas = null; }
    } else S.fishCanvas = null;
    S.modal = 'RESULT'; S.mode = 'RESULT';
  }

  /* ---------- 抄网小游戏（大鱼起身后卡时机） ---------- */
  function tryNet() {
    if (S.mode !== 'NET' || !S.net || S.net.done) return;
    var r = G.Extra.netTry(S.net);
    if (!r) return;
    var extra = 0;
    if (r === 'perfect') extra = Math.round(S.lastGain * 1.0) + 240;
    else if (r === 'good') extra = Math.round(S.lastGain * 0.5) + 120;
    if (extra > 0) { S.score += extra; S.lastGain += extra; }
    S.netBonus = extra;
    save();
  }

  /* ---------- 每帧状态推进（照原版 updateAnglerAndBobber） ---------- */
  function updateBobber(dt) {
    var t = S.time, home = homePoint(), lp = S.castTarget || landPoint(S.castDistance);
    S.rodTip = computeRodTip();

    if (S.mode === 'IDLE') {
      S.bobber = { x: home.x + Math.sin(t * 1.7) * 3, y: home.y + Math.cos(t * 1.3) * 2 };
      setHint(T.hintIdle);
      return;
    }
    if (S.mode === 'CHARGING') {
      S.power = clamp((t - S.chargeStart) / CFG.cast.chargeTime, 0, 1);
      S.bobber = { x: home.x + Math.sin(t * 9) * 3, y: home.y };
      setHint(S.power > 0.92 ? T.hintChargeFull : T.hintCharge, S.power > 0.92);
      return;
    }
    if (S.mode === 'FLY' && S.flight) {
      var f = S.flight;
      f.t += dt;
      var k = clamp(f.t / f.dur, 0, 1);
      S.bobber = {
        x: lerp(f.from.x, f.to.x, k),
        y: lerp(f.from.y, f.to.y, k) - Math.sin(Math.PI * k) * f.peak
      };
      if (k >= 1) { S.bobber = { x: f.to.x, y: f.to.y }; onBobberLanded(); }
      return;
    }
    if (S.mode === 'WAITING' || S.mode === 'BITE') {
      var dip = 0;
      if (S.mode === 'WAITING') {
        S.waitLeft -= dt; S.nibbleLeft -= dt;
        if (S.nibbleLeft <= 0) {
          S.nibbleLeft = rand(CFG.bite.nibbleMin, CFG.bite.nibbleMax);
          S.nibbleAnim = 1;
        }
        if (S.nibbleAnim > 0) {
          S.nibbleAnim = Math.max(0, S.nibbleAnim - dt * 1.8);
          dip = -Math.sin(S.nibbleAnim * Math.PI) * 5;
        }
        if (S.waitLeft <= 0) triggerBite();
      } else {
        S.biteLeft -= dt;
        dip = 12 + Math.abs(Math.sin(t * 24)) * 8;
        if (S.biteLeft <= 0) endFight('miss');
      }
      var jitter = S.mode === 'BITE' ? Math.sin(t * 33) * 3 : 0;
      S.bobber = {
        x: lp.x + Math.sin(t * 0.9) * 4 + jitter,
        y: lp.y + Math.cos(t * 0.7) * 3 + dip
      };
      setHint(S.mode === 'WAITING' ? T.hintWait : T.hintBite, S.mode === 'BITE');
      return;
    }
    if (S.mode === 'FIGHT' && S.fight) {
      var ff = S.fight;
      ff.lateral = damp(ff.lateral, ff.dir * Math.min(4, ff.distance * 0.22), 2.2, dt);
      var p = ff.progress;
      S.bobber = {
        x: lerp(lp.x, home.x, p) + ff.lateral * 4 + Math.sin(t * 22) * ff.vibrate * 2,
        y: lerp(lp.y, home.y, p) + Math.sin(t * 3) * 1.5
      };
      if (ff.surgeLeft > 0) setHint(T.hintSurge, true);
      else if (ff.zone === 'red') setHint(T.hintRed, true);
      else if (ff.zone === 'yellow') setHint(T.hintYellow, true);
      else setHint(S.holding ? T.hintHold : T.hintFight);
      return;
    }
    if (S.mode === 'LANDING' && S.landing) {
      S.landing.t += dt;
      var lk = clamp(S.landing.t / 1.0, 0, 1);
      var fr = S.landing.from;
      S.bobber = { x: lerp(fr.x, home.x, lk * lk), y: lerp(fr.y, home.y, lk * lk) };
      return;
    }
    if (S.mode === 'RETRIEVE') {
      S.retrieveT += dt;
      var rk = clamp(S.retrieveT / 0.75, 0, 1);
      var from = S.retrieveFrom || home;
      S.bobber = { x: lerp(from.x, home.x, rk), y: lerp(from.y, home.y, rk) };
      if (rk >= 1) { S.mode = 'IDLE'; S.retrieveFrom = null; }
      return;
    }
    if (S.mode === 'RESULT') S.bobber = home;
  }

  /* ---------- 遛鱼（照原版 updateFight，公式逐行对齐） ---------- */
  function updateFight(dt) {
    var f = S.fight;
    if (S.mode !== 'FIGHT' || !f) return;
    var sp = f.species, F = CFG.fight;
    f.t += dt;

    f.dirTimer -= dt;
    if (f.dirTimer <= 0) { f.dirTarget = Math.random() * 2 - 1; f.dirTimer = 1.5 + Math.random() * 2.0; }
    f.dir = damp(f.dir, f.dirTarget, 2.4, dt);

    f.surgeTimer -= dt;
    if (f.surgeLeft > 0) { f.surgeLeft -= dt; f.surgeAge += dt; }
    else if (f.surgeTimer <= 0) {
      var dense = clamp(1 - (sp.strength - 1.6) * 0.30, 0.50, 1);
      var long = clamp(1 + (sp.strength - 1.6) * 0.12, 0.95, 1.15);
      f.surgeLeft = (0.5 + Math.random() * 0.7) * long;
      f.surgeTimer = (2.6 + Math.random() * 2.6) * dense;
      f.surgeAge = 0; f.vibrate = 1;
      Sound.splashSmall();
    }
    f.vibrate = Math.max(0, f.vibrate - dt * 1.6);
    var surgeRamp = f.surgeLeft > 0 ? Math.min(1, f.surgeAge / 0.30) : 0;

    var sr = Math.sqrt(sp.strength);
    var riseMul = 0.80 + 0.42 * sr;
    var surgeMul = 0.75 + 0.55 * sr;
    var fallMul = Math.max(0.55, 1.15 - 0.30 * sp.strength);
    if (S.holding) {
      var surge = f.surgeLeft > 0 ? F.surgeRate * surgeMul * surgeRamp : 0;
      f.tension += (F.tensionRise * riseMul + surge) * dt;
    } else {
      var curve = 0.20 + f.tension * f.tension * 1.60;
      var fall = F.tensionFall * curve * fallMul;
      var taut = f.surgeLeft > 0 ? 0.45 + 0.55 * (1 - surgeRamp) : 1;
      var push = f.surgeLeft > 0 ? F.surgeRate * surgeMul * 0.55 * surgeRamp : 0;
      f.tension += (push - fall * taut) * dt;
    }
    f.tension = clamp(f.tension, 0, 1);

    var zone = f.tension < F.yellowMax ? 'yellow' : (f.tension >= F.greenMax ? 'red' : 'green');
    if (zone !== f.zone) {
      f.zone = zone; f.zoneLatch = 0.62;
      if (zone === 'yellow') Sound.slackWarn();
      else if (zone === 'red') Sound.strainWarn();
    }
    if (zone !== 'green') {
      f.zoneLatch -= dt;
      if (f.zoneLatch <= 0) {
        f.zoneLatch = zone === 'red' ? 0.42 : 0.66;
        if (zone === 'red') Sound.strainWarn(); else Sound.slackWarn();
      }
    }
    if (f.tension >= (f.snapT || F.snapTension)) { endFight('snap'); return; }
    if (zone === 'yellow') {
      f.slack += dt;
      if (f.slack >= (f.grace || F.slackGrace)) { endFight('slack'); return; }
    } else f.slack = Math.max(0, f.slack - dt * 1.6);

    if (zone === 'green') {
      var gain = (1 / f.progressSec) * (S.holding ? 1 : F.restProgress);
      f.progress = clamp(f.progress + gain * dt, 0, 1);
      if (S.holding) Sound.tick();
    } else f.progress = clamp(f.progress - F.regress * dt, 0, 1);
    f.distance = lerp(f.castDist, F.landDistance, f.progress);
    if (f.progress >= 1) landFish();
  }

  function update(dt) {
    S.time += dt;
    updateBobber(dt);
    updateFight(dt);
    /* 玩法扩充：起身后先进入抄网小游戏（大鱼），再进结算 */
    if (S.mode === 'LANDING' && S.landing && S.landing.t > 1.05) {
      var rec = S.records[0];
      if (G.Extra && rec && !rec.junk && !S.net && G.Extra.netNeeded(rec)) {
        if (G.Extra.netStart(rec)) S.mode = 'NET';   // netStart 直接写入 S.net
      }
      if (S.mode === 'LANDING') showResult();
    }
    if (S.mode === 'NET' && S.net && G.Extra) {
      G.Extra.netUpdate(S.net, dt);
      if (S.net.done) {
        S.netDoneT = (S.netDoneT || 0) + dt;
        if (S.netDoneT > 0.9) { S.net = null; S.netDoneT = 0; S.mode = 'LANDING'; showResult(); }
      }
    }
    if (S.biteFlash > 0) S.biteFlash = Math.max(0, S.biteFlash - dt / 0.38);
    if (S.comboPop > 0) S.comboPop = Math.max(0, S.comboPop - dt);
    if (S.toastT > 0) { S.toastT -= dt; if (S.toastT <= 0) S.toastText = ''; }
  }

  function draw() { G.Render.draw(S); }

  /* ---------- 交互 ---------- */
  function hit(p, id) {
    if (!p) return false;
    for (var i = 0; i < S.hotspots.length; i++) {
      var h = S.hotspots[i];
      if (h.id === id && p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) return true;
    }
    return false;
  }
  function anyHot(p) {
    if (!p) return null;
    for (var i = 0; i < S.hotspots.length; i++) {
      var h = S.hotspots[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) return h.id;
    }
    return null;
  }

  function start() {
    S.modal = null; S.hotspots = [];
    S.mode = 'IDLE';
    if (!S.dailyShownToday) {
      S.dailyShownToday = true;
      S.daily.shownDay = S._today;
      save();
      S.modal = 'DAILY';
      return;
    }
    setHint(T.hintIdle);
  }
  function closeResult() {
    S.modal = null; S.hotspots = [];
    S.mode = 'RETRIEVE';
    S.retrieveFrom = S.bobber ? { x: S.bobber.x, y: S.bobber.y } : homePoint();
    S.retrieveT = 0;
  }
  function openRecords() { S.modal = 'RECORDS'; }
  function closeRecords() { S.modal = null; S.hotspots = []; }

  /* ---------- 图鉴（15 鱼收集） ---------- */
  function drawSilhouette(cv) {
    var c = cv.getContext ? cv.getContext('2d') : null;
    if (!c) return;
    c.clearRect(0, 0, cv.width, cv.height);
    c.save(); c.translate(cv.width / 2, cv.height / 2);
    c.fillStyle = 'rgba(150,165,160,.45)';
    c.beginPath();
    c.moveTo(-cv.width * 0.40, 0);
    c.quadraticCurveTo(-cv.width * 0.06, -cv.height * 0.30, cv.width * 0.28, -cv.height * 0.10);
    c.quadraticCurveTo(cv.width * 0.40, -cv.height * 0.02, cv.width * 0.48, -cv.height * 0.20);
    c.lineTo(cv.width * 0.48, cv.height * 0.20);
    c.quadraticCurveTo(cv.width * 0.40, cv.height * 0.02, cv.width * 0.28, cv.height * 0.10);
    c.quadraticCurveTo(-cv.width * 0.06, cv.height * 0.30, -cv.width * 0.40, 0);
    c.closePath(); c.fill();
    c.restore();
  }
  function buildAlbumThumbs() {
    S._albumThumbs = [];
    for (var i = 0; i < CFG.species.length; i++) {
      var sp = CFG.species[i];
      var cv = A.offscreen(132, 64);
      if (!cv) { S._albumThumbs.push(null); continue; }
      if (S.album[sp.id]) {
        var spx = { id: sp.id, name: sp.name, latin: sp.latin, color: sp.color,
          weight: sp.weight, lengthK: sp.lengthK, strength: sp.strength, wait: sp.wait,
          window: sp.window, pref: sp.pref, staminaSec: sp.staminaSec, rarity: sp.rarity, tip: sp.tip };
        var len = sp.lengthK * Math.cbrt((sp.weight[0] + sp.weight[1]) / 2);
        try { G.drawFish(cv, spx, len); } catch (e) { drawSilhouette(cv); }
      } else {
        drawSilhouette(cv);   // 未收录：仅灰色剪影，不泄露长度/鱼形细节
      }
      S._albumThumbs.push(cv);
    }
  }
  function openAlbum() { S._albumThumbs = null; buildAlbumThumbs(); S.modal = 'ALBUM'; }
  function closeAlbum() { S.modal = null; S.hotspots = []; }

  /* ---------- 侧边栏复访奖励（必接能力对应的真实游戏内奖励） ---------- */
  function goSidebarDaily() {
    A.toSidebar(function (ok) {
      if (ok === true || ok === 'preview') {
        S.daily.sidebarDone = true;
        if (S.daily.day === S._today) {
          S.daily.bonusLeft = (S.daily.bonusLeft || 0) + CFG.score.sidebarBonus;
          save();
        }
        setHintLocked((S.daily.day === S._today ? '已复访侧边栏 · 今日加成 +' + CFG.score.sidebarBonus + ' 竿' : '已复访侧边栏'), 2.4);
      }
    });
  }

  /* ---------- 激进运营化：复活 / 运营中心 ---------- */
  function startRevive() {
    var p = S.pendingRevive;
    if (!p) { S.modal = null; S.hotspots = []; S.mode = 'IDLE'; setHint(T.hintIdle); return; }
    S.forceSpecies = p.species.id;
    S.biteSpecies = p.species;
    var sp = p.species, fit = distanceFit(sp, p.dist);
    var delay = G.Extra ? G.Extra.biteDelay() * G.Extra.hookWaitMult() : 1;
    S.waitLeft = rand(sp.wait[0], sp.wait[1]) * (1 + (1 - fit) * 1.4) / Math.max(0.2, delay);
    S.nibbleLeft = rand(CFG.bite.nibbleMin, CFG.bite.nibbleMax);
    S.pendingRevive = null; S.modal = null; S.hotspots = [];
    S.mode = 'WAITING';
    Sound.splash();
    setHint(T.hintWait);
  }
  function openOps() { S.opsTab = S.opsTab || 'season'; S.modal = 'OPS'; S.hotspots = []; if (G.Ops) G.Ops.refreshRank(); }
  function closeOps() { S.modal = null; S.hotspots = []; }
  function opsTabTo(t) { S.opsTab = t; if (t === 'rank') { if (G.Ops) G.Ops.refreshRank(); } }
  function opsClaimSeason(i) { if (G.Ops) G.Ops.claimSeason(i); }
  function opsClaimAch(id) { if (G.Ops) G.Ops.claimAch(id); }
  function opsGolden() { if (G.Ops) G.Ops.goldenAd(); }
  function opsDouble() { if (G.Ops) G.Ops.doubleAd(); }
  function opsSupply() { if (G.Ops) G.Ops.supplyAd(); }
  function opsSubscribe() { if (G.Ops) G.Ops.requestSubscribe(); }
  function opsClaimTask(i) { if (G.Ops) G.Ops.claimTask(i); }
  function opsSign() { if (G.Ops) G.Ops.signToday(); }
  function opsShare() {
    var rec = S.lastRecord; if (!rec) return;
    var sp = null;
    for (var i = 0; i < CFG.species.length; i++) if (CFG.species[i].id === rec.id) { sp = CFG.species[i]; break; }
    if (sp && G.Ops) G.Ops.shareHighlight(rec, sp);
  }
  function dailyAdBtn() { if (G.Ops) G.Ops.supplyAd(); }
  function opsGearUpgrade(id) { if (G.Extra && G.Extra.upgrade(id)) setHintLocked('已升级 ' + G.Extra.gearCfg(id).name, 1.8); }
  function pickSpot(id) {
    if (!G.Extra) return;
    var cfg = G.Extra.spotCfg();
    if (cfg.id === id) return;
    G.Extra.setSpot(id);
    var nc = G.Extra.spotCfg();
    setHintLocked('已换钓位 · ' + nc.name + '（' + nc.tip + '）', 2.6);
  }
  function reviveAdBtn() {
    if (G.Ops) G.Ops.reviveAd(function (ok) { if (ok) startRevive(); });
  }
  function reviveCloseBtn() { S.pendingRevive = null; S.modal = null; S.hotspots = []; S.mode = 'IDLE'; setHint(T.hintIdle); }

  function toggleSound() {
    S.soundOn = !S.soundOn; Sound.on = S.soundOn;
    if (S.soundOn) { Sound.ensure(); Sound.tick(); }
  }

  function pointerDown(p) {
    Sound.ensure();
    /* 抄网小游戏：任意位置点击 = 抄网 */
    if (S.mode === 'NET') { tryNet(); return; }
    var id = anyHot(p);
    /* 弹窗遮罩拦截：只允许命中当前弹窗自身的按钮 */
    if (S.modal === 'START' && id !== 'start') id = null;
    else if (S.modal === 'RESULT' && id !== 'continue' && id !== 'share') id = null;
    else if (S.modal === 'RECORDS' && id !== 'closeRecords' && id !== 'recAlbum') id = null;
    else if (S.modal === 'ALBUM' && id !== 'closeAlbum') id = null;
    else if (S.modal === 'DAILY' && id !== 'dailyGo' && id !== 'dailySidebar' && id !== 'dailyAd' && id !== 'signBtn') id = null;
    else if (S.modal === 'REVIVE' && id !== 'reviveAd' && id !== 'reviveFree' && id !== 'reviveClose') id = null;
    else if (S.modal === 'OPS') {
      var okOps = (id === 'opsClose' || id === 'rankRefresh' || id === 'rankFriend' || id === 'rankAll' || id === 'signBtn' ||
        (id && (id.indexOf('opsTab') === 0 || id.indexOf('seasonClaim') === 0 || id.indexOf('achClaim') === 0 ||
                id.indexOf('taskClaim') === 0 || id.indexOf('gearUp_') === 0 ||
                id === 'rewardGolden' || id === 'rewardDouble' || id === 'rewardSupply' || id === 'subBtn')));
      if (!okOps) id = null;
    }
    if (id === 'records') { openRecords(); return; }
    if (id === 'sound') { toggleSound(); return; }
    if (id === 'start') { start(); return; }
    if (id === 'continue') { closeResult(); return; }
    if (id === 'closeRecords') { closeRecords(); return; }
    if (id === 'dailyGo') { S.modal = null; S.hotspots = []; S.mode = 'IDLE'; setHint(T.hintIdle); return; }
    if (id === 'dailySidebar') { goSidebarDaily(); return; }
    if (id === 'dailyAd') { dailyAdBtn(); return; }
    if (id === 'album') { openAlbum(); return; }
    if (id === 'closeAlbum') { closeAlbum(); return; }
    if (id === 'recAlbum') { openAlbum(); return; }
    if (id === 'ops') { openOps(); return; }
    if (id === 'opsClose') { closeOps(); return; }
    if (id && id.indexOf('opsTab') === 0) { opsTabTo(id.replace('opsTab', '').toLowerCase()); return; }
    if (id === 'reviveAd') { reviveAdBtn(); return; }
    if (id === 'reviveFree') { reviveFreeBtn(); return; }
    if (id === 'reviveClose') { reviveCloseBtn(); return; }
    if (id === 'share') { opsShare(); return; }
    if (id === 'rewardGolden') { opsGolden(); return; }
    if (id === 'rewardDouble') { opsDouble(); return; }
    if (id === 'rewardSupply') { opsSupply(); return; }
    if (id === 'subBtn') { opsSubscribe(); return; }
    if (id === 'signBtn') { opsSign(); return; }
    if (id && id.indexOf('taskClaim') === 0) { opsClaimTask(parseInt(id.replace('taskClaim', ''), 10)); return; }
    if (id === 'rankRefresh') { if (G.Ops) G.Ops.refreshRank(); return; }
    if (id === 'rankFriend') { if (G.Ops) G.Ops.fetchRank('friend'); return; }
    if (id === 'rankAll') { if (G.Ops) G.Ops.fetchRank('all'); return; }
    if (id && id.indexOf('seasonClaim') === 0) { opsClaimSeason(parseInt(id.replace('seasonClaim', ''), 10)); return; }
    if (id && id.indexOf('achClaim') === 0) { opsClaimAch(id.replace('achClaim', '')); return; }
    if (id && id.indexOf('gearUp_') === 0) { opsGearUpgrade(id.replace('gearUp_', '')); return; }
    if (id && id.indexOf('spot') === 0) { pickSpot(id.replace('spot', '')); return; }
    /* 弹窗打开时，空白区域不触发画布语义 */
    if (S.modal) return;

    S.dragFrom = p ? { x: p.x, y: p.y, yaw: S.camYaw } : null;
    if (S.mode === 'IDLE') beginCharge();
    else if (S.mode === 'BITE') hookFish();
    else if (S.mode === 'WAITING') { endFight('miss'); setHintLocked(T.lockTooEarly, 2.2); }
    else if (S.mode === 'FIGHT') S.holding = true;
  }
  function pointerUp() {
    if (S.mode === 'CHARGING') releaseCharge();
    S.holding = false;
    S.dragFrom = null;
  }
  function pointerMove(p) {
    if (!S.dragFrom || !p) return;
    var dx = p.x - S.dragFrom.x;
    /* 蓄力 / 待抛竿时：拖动 = 选择抛投落点（瞄准准星跟随手指） */
    if (S.mode === 'CHARGING' || S.mode === 'IDLE') {
      var dy = p.y - S.dragFrom.y;
      if (Math.hypot(dx, dy) > 6) {
        S.didAim = true;
        S.aim = clampToWater(p.x, p.y);
      }
    } else {
      /* 其它状态：拖动 = 微调视角（原 behaviour） */
      S.camYaw = clamp(S.dragFrom.yaw - dx * 0.004, -1.2, 1.2);
    }
  }

  /* ---------- 初始化 / 生命周期 ---------- */
  function layout() {
    var s = A.readSystem();
    S.W = s.W; S.H = s.H; S.dpr = s.dpr;
    S.safeTop = s.safeTop; S.safeBottom = s.safeBottom;
    S.compact = S.W < 640;
    A.makeCanvas();
    S.rodTip = computeRodTip();
    if (!S.bobber) S.bobber = homePoint();
    if (!S.aim) S.aim = clampToWater(S.W * 0.62, S.H * 0.54);
    else S.aim = clampToWater(S.aim.x, S.aim.y);
  }
  function init() {
    layout();
    loadSave();
    if (G.Ops) G.Ops.init(save);
    if (G.Extra) G.Extra.init(save);
    S._today = todayStr();
    if (S.daily.day !== S._today) {
      S.daily = { day: S._today, bonusLeft: CFG.score.dailyBonusCasts,
                  mult: CFG.score.dailyMult, shownDay: '', sidebarDone: false };
      save();
    }
    S.dailyShownToday = (S.daily.shownDay === S._today);
    A.onDown(pointerDown);
    A.onUp(pointerUp);
    A.onMove(pointerMove);
    A.onResize(layout);
    /* 平台必接能力：启动时同步监听 onShow（判定侧边栏复访场景） */
    A.onShow(function () { S.launchFromSidebar = A.isFromSidebar(); });
    A.onHide(function () { pointerUp(); });
    if (G.Ops) G.Ops.refreshRank();
    S.hotspots = [];
    setHint(T.hintIdle);
  }

  G.Game = {
    state: S, init: init, update: update, draw: draw,
    pointerDown: pointerDown, pointerUp: pointerUp, pointerMove: pointerMove,
    start: start, closeResult: closeResult,
    openRecords: openRecords, closeRecords: closeRecords,
    openAlbum: openAlbum, closeAlbum: closeAlbum, goSidebarDaily: goSidebarDaily,
    toggleSound: toggleSound,
    openOps: openOps, closeOps: closeOps, startRevive: startRevive,
    opsTabTo: opsTabTo, opsClaimSeason: opsClaimSeason, opsClaimAch: opsClaimAch,
    opsGearUpgrade: opsGearUpgrade, pickSpot: pickSpot, tryNet: tryNet,
    dailyAd: dailyAdBtn, shareHighlight: opsShare,
    goSidebar: function (cb) { return A.toSidebar(cb); },
    setHint: setHint, setHintLocked: setHintLocked
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.Game;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
