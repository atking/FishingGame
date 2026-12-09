/* =============================================================
 * config.js —— 原版《湖畔垂钓》1:1 数值与文案
 * 下列参数全部逐项照搬自目标站点 CONFIG / DOM 文案 / CSS 变量。
 * 设计坐标 = CSS 像素（不再使用 750 基准），以便精确复刻 CSS 尺寸。
 * ============================================================= */
(function (g) {
  'use strict';
  var G = g.Lake = g.Lake || {};

  var VIS = {
    gold: '#e6bd7c', goldDim: '#bf9760', ink: '#0f1518',
    panel: 'rgba(14,20,24,.76)', line: 'rgba(230,189,124,.28)',
    text: '#eaf1ee', muted: '#9fb0ad', bg: '#101a20',
    btnA: '#f0cd93', btnB: '#c99a58', btnText: '#231a10',
    skyTop: '#2e6f9e', skyHorizon: '#cfb99a', fog: '#c3d3d9', sun: '#fff2d8',
    redA: 'rgba(198,76,52,.92)', redB: 'rgba(126,40,32,.6)',
    greenA: 'rgba(104,158,84,.6)', greenB: 'rgba(46,90,74,.52)',
    yellowA: 'rgba(198,164,74,.8)', yellowB: 'rgba(138,106,46,.6)',
    powerA: '#79c28a', powerB: '#dfd07a', powerC: '#e07a4b',
    progA: '#4f8f72', progB: '#9ad0a4', progC: '#e2d79a',
    alert: '#ffd79a', warn: '#ffb27a'
  };

  var CFG = {
    name: '湖畔垂钓', latin: 'LAKESIDE ANGLER', version: '1.0.0',
    vis: VIS,

    world: { waterLevel: 0, fogNear: 90, fogFar: 620, exposure: 0.82 },

    cast: {
      chargeTime: 1.25, minDistance: 7, maxDistance: 46,
      spread: 0.14, flightPerMeter: 0.019, arcPerMeter: 0.13
    },
    bite: { strikeWindowBase: 1.6, nibbleMin: 2.2, nibbleMax: 4.5 },
    fight: {
      yellowMax: 0.15, greenMax: 0.75, snapTension: 1.0,
      startTension: 0.42, tensionRise: 0.26, tensionFall: 0.52,
      surgeRate: 0.20, slackGrace: 1.5, restProgress: 0.45,
      regress: 0.05, landDistance: 1.4
    },
    pip: { fov: 20, back: 2.6, height: 0.70, side: 0.26, lookY: 0.28, follow: 8 },

    /* 留存系统（叠加在 1:1 玩法之上，不改变原版外观与手感） */
    score: {
      comboCap: 8,         // 连击加成上限档位
      comboStep: 0.2,      // 每多连一杆，积分 ×(1 + n*0.2)
      dailyBonusCasts: 5,  // 每日首渔加成可享竿数
      dailyMult: 2,        // 每日首渔加成倍率
      sidebarBonus: 1      // 从侧边栏复访额外 +1 竿
    },

    /* 激进运营化系统（广告变现 / 排行榜 / 订阅召回 / 赛季 / 成就 / 裂变分享）
       全部遵循抖音小游戏规范：激励视频仅作可选奖励、绝不强制；分享不强制；
       订阅需用户主动授权；内购/强制广告/强制分享一律不做。 */
    ops: {
      adUnitId: '',            // 抖音后台「流量主-激励视频」创建后填入广告位 ID；留空则入口自动隐藏
      subscribeTmplIds: ['TEMPLATE_ID_REPLACE'],  // 抖音后台「订阅消息」模板 ID，需自行申请
      goldenBaitRareBoost: 3.2, // 黄金诱饵对稀有鱼(rarity<0.5)权重放大倍数
      season: {
        durationDays: 7,
        // 赛季积分：每条鱼 round((1.20-rarity)*50 + weight*2)
        tiers: [
          { points: 200,  reward: 'double',   label: '双倍积分 ×3 竿' },
          { points: 600,  reward: 'golden',   label: '黄金诱饵 ×5 竿' },
          { points: 1200, reward: 'supply',   label: '每日补给 +5 竿' },
          { points: 2400, reward: 'title',    label: '头衔·湖王 +500 积分' }
        ]
      },
      achievements: [
        { id: 'first',    name: '初出茅庐', desc: '钓起你的第一条鱼',        reward: 100 },
        { id: 'combo10',  name: '连竿高手', desc: '单局达成 10 连击',        reward: 200 },
        { id: 'combo20',  name: '竿无虚发', desc: '单局达成 20 连击',        reward: 400 },
        { id: 'all15',    name: '图鉴大师', desc: '集齐全部 15 种鱼',        reward: 800 },
        { id: 'big',      name: '百竿有余', desc: '累计钓起 100 条鱼',       reward: 500 },
        { id: 'sword',    name: '剑鱼猎人', desc: '钓起传说中的剑鱼',        reward: 600 },
        { id: 'score5k',  name: '积分达人', desc: '累计积分达到 5000',       reward: 500 },
        { id: 'score20k', name: '垂钓宗师', desc: '累计积分达到 20000',      reward: 1000 }
      ],
      /* 每日任务：本地确定性，零服务端 */
      quests: [
        { id: 'catch3', goal: 3, reward: 150, label: '今日钓起 3 条鱼' },
        { id: 'combo5', goal: 5, reward: 120, label: '达成 5 连击' },
        { id: 'rare1',  goal: 1, reward: 200, label: '钓起 1 条稀有鱼' }
      ],
      /* 限时鱼群出没：按 3 小时桶轮换稀有鱼，每桶前 45 分钟为活跃窗口 */
      event: {
        bucketHours: 3, activeMinutes: 45, boost: 4.0,
        pool: ['redbream', 'pike', 'macks', 'mahimahi', 'yellowfin', 'cobia']
      },
      /* 7 天连签：第 N 天奖励，第 7 天额外 +黄金诱饵 ×5 竿 */
      signin: [100, 150, 200, 250, 300, 350, 500]
    },

    /* 玩法扩充（打破「只会钓鱼」的单调感）：
       钓位决策 + 天气/昼夜 + 杂物与鱼群事件 + 抄网小游戏 + 钓具养成。
       全部本地确定性计算，不改变原版九状态状态机与核心手感。 */
    extra: {
      /* 钓位：决定鱼种偏好，选错就钓不到想要的鱼 */
      spots: [
        { id: 'shore', name: '近岸浅滩', tip: '鲫鱼鲈鱼扎堆，咬口轻好中', pref: ['crucian', 'bass', 'carp', 'grass'], mult: 2.4 },
        { id: 'mid',   name: '中层水域', tip: '掠食者活跃，起竿要快',   pref: ['bass', 'blackbream', 'redbream', 'jackmack', 'pike', 'macks'], mult: 2.2 },
        { id: 'deep',  name: '远水深区', tip: '大物出没，力量惊人',     pref: ['mahimahi', 'cobia', 'grouper', 'yellowfin', 'swordfish'], mult: 2.6 },
        { id: 'weed',  name: '水草丛边', tip: '伏击型出没，扬竿窗口极短', pref: ['flounder', 'jackmack', 'grass', 'macks'], mult: 2.3 }
      ],
      spotOtherMult: 0.42,        // 非偏好鱼种在该钓位的权重系数
      spotDistBias: { shore: -6, mid: 0, deep: 8, weed: -2 },  // 钓位对最佳抛投距离的影响（米）

      /* 天气：每 3 小时轮换一次（按本地时间桶，确定性可复现） */
      weatherHours: 3,
      weather: [
        { id: 'clear', name: '晴',   bite: 1.00, rare: 1.00, desc: '风平浪静' },
        { id: 'cloud', name: '多云', bite: 1.18, rare: 1.08, desc: '气压起伏，鱼更活跃' },
        { id: 'rain',  name: '雨',   bite: 1.50, rare: 1.30, desc: '落雨增氧，鱼口暴增' },
        { id: 'fog',   name: '雾',   bite: 0.78, rare: 1.45, desc: '雾里大物敢靠近' }
      ],

      /* 时段：改变咬口、稀有权重与画面明暗 */
      times: [
        { id: 'dawn',  name: '清晨', bite: 1.20, rare: 1.00, dark: 0.22 },
        { id: 'noon',  name: '正午', bite: 0.85, rare: 0.85, dark: 0.00 },
        { id: 'dusk',  name: '黄昏', bite: 1.35, rare: 1.20, dark: 0.42 },
        { id: 'night', name: '夜钓', bite: 0.95, rare: 1.60, dark: 0.82 }
      ],

      /* 杂物：偶尔钓到的东西，给少量积分，不进图鉴 */
      junk: [
        { id: 'weed', name: '一丛水草', score: 20, tip: '缠住了钩，得剪掉' },
        { id: 'boot', name: '一只旧靴子', score: 30, tip: '前一位钓友留下的' },
        { id: 'can',  name: '空饮料罐', score: 25, tip: '已折算环保积分' }
      ],
      junkChance: 0.07,

      /* 鱼群路过：短时间内连续几竿必上稀有鱼并加成 */
      swarmChance: 0.10, swarmCasts: 3, swarmMult: 1.35,
      swarmPool: ['redbream', 'macks', 'pike', 'mahimahi', 'yellowfin'],

      /* 抄网小游戏：大鱼起身后要卡时机抄网，成功给额外积分 */
      net: {
        enabled: true, minWeight: 3, minRarity: 0.50,
        zoneW: 0.17, speed: 1.05, speedUp: 0.22, timeLimit: 7,
        perfect: 0.05, perfectMult: 2.0, goodMult: 1.5, goodScore: 120
      },

      /* 钓具：积分消耗出口，提供长期养成目标 */
      gear: [
        { id: 'rod',  name: '鱼竿', desc: '抛投距离', costs: [400, 1200], levels: ['竹竿', '碳素竿', '战竿'], effects: ['46m', '52m', '60m'] },
        { id: 'line', name: '鱼线', desc: '抗断线', costs: [350, 1000], levels: ['棉线', '碳线', '竞技线'], effects: ['张力100%', '张力106%', '张力113%'] },
        { id: 'hook', name: '鱼钩', desc: '稀有鱼与咬口', costs: [500, 1400], levels: ['普通钩', '倒刺钩', '荧光钩'], effects: ['稀有×1.0', '稀有×1.2', '稀有×1.4'] }
      ]
    },

    /* 15 种鱼，逐项照搬（含 10 种海水鱼） */
    species: [
      { id:'crucian', name:'鲫鱼', latin:'Carassius auratus', color:'#b9c2a0',
        weight:[0.12,0.75], lengthK:30, strength:0.60, wait:[4.5,10], window:1.9,
        pref:[7,20], staminaSec:6.5, rarity:1.20, tip:'贴着岸边的浅水活动，咬口很轻，浮漂只是轻轻一顿。' },
      { id:'bass', name:'鲈鱼', latin:'Lateolabrax maculatus', color:'#95a37a',
        weight:[0.45,2.6], lengthK:34, strength:0.95, wait:[6,13], window:1.45,
        pref:[14,30], staminaSec:8.5, rarity:1.00, tip:'中层水域的掠食者，咬钩干脆，起竿要快。' },
      { id:'carp', name:'鲤鱼', latin:'Cyprinus carpio', color:'#c9a05a',
        weight:[1.2,7.5], lengthK:40, strength:1.25, wait:[9,18], window:1.60,
        pref:[18,38], staminaSec:11, rarity:0.85, tip:'力气沉稳，遛鱼别急着拉，慢慢耗它的体力。' },
      { id:'grass', name:'草鱼', latin:'Ctenopharyngodon idella', color:'#a3b078',
        weight:[2.0,11], lengthK:42, strength:1.45, wait:[11,20], window:1.50,
        pref:[24,44], staminaSec:13, rarity:0.60, tip:'体重扎实，张力一旦见红就很容易断线。' },
      { id:'pike', name:'狗鱼', latin:'Esox lucius', color:'#7f9070',
        weight:[1.5,9], lengthK:43, strength:1.60, wait:[9,17], window:1.15,
        pref:[26,46], staminaSec:12, rarity:0.45, tip:'要抛到远处才有机会，咬口极快，一犹豫就没了。' },
      { id:'jackmack', name:'竹荚鱼', latin:'Trachurus japonicus', color:'#94a7ad',
        weight:[0.20,1.6], lengthK:32, strength:0.85, wait:[7,14], window:1.30,
        pref:[18,32], staminaSec:8, rarity:0.85, tip:'近海成群的小型鱼，尾柄上一排棱鳞，咬口又轻又快。' },
      { id:'flounder', name:'牙鲆', latin:'Paralichthys olivaceus', color:'#9c8f74',
        weight:[0.40,3.5], lengthK:36, strength:1.00, wait:[8,16], window:1.45,
        pref:[16,30], staminaSec:9, rarity:0.55, tip:'两只眼睛长在同一侧，贴着沙底伏击，中钩后只会横向压底。' },
      { id:'blackbream', name:'黑鲷', latin:'Acanthopagrus schlegelii', color:'#8a9296',
        weight:[0.60,3.2], lengthK:33, strength:1.15, wait:[9,17], window:1.35,
        pref:[22,36], staminaSec:9.5, rarity:0.65, tip:'礁石边的高背黑鲷，个头不大，力气却比看上去凶。' },
      { id:'redbream', name:'真鲷', latin:'Pagrus major', color:'#c0836f',
        weight:[1.0,7.0], lengthK:34, strength:1.30, wait:[10,19], window:1.30,
        pref:[24,38], staminaSec:10.5, rarity:0.50, tip:'粉红色的高背真鲷，起竿后会一头往深处扎。' },
      { id:'macks', name:'蓝点马鲛', latin:'Scomberomorus niphonius', color:'#7d95a6',
        weight:[1.5,9.0], lengthK:40, strength:1.70, wait:[11,20], window:1.05,
        pref:[28,42], staminaSec:14, rarity:0.45, tip:'细长如梭的高速掠食者，第一次冲刺最容易拉断线。' },
      { id:'mahimahi', name:'鲯鳅', latin:'Coryphaena hippurus', color:'#6f9d92',
        weight:[2.0,18], lengthK:42, strength:2.00, wait:[13,23], window:0.95,
        pref:[30,44], staminaSec:17, rarity:0.30, tip:'钝额方头的远洋鱼，从背鳍到尾巴一整条帆，连着跳几次就难按住了。' },
      { id:'cobia', name:'军曹鱼', latin:'Rachycentron canadum', color:'#8b8577',
        weight:[5.0,35], lengthK:40, strength:2.40, wait:[15,26], window:0.85,
        pref:[30,46], staminaSec:24, rarity:0.18, tip:'鲨鱼一样的扁头，贴身发力频率高，别让它把线拖到红区。' },
      { id:'grouper', name:'石斑鱼', latin:'Epinephelus lanceolatus', color:'#8b7f6b',
        weight:[12,75], lengthK:42, strength:2.60, wait:[20,33], window:0.80,
        pref:[30,46], staminaSec:30, rarity:0.07, tip:'礁盘里的巨物，中钩先往洞里钻，前十几秒硬顶最容易断线。' },
      { id:'yellowfin', name:'黄鳍金枪鱼', latin:'Thunnus albacares', color:'#8fa3a8',
        weight:[8.0,55], lengthK:40, strength:2.90, wait:[18,30], window:0.75,
        pref:[32,46], staminaSec:34, rarity:0.10, tip:'纺锤形的远洋快枪手，冲撞又急又密，要靠松手把指针压回来。' },
      { id:'swordfish', name:'剑鱼', latin:'Xiphias gladius', color:'#6d7c86',
        weight:[30,100], lengthK:45, strength:3.60, wait:[26,40], window:0.60,
        pref:[34,46], staminaSec:60, rarity:0.04, tip:'百公斤级的海上大物，扬竿窗口只有半秒多，遛鱼要以分钟计。' }
    ],

    /* 全部 UI 文案，逐字照搬 */
    text: {
      loading: '正在生成湖岸',
      brand: '湖畔垂钓 · ', brandBold: 'LAKESIDE',
      recordsChip: '鱼获 ', soundOn: '音效 开', soundOff: '音效 关',
      hintIdle: '拖动选择落点，按住蓄力，松开抛竿',
      hintCharge: '松开抛竿', hintChargeFull: '松开抛出！',
      hintWait: '静静等待浮漂下沉…（过早点击会惊跑鱼）',
      hintBite: '咬钩了！立刻点击扬竿！',
      hintSurge: '鱼在发力！先松手，别硬拉',
      hintRed: '张力过高！立刻松手，触顶就断线',
      hintYellow: '线太松了，赶紧按住收一点线',
      hintHold: '保持按住，让进度条走满',
      hintFight: '按住收线，把指针稳在绿区',
      lockTooEarly: '太早了，浮漂还没动，鱼被惊跑了',
      lockMiss: '鱼跑了…下次快一点',
      lockSnap: '啪！张力触顶，鱼线断了，鱼跑了',
      lockSlack: '线松太久，鱼脱钩溜走了',
      lockRetrieve: '收线…',
      power: '力量 ',
      capSnap: '断线', capSlack: '脱钩',
      labelProgress: '收线进度', labelTension: '鱼线张力',
      labelDist: '鱼距岸边', labelReel: '收线状态',
      reelHigh: '张力过高', reelHold: '收线中', reelWait: '待收线', reelInit: '松线',
      fightDefault: '按住收线，让指针停在绿色区间',
      fightSurge: '鱼在发力！松开手让指针回落',
      fightRed: '快触顶了！立刻松手，否则断线',
      fightYellow: '线太松，再不收线就要脱钩',
      fightHold: '保持按住，让收线进度走满',
      fightIdle: '按住收线，松手放线，指针稳在绿区',
      pipTag: '浮漂视角',
      pipObserve: '观察中', pipFly: '入水', pipBite: '咬口', pipFight: '遛鱼',
      startTitle: '湖畔垂钓',
      startSub: '清晨的湖面很安静，只等一次咬口',
      howto: [
        ['抛竿', '按住鼠标 / 长按屏幕蓄力，松开抛出'],
        ['落点', '蓄力时拖动屏幕，自由选择抛投位置'],
        ['扬竿', '浮漂下沉的瞬间点击，错过鱼就跑了'],
        ['遛鱼', '按住收线、松手放线，把指针稳在绿区']
      ],
      btnStart: '开始垂钓',
      rTag: '上鱼啦', rContinue: '继续垂钓',
      rLen: '长度', rWeight: '重量', rTime: '用时',
      recTitle: '本场记录', recH2: '鱼获', recEmpty: '还没有鱼获',
      recSummaryEmpty: '尚未有收获', btnClose: '关闭',
      /* 叠加系统：图鉴 / 每日补给 / 积分连击 */
      albumBtn: '图鉴', albumTitle: '鱼类图鉴', albumCount: '已收录',
      albumLocked: '未收录', albumNew: '新', albumRarity: '稀有度',
      dailyTitle: '每日补给', dailySub: '每天回来，都有小奖励',
      dailyBonusLabel: '今日首渔加成', dailyBonusUnit: '竿', dailyScore: '积分',
      dailyGo: '开始垂钓', dailySidebar: '前往侧边栏复访', dailySidebarDone: '已复访 · 今日加成 +1',
      dailyAlbum: '图鉴', hudScore: '积分 ', comboX: '连击 ×', comboGain: '积分 +',
      recAlbum: '图鉴',
      /* 运营化：排行 / 赛季 / 成就 / 福利 / 复活 / 分享 / 召回 */
      opsBtn: '运营', opsTitle: '运营中心',
      tabRank: '排行', tabSeason: '赛季', tabAch: '成就', tabReward: '福利',
      rankTitle: '排行榜', rankMyBest: '我的最佳', rankMyRank: '我的排名',
      rankFriends: '好友榜', rankAll: '全服榜', rankEmpty: '暂无排行数据',
      rankNote: '抖音好友关系链实时排行 · 不收集任何个人信息', rankRefresh: '刷新',
      seasonTitle: '赛季', seasonProgress: '赛季积分', seasonDaysLeft: '天后结算',
      seasonTier: '奖励档位', seasonClaim: '领取', seasonClaimed: '已领取',
      seasonRewardDouble: '双倍积分 ×3 竿', seasonRewardGolden: '黄金诱饵 ×5 竿',
      seasonRewardSupply: '每日补给 +5 竿', seasonRewardTitle: '头衔·湖王 +500',
      seasonSettled: '本赛季已结算',
      achTitle: '成就', achLocked: '未解锁', achUnlocked: '已解锁', achClaim: '领取', achGot: '已领',
      rewardTitle: '福利 · 看广告得奖励',
      rewardGolden: '黄金诱饵 ×5 竿（稀有鱼概率↑）',
      rewardDouble: '双倍积分 ×3 竿',
      rewardSupply: '每日补给 +5 竿',
      reviveTitle: '鱼跑了…', reviveDesc: '看一段广告，原地再抛一竿，同一条鱼还在等你',
      reviveAd: '看广告复活', reviveFree: '再试一次', reviveClose: '放弃这竿',
      shareBtn: '炫耀一下', shareDone: '已分享', shareHint: '把高光时刻发给好友',
      subTitle: '召回提醒', subDesc: '开启后，补给刷新 / 稀有鱼出没会主动提醒你回来',
      subBtn: '开启召回提醒', subDone: '已开启召回', subPending: '待授权',
      dailyAd: '看广告 +5 竿补给', buffGolden: '黄金诱饵', buffDouble: '双倍积分',
      hudSeason: '赛季 ',
      /* 运营化 2.0：每日任务 / 限时鱼群 / 连续签到 */
      tabTask: '任务', taskTitle: '每日任务', taskClaim: '领取', taskClaimed: '已领',
      taskReward: '奖励', taskProg: '进度',
      eventFish: '鱼群出没', eventBoost: '概率 ×4', eventLeft: '剩余',
      eventOff: '下一波鱼群即将抵达', eventHint: '限时窗口 · 错过等下一轮',
      signTitle: '连续签到', signStreak: '连签', signBtn: '签到',
      signDone: '已签', signDay: '第', signDayUnit: '天', signPlus: '+',
      /* 玩法扩充 */
      spotTitle: '钓位', spotTip: '换个钓位，鱼种就变了',
      envChip: '天气', timeChip: '时段',
      gearTitle: '钓具', gearLevel: 'Lv.', gearMax: '已满级', gearUpgrade: '升级',
      gearCost: '积分', gearOwned: '已拥有',
      netTitle: '抄网！', netHint: '指针进入绿区时点击抄网',
      netPerfect: '完美抄网！', netGood: '抄网成功', netFail: '抄网失败，鱼溜了',
      netBonus: '抄网加成', netTimeLeft: '剩余',
      junkTitle: '钓到了杂物', junkScore: '环保积分', junkAlbum: '未入图鉴',
      swarmBanner: '鱼群路过！连续 ', swarmCasts: ' 竿必中稀有鱼',
      swarmEnd: '鱼群散了'
    }
  };

  G.CFG = CFG;
  if (typeof module !== 'undefined' && module.exports) module.exports = CFG;
})(typeof GameGlobal !== 'undefined' ? GameGlobal : window);
