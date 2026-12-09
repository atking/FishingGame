/* =============================================================
 * ops.js —— 激进运营化中台（叠加在 1:1 玩法之上）
 *
 * 能力清单（全部遵循抖音小游戏规范，绝不强制）：
 *  1. 激励视频广告：原地复活 / 黄金诱饵 / 双倍积分 / 额外补给
 *     —— 仅作「可选奖励」，无广告位时入口自动隐藏，绝不强制观看。
 *  2. 社交排行榜：好友榜 + 全服榜（tt 开放数据域，本地兜底）。
 *  3. 订阅消息召回：用户主动授权，用于补给刷新 / 稀有鱼出没主动触达。
 *  4. 赛季系统：7 天滚动赛季 + 积分档位奖励（FOMO 长期目标）。
 *  5. 成就系统：里程碑成就 + 积分奖励（长期留存锚点）。
 *  6. 高光分享裂变：钓到稀有 / 新鱼时引导分享（不强制）。
 *
 * 设计原则：零依赖、零网络、零 DOM。所有状态落在 game.js 的 S 上，
 * 由 game.js 统一持久化；本模块只读写 S 并提供行为函数。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};
  var A = G.Adapter, CFG = G.CFG, T = CFG.text, O = CFG.ops;

  var save = function () {};   // 由 game.js 注入的持久化回调
  function S() { return G.Game ? G.Game.state : null; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function todayStr() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function dayIndex() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    return Math.floor(d.getTime() / 86400000);
  }
  function albumCount(st) {
    var n = 0; for (var k in st.album) if (st.album.hasOwnProperty(k)) n++;
    return n;
  }

  /* ---------------- 赛季 ---------------- */
  function seasonId() {
    // 以 1970-01-01 起的 7 天桶作为赛季编号
    return 'S' + Math.floor(dayIndex() / O.season.durationDays);
  }
  function seasonStartDayIndex() {
    return Math.floor(dayIndex() / O.season.durationDays) * O.season.durationDays;
  }
  function seasonDaysLeft() {
    var end = seasonStartDayIndex() + O.season.durationDays;
    return Math.max(0, end - dayIndex());
  }
  function seasonPointsFor(sp, weight) {
    return Math.round((1.20 - sp.rarity) * 50 + weight * 2);
  }

  /* ---------------- 成就 ---------------- */
  function achDef(id) {
    for (var i = 0; i < O.achievements.length; i++) if (O.achievements[i].id === id) return O.achievements[i];
    return null;
  }
  function evalAch(st, id) {
    switch (id) {
      case 'first':    return st.totalCaught >= 1;
      case 'combo10':  return st.bestCombo >= 10;
      case 'combo20':  return st.bestCombo >= 20;
      case 'all15':    return albumCount(st) >= 15;
      case 'big':      return st.totalCaught >= 100;
      case 'sword':    return !!st.album['swordfish'];
      case 'score5k':  return st.score >= 5000;
      case 'score20k': return st.score >= 20000;
      default: return false;
    }
  }

  /* ---------------- 提示气泡 ---------------- */
  function toast(st, text) {
    st.toastText = text; st.toastT = 2.6;
  }

  /* ---------------- 每日任务（本地确定性，零服务端） ---------------- */
  function ensureQuests(st) {
    var today = todayStr();
    if (!st.quests || st.quests.day !== today) {
      st.quests = {
        day: today,
        items: O.quests.map(function (q) { return { id: q.id, prog: 0, claimed: false }; })
      };
    }
    return st.quests;
  }
  function questTick(st, sp) {
    var q = ensureQuests(st);
    for (var i = 0; i < q.items.length; i++) {
      var it = q.items[i];
      if (it.claimed) continue;
      if (it.id === 'catch3') it.prog += 1;
      else if (it.id === 'combo5') it.prog = Math.max(it.prog, st.combo);
      else if (it.id === 'rare1' && sp.rarity <= 0.5) it.prog += 1;
    }
  }
  function claimTask(idx) {
    var st = S(); if (!st) return;
    var q = ensureQuests(st);
    var def = O.quests[idx], it = q.items[idx];
    if (!def || !it || it.claimed || it.prog < def.goal) return;
    it.claimed = true;
    st.score += def.reward;
    toast(st, '任务完成 +' + def.reward + ' 积分');
    save();
  }

  /* ---------------- 限时鱼群出没（3 小时桶轮换，前 45 分钟为窗口） ---------------- */
  function eventInfo() {
    var Oe = O.event;
    var hrs = Date.now() / 3600000;
    var bucket = Math.floor(hrs / Oe.bucketHours);
    var minsInto = (hrs - bucket * Oe.bucketHours) * 60;
    var active = minsInto < Oe.activeMinutes;
    var sp = null;
    for (var i = 0; i < CFG.species.length; i++) {
      if (CFG.species[i].id === Oe.pool[bucket % Oe.pool.length]) { sp = CFG.species[i]; break; }
    }
    return {
      active: active,
      species: sp,
      left: Math.max(0, Math.ceil(Oe.activeMinutes - minsInto)),
      boost: Oe.boost
    };
  }

  /* ---------------- 7 天连签（断签自动重置） ---------------- */
  function yesterdayStr() {
    var d = new Date(); d.setDate(d.getDate() - 1);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function ensureSignin(st) {
    var today = todayStr();
    if (!st.signin || st.signin.day !== today) {
      var keep = st.signin && st.signin.lastDay === yesterdayStr() ? st.signin.streak : 0;
      st.signin = { day: today, streak: keep, signedToday: false, lastDay: st.signin ? st.signin.lastDay : '' };
    }
    return st.signin;
  }
  function signToday() {
    var st = S(); if (!st) return;
    var sg = ensureSignin(st);
    if (sg.signedToday) return;
    sg.signedToday = true;
    sg.streak += 1;
    sg.lastDay = sg.day;
    var idx = (sg.streak - 1) % O.signin.length;
    var reward = O.signin[idx];
    st.score += reward;
    var extra = '';
    if (sg.streak % O.signin.length === 0) {
      st.adBuffs.goldenBait.left += 5;
      extra = ' + 黄金诱饵 ×5';
    }
    toast(st, '连签 ' + sg.streak + ' 天 +' + reward + ' 积分' + extra);
    save();
  }

  /* ---------------- 初始化 / 每日 ---------------- */
  function init(persist) {
    if (typeof persist === 'function') save = persist;
    var st = S(); if (!st) return;
    // 赛季滚动
    var sid = seasonId();
    if (!st.season || st.season.id !== sid) {
      st.season = { id: sid, points: 0, claimed: {}, settled: false };
    }
    // 成就容器初始化
    if (!st.achievements || typeof st.achievements !== 'object') st.achievements = {};
    for (var i = 0; i < O.achievements.length; i++) {
      var id = O.achievements[i].id;
      if (!st.achievements[id]) st.achievements[id] = { unlocked: false, claimed: false };
    }
    if (!st.adBuffs) st.adBuffs = { goldenBait: { left: 0 }, doubleScore: { left: 0 } };
    if (!st.subscribe) st.subscribe = { authorized: false };
    if (typeof st.bestScore !== 'number') st.bestScore = 0;
    if (typeof st.totalCaught !== 'number') st.totalCaught = 0;
    if (typeof st.bestCombo !== 'number') st.bestCombo = 0;
    if (!st.leaderboard) st.leaderboard = { mode: 'friend', entries: [], rank: 0, best: 0, loading: false, note: '' };
    ensureQuests(st);
    ensureSignin(st);
    // 把历史最佳同步到云（用于排行榜）
    if (st.bestScore > 0) A.setCloudStorage('lakeside_score', st.bestScore, function () {});
  }

  /* ---------------- 上鱼回调 ---------------- */
  function onCatch(rec, sp) {
    var st = S(); if (!st) return;
    st.totalCaught += 1;
    if (st.combo > st.bestCombo) st.bestCombo = st.combo;
    // 赛季积分
    st.season.points += seasonPointsFor(sp, rec.weight);
    // 每日任务进度
    ensureQuests(st);
    questTick(st, sp);
    ensureSignin(st);
    // 历史最佳
    if (st.score > st.bestScore) {
      st.bestScore = st.score;
      A.setCloudStorage('lakeside_score', st.bestScore, function () {});
    }
    // 成就检测
    var unlockedNow = [];
    for (var i = 0; i < O.achievements.length; i++) {
      var id = O.achievements[i].id;
      if (!st.achievements[id].unlocked && evalAch(st, id)) {
        st.achievements[id].unlocked = true;
        unlockedNow.push(O.achievements[i]);
      }
    }
    if (unlockedNow.length) {
      toast(st, '成就解锁：' + unlockedNow.map(function (a) { return a.name; }).join('、'));
    }
    save();
  }

  /* ---------------- 跑鱼回调（用于成就 bestCombo 已知） ---------------- */
  function onLoss() {
    var st = S(); if (!st) return;
    if (st.combo > st.bestCombo) st.bestCombo = st.combo;
  }

  /* ---------------- 广告：复活（由 game.js 传入真正重抛逻辑） ---------------- */
  function reviveAd(onReward) {
    if (A.hasAd()) {
      A.showAd(function () { onReward && onReward(true); }, function () { onReward && onReward(false); });
    } else {
      // 浏览器预览无广告位：免费复活，便于体验与测试
      onReward && onReward(true);
    }
  }
  function goldenAd() {
    var st = S(); if (!st) return false;
    if (!A.hasAd()) { st.adBuffs.goldenBait.left += 5; save(); return true; }
    A.showAd(function () { st.adBuffs.goldenBait.left += 5; toast(st, T.buffGolden + ' ×5 竿'); save(); }, function () {});
    return true;
  }
  function doubleAd() {
    var st = S(); if (!st) return false;
    if (!A.hasAd()) { st.adBuffs.doubleScore.left += 3; save(); return true; }
    A.showAd(function () { st.adBuffs.doubleScore.left += 3; toast(st, T.buffDouble + ' ×3 竿'); save(); }, function () {});
    return true;
  }
  function supplyAd() {
    var st = S(); if (!st) return false;
    if (!st.daily) st.daily = { day: todayStr(), bonusLeft: 0, mult: CFG.score.dailyMult, shownDay: '', sidebarDone: false };
    if (!A.hasAd()) { st.daily.bonusLeft += 5; save(); return true; }
    A.showAd(function () { st.daily.bonusLeft += 5; toast(st, T.dailyAd.replace('看广告 ', '') + ' +5'); save(); }, function () {});
    return true;
  }

  /* ---------------- 赛季档位领取 ---------------- */
  function claimSeason(idx) {
    var st = S(); if (!st) return;
    var tier = O.season.tiers[idx];
    if (!tier) return;
    if (st.season.points < tier.points) return;
    if (st.season.claimed[idx]) return;
    st.season.claimed[idx] = true;
    grantReward(st, tier.reward);
    save();
  }
  function claimAch(id) {
    var st = S(); if (!st) return;
    var def = achDef(id); if (!def) return;
    var a = st.achievements[id];
    if (!a || !a.unlocked || a.claimed) return;
    a.claimed = true;
    st.score += def.reward;
    toast(st, '领取成就奖励 +' + def.reward + ' 积分');
    save();
  }
  function grantReward(st, reward) {
    if (reward === 'double') { st.adBuffs.doubleScore.left += 3; toast(st, T.seasonRewardDouble); }
    else if (reward === 'golden') { st.adBuffs.goldenBait.left += 5; toast(st, T.seasonRewardGolden); }
    else if (reward === 'supply') { st.daily.bonusLeft += 5; toast(st, T.seasonRewardSupply); }
    else if (reward === 'title') { st.score += 500; toast(st, T.seasonRewardTitle); }
  }

  /* ---------------- 排行榜 ---------------- */
  function fetchRank(mode) {
    var st = S(); if (!st) return;
    st.leaderboard.mode = (mode === 'all') ? 'all' : 'friend';
    st.leaderboard.loading = true;
    st.leaderboard.note = '';
    A.getCloudStorageByRelation(['lakeside_score'], st.leaderboard.mode, function (err, data) {
      st.leaderboard.loading = false;
      if (err && err !== 'preview') {
        st.leaderboard.note = (err === 'fail') ? '关系链读取失败，请稍后再试' : '当前环境不支持排行榜';
        st.leaderboard.entries = [];
        return;
      }
      if (err === 'preview') {
        // 浏览器预览：仅展示本机最佳，不做关系链比对
        st.leaderboard.entries = [];
        st.leaderboard.best = st.bestScore;
        st.leaderboard.rank = 0;
        st.leaderboard.note = '预览环境 · 抖音内显示真实好友/全服排行';
        return;
      }
      var list = [];
      for (var i = 0; i < (data || []).length; i++) {
        var e = data[i];
        var val = '';
        if (e.KVDataList) for (var j = 0; j < e.KVDataList.length; j++) {
          if (e.KVDataList[j].key === 'lakeside_score') val = e.KVDataList[j].value;
        }
        var sc = parseInt(val, 10) || 0;
        list.push({ name: e.nickname || '钓友', score: sc, avatar: e.avatarUrl || '' });
      }
      list.sort(function (a, b) { return b.score - a.score; });
      st.leaderboard.entries = list.slice(0, 20);
      st.leaderboard.best = st.bestScore;
      // 用最佳分估算我的排名（关系链数据含本人）
      var rank = 0;
      for (var k = 0; k < list.length; k++) { if (list[k].score <= st.bestScore) { rank = k + 1; break; } }
      if (rank === 0 && list.length) rank = list.length + 1;
      st.leaderboard.rank = rank;
    });
  }
  function refreshRank() { fetchRank(S() ? S().leaderboard.mode : 'friend'); }

  /* ---------------- 订阅召回 ---------------- */
  function requestSubscribe() {
    var st = S(); if (!st) return;
    A.requestSubscribe(O.subscribeTmplIds, function (ok) {
      if (ok === true) { st.subscribe.authorized = true; toast(st, T.subDone); }
      else if (ok === 'preview') { st.subscribe.authorized = true; toast(st, T.subDone + '（预览）'); }
      else { st.subscribe.authorized = false; }
      save();
    });
  }

  /* ---------------- 高光分享 ---------------- */
  function shareHighlight(rec, sp) {
    var st = S(); if (!st) return;
    var rare = sp.rarity <= 0.5;
    var isNew = (st.album[sp.id] && st.album[sp.id].count === 1);
    var title = '我在《湖畔垂钓》钓到了' + (rare ? '稀有' : '') + sp.name +
                '（' + rec.length.toFixed(1) + 'cm / ' + rec.weight.toFixed(2) + 'kg）' +
                (isNew ? '，还是第一次！' : '');
    A.share(title, function (ok) {
      if (ok === true || ok === 'preview') toast(st, T.shareDone);
    });
  }

  /* ---------------- 每日补给广告按钮已在 supplyAd 提供 ---------------- */
  function hasAd() { return A.hasAd(); }

  G.Ops = {
    init: init, onCatch: onCatch, onLoss: onLoss,
    reviveAd: reviveAd, goldenAd: goldenAd, doubleAd: doubleAd, supplyAd: supplyAd,
    claimSeason: claimSeason, claimAch: claimAch,
    claimTask: claimTask, ensureQuests: ensureQuests,
    eventInfo: eventInfo, signToday: signToday, ensureSignin: ensureSignin,
    fetchRank: fetchRank, refreshRank: refreshRank,
    requestSubscribe: requestSubscribe, shareHighlight: shareHighlight,
    hasAd: hasAd,
    seasonId: seasonId, seasonDaysLeft: seasonDaysLeft, seasonPointsFor: seasonPointsFor
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = G.Ops;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
