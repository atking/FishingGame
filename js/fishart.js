/* 由原版 FISH_ART + drawFish 整段移植（1:1），仅替换颜色规范化调用 */
(function (g) {
  "use strict";
  var G = g.Lake = g.Lake || {};
  var clamp = function (v,a,b) { return Math.min(b, Math.max(a,v)); };
  var lerp = function (a,b,t) { return a + (b-a)*t; };

const FISH_ART = {
  // 鲫鱼：体高背厚侧扁、头小吻钝、无须、背鳍长且起点靠前、尾鳍浅叉
  crucian: {
    top: [[0.00,-0.020],[0.05,-0.112],[0.14,-0.175],[0.30,-0.205],[0.48,-0.196],[0.66,-0.156],[0.82,-0.100],[0.93,-0.050],[0.975,-0.034]],
    bottom: [[0.975,0.034],[0.88,0.075],[0.72,0.136],[0.52,0.186],[0.32,0.194],[0.16,0.146],[0.06,0.086],[0.00,0.020]],
    dorsal:  { x0:0.26, x1:0.68, h:0.115, peak:0.18 },
    anal:    { x0:0.60, x1:0.78, h:0.068, peak:0.32, dir:1 },
    pelvic:  { x0:0.34, x1:0.46, h:0.062, peak:0.30, dir:1 },
    tail:    { spread:0.128, notch:0.050, ped:0.036 },
    eye:     { x:0.100, y:-0.050, r:0.026 },
    mouthTip: 0.026,
  },
  // 鲤鱼：比鲫鱼更长、口边两对须、背鳍长且前缘硬刺、尾鳍深叉、体色金黄
  carp: {
    top: [[0.00,-0.016],[0.06,-0.090],[0.16,-0.150],[0.32,-0.172],[0.52,-0.162],[0.70,-0.122],[0.85,-0.076],[0.94,-0.046],[0.980,-0.030]],
    bottom: [[0.980,0.030],[0.88,0.068],[0.72,0.112],[0.52,0.152],[0.32,0.162],[0.16,0.120],[0.05,0.060],[0.00,0.014]],
    dorsal:  { x0:0.27, x1:0.72, h:0.106, peak:0.15, spike:true },
    anal:    { x0:0.64, x1:0.80, h:0.066, peak:0.30, dir:1 },
    pelvic:  { x0:0.38, x1:0.50, h:0.062, peak:0.30, dir:1 },
    tail:    { spread:0.164, notch:0.086, ped:0.032 },
    eye:     { x:0.105, y:-0.046, r:0.024 },
    barbels: true,
  },
  // 草鱼：圆筒形细长、头宽吻钝、无须、鳞大、背鳍起点在腹鳍之前、尾鳍深叉
  grass: {
    top: [[0.00,-0.030],[0.020,-0.048],[0.075,-0.090],[0.16,-0.118],[0.30,-0.126],[0.50,-0.120],[0.70,-0.100],[0.86,-0.066],[0.95,-0.040],[0.985,-0.028]],
    bottom: [[0.985,0.028],[0.88,0.048],[0.70,0.078],[0.50,0.094],[0.30,0.102],[0.14,0.090],[0.05,0.060],[0.00,0.026]],
    dorsal:  { x0:0.30, x1:0.52, h:0.090, peak:0.45 },
    anal:    { x0:0.66, x1:0.82, h:0.068, peak:0.35, dir:1 },
    pelvic:  { x0:0.43, x1:0.55, h:0.058, peak:0.32, dir:1 },
    tail:    { spread:0.156, notch:0.092, ped:0.029 },
    eye:     { x:0.092, y:-0.044, r:0.022 },
    mouthTip: 0.030,
  },
  // 鲈鱼（大口黑鲈）：纺锤形、口裂大且上颌超过眼后缘、背鳍硬棘部与软条部中间凹缺、尾鳍略凹
  bass: {
    top: [[0.00,-0.008],[0.07,-0.076],[0.17,-0.126],[0.33,-0.152],[0.50,-0.146],[0.68,-0.112],[0.84,-0.072],[0.94,-0.042],[0.985,-0.028]],
    bottom: [[0.985,0.028],[0.88,0.060],[0.70,0.106],[0.50,0.142],[0.32,0.148],[0.18,0.114],[0.08,0.062],[0.00,0.018]],
    dorsal:  { x0:0.26, x1:0.44, h:0.098, peak:0.50, spines:6 },
    dorsal2: { x0:0.485, x1:0.70, h:0.082, peak:0.40 },
    anal:    { x0:0.68, x1:0.82, h:0.062, peak:0.35, dir:1 },
    pelvic:  { x0:0.38, x1:0.48, h:0.058, peak:0.30, dir:1 },
    tail:    { spread:0.132, notch:0.030, ped:0.031 },
    eye:     { x:0.115, y:-0.044, r:0.025 },
    mouth: 0.290,
  },
  // 狗鱼：极度细长、吻扁如鸭嘴、背鳍与臀鳍极度后移到尾柄前、尾鳍深叉、体侧斑纹
  pike: {
    top: [[0.00,-0.020],[0.030,-0.024],[0.075,-0.026],[0.120,-0.036],[0.180,-0.060],[0.28,-0.081],[0.48,-0.086],[0.68,-0.078],[0.84,-0.060],[0.94,-0.038],[0.985,-0.025]],
    bottom: [[0.985,0.025],[0.92,0.042],[0.78,0.062],[0.60,0.080],[0.40,0.085],[0.24,0.070],[0.170,0.046],[0.120,0.028],[0.075,0.020],[0.035,0.016],[0.00,0.014]],
    dorsal:  { x0:0.775, x1:0.885, h:0.104, peak:0.50 },
    anal:    { x0:0.795, x1:0.895, h:0.090, peak:0.45, dir:1 },
    pelvic:  { x0:0.300, x1:0.380, h:0.052, peak:0.30, dir:1 },
    tail:    { spread:0.142, notch:0.090, ped:0.024 },
    eye:     { x:0.135, y:-0.020, r:0.019 },
    spots: true,
    bill: 0.150,
  },

  /* ---------------- 海水鱼 ---------------- */

  // 竹荚鱼：纺锤形细身、吻尖、尾柄细且带一排棱鳞、叉尾
  jackmack: {
    top: [[0.000,-0.014],[0.050,-0.052],[0.130,-0.082],[0.280,-0.098],[0.460,-0.094],[0.660,-0.076],[0.820,-0.046],[0.930,-0.026],[0.978,-0.018]],
    bottom: [[0.978,0.018],[0.900,0.034],[0.740,0.058],[0.560,0.080],[0.380,0.086],[0.220,0.074],[0.100,0.052],[0.030,0.024],[0.000,0.012]],
    dorsal:  { x0:0.300, x1:0.520, h:0.058, peak:0.45 },
    dorsal2: { x0:0.580, x1:0.700, h:0.034, peak:0.40 },
    anal:    { x0:0.600, x1:0.720, h:0.038, peak:0.40, dir:1 },
    pelvic:  { x0:0.300, x1:0.400, h:0.038, peak:0.30, dir:1 },
    tail:    { spread:0.115, notch:0.070, ped:0.020 },
    eye:     { x:0.072, y:-0.030, r:0.019 },
    mouthTip: 0.020,
    scutes: true,
  },
  // 牙鲆：扁平椭圆形、两眼同在偏上侧、背鳍臀鳍连成整圈裙边、尾鳍小而圆
  flounder: {
    top: [[0.000,-0.042],[0.060,-0.104],[0.160,-0.168],[0.320,-0.208],[0.500,-0.216],[0.680,-0.194],[0.820,-0.148],[0.910,-0.090],[0.958,-0.050]],
    bottom: [[0.958,0.048],[0.900,0.098],[0.780,0.158],[0.600,0.202],[0.420,0.212],[0.260,0.186],[0.140,0.138],[0.050,0.078],[0.000,0.038]],
    dorsal:  { x0:0.110, x1:0.905, h:0.062, peak:0.45, follow:true },
    anal:    { x0:0.150, x1:0.885, h:0.058, peak:0.45, dir:1, follow:true },
    pelvic:  { x0:0.300, x1:0.395, h:0.026, peak:0.30, dir:1 },
    tail:    { spread:0.148, notch:0.010, ped:0.072, round:true },
    eyes:    [[0.088,-0.096,0.020],[0.150,-0.104,0.018]],
    mouthTip: 0.030,
  },
  // 黑鲷：额部陡、体高背厚、背鳍硬棘长、尾鳍浅叉
  blackbream: {
    top: [[0.000,-0.030],[0.032,-0.072],[0.090,-0.132],[0.200,-0.198],[0.380,-0.230],[0.560,-0.224],[0.720,-0.188],[0.850,-0.128],[0.930,-0.068],[0.978,-0.034]],
    bottom: [[0.978,0.034],[0.900,0.078],[0.760,0.148],[0.580,0.202],[0.400,0.220],[0.240,0.194],[0.120,0.138],[0.040,0.068],[0.000,0.026]],
    dorsal:  { x0:0.220, x1:0.660, h:0.092, peak:0.30, spines:9 },
    anal:    { x0:0.620, x1:0.780, h:0.074, peak:0.32, dir:1 },
    pelvic:  { x0:0.300, x1:0.420, h:0.068, peak:0.30, dir:1 },
    tail:    { spread:0.145, notch:0.068, ped:0.036 },
    eye:     { x:0.086, y:-0.056, r:0.023 },
    mouthTip: 0.020,
  },
  // 真鲷：高背、大眼、背鳍更长、尾鳍深叉
  redbream: {
    top: [[0.000,-0.026],[0.040,-0.066],[0.100,-0.130],[0.220,-0.194],[0.400,-0.226],[0.580,-0.220],[0.730,-0.182],[0.860,-0.122],[0.935,-0.064],[0.978,-0.032]],
    bottom: [[0.978,0.032],[0.900,0.076],[0.750,0.146],[0.570,0.196],[0.390,0.212],[0.230,0.186],[0.110,0.130],[0.040,0.064],[0.000,0.024]],
    dorsal:  { x0:0.200, x1:0.680, h:0.090, peak:0.30, spines:8 },
    anal:    { x0:0.640, x1:0.800, h:0.072, peak:0.32, dir:1 },
    pelvic:  { x0:0.280, x1:0.400, h:0.066, peak:0.30, dir:1 },
    tail:    { spread:0.160, notch:0.098, ped:0.032 },
    eye:     { x:0.092, y:-0.052, r:0.028 },
    mouthTip: 0.020,
  },
  // 蓝点马鲛：极细长的梭形、吻尖、尾柄极细、深叉尾、鳍后有小鳍
  macks: {
    top: [[0.000,-0.010],[0.030,-0.028],[0.080,-0.048],[0.180,-0.062],[0.340,-0.068],[0.560,-0.064],[0.740,-0.050],[0.860,-0.032],[0.940,-0.020],[0.978,-0.014]],
    bottom: [[0.978,0.014],[0.920,0.024],[0.800,0.042],[0.620,0.056],[0.440,0.060],[0.280,0.052],[0.140,0.036],[0.050,0.020],[0.000,0.009]],
    dorsal:  { x0:0.240, x1:0.400, h:0.058, peak:0.45 },
    dorsal2: { x0:0.460, x1:0.560, h:0.032, peak:0.40 },
    anal:    { x0:0.500, x1:0.600, h:0.034, peak:0.40, dir:1 },
    pelvic:  { x0:0.300, x1:0.380, h:0.030, peak:0.30, dir:1 },
    tail:    { spread:0.130, notch:0.090, ped:0.014 },
    eye:     { x:0.068, y:-0.022, r:0.016 },
    finlets: 4,
    mouthTip: 0.020,
  },
  // 鲯鳅：钝直方头、从脑后到尾柄一整条长背鳍、腹鳍很长、深叉尾
  mahimahi: {
    top: [[0.000,-0.028],[0.018,-0.070],[0.055,-0.100],[0.140,-0.114],[0.300,-0.120],[0.520,-0.114],[0.720,-0.096],[0.860,-0.062],[0.940,-0.034],[0.978,-0.022]],
    bottom: [[0.978,0.022],[0.920,0.040],[0.780,0.070],[0.580,0.092],[0.380,0.098],[0.220,0.088],[0.100,0.062],[0.030,0.030],[0.000,0.014]],
    dorsal:  { x0:0.060, x1:0.860, h:0.072, peak:0.35, follow:true },
    anal:    { x0:0.560, x1:0.840, h:0.056, peak:0.45, dir:1, follow:true },
    pelvic:  { x0:0.300, x1:0.395, h:0.072, peak:0.35, dir:1 },
    tail:    { spread:0.150, notch:0.110, ped:0.026 },
    eye:     { x:0.078, y:-0.050, r:0.022 },
    mouthTip: 0.028,
  },
  // 军曹鱼：鲨鱼式扁头、长圆筒身、背鳍连着背线一路到尾、圆尾
  cobia: {
    top: [[0.000,-0.018],[0.040,-0.042],[0.100,-0.064],[0.220,-0.084],[0.400,-0.092],[0.620,-0.086],[0.780,-0.068],[0.880,-0.044],[0.945,-0.026],[0.978,-0.018]],
    bottom: [[0.978,0.018],[0.930,0.030],[0.820,0.052],[0.640,0.070],[0.460,0.078],[0.300,0.072],[0.160,0.056],[0.060,0.034],[0.000,0.020]],
    dorsal:  { x0:0.140, x1:0.860, h:0.040, peak:0.50, follow:true },
    anal:    { x0:0.600, x1:0.840, h:0.038, peak:0.45, dir:1, follow:true },
    pelvic:  { x0:0.260, x1:0.360, h:0.038, peak:0.30, dir:1 },
    tail:    { spread:0.138, notch:0.016, ped:0.060, round:true },
    eye:     { x:0.070, y:-0.030, r:0.017 },
    mouth: 0.190,
  },
  // 黄鳍金枪鱼：粗壮纺锤形、第一背鳍矮、第二背鳍与臀鳍高而呈镰刀状、新月尾、鳍后小鳍
  yellowfin: {
    top: [[0.000,-0.014],[0.030,-0.052],[0.100,-0.098],[0.240,-0.140],[0.420,-0.152],[0.600,-0.142],[0.760,-0.104],[0.880,-0.058],[0.945,-0.030],[0.978,-0.020]],
    bottom: [[0.978,0.020],[0.920,0.042],[0.800,0.086],[0.620,0.128],[0.440,0.140],[0.260,0.126],[0.120,0.090],[0.040,0.044],[0.000,0.014]],
    dorsal:  { x0:0.260, x1:0.400, h:0.098, peak:0.35 },
    dorsal2: { x0:0.440, x1:0.520, h:0.130, peak:0.24 },
    anal:    { x0:0.500, x1:0.580, h:0.108, peak:0.26, dir:1 },
    pelvic:  { x0:0.320, x1:0.400, h:0.052, peak:0.30, dir:1 },
    tail:    { spread:0.150, notch:0.122, ped:0.022 },
    eye:     { x:0.060, y:-0.030, r:0.017 },
    finlets: 5,
  },
  // 石斑鱼：厚实圆桶身、头大嘴阔、背鳍硬棘部明显、圆尾
  grouper: {
    top: [[0.000,-0.030],[0.030,-0.086],[0.090,-0.148],[0.200,-0.196],[0.380,-0.218],[0.560,-0.212],[0.720,-0.180],[0.840,-0.126],[0.920,-0.070],[0.972,-0.038]],
    bottom: [[0.972,0.038],[0.880,0.084],[0.720,0.152],[0.520,0.202],[0.340,0.216],[0.200,0.200],[0.100,0.156],[0.030,0.086],[0.000,0.030]],
    dorsal:  { x0:0.160, x1:0.660, h:0.082, peak:0.28, spines:9 },
    anal:    { x0:0.620, x1:0.800, h:0.068, peak:0.30, dir:1 },
    pelvic:  { x0:0.240, x1:0.380, h:0.070, peak:0.30, dir:1 },
    tail:    { spread:0.150, notch:0.012, ped:0.062, round:true },
    eye:     { x:0.084, y:-0.084, r:0.021 },
    mouth: 0.240,
  },
  // 剑鱼：剑状长吻、高帆状第一背鳍、纤细尾柄、新月尾
  swordfish: {
    top: [[0.240,-0.022],[0.280,-0.062],[0.360,-0.096],[0.500,-0.116],[0.660,-0.112],[0.800,-0.084],[0.890,-0.046],[0.945,-0.026],[0.978,-0.018]],
    bottom: [[0.978,0.018],[0.920,0.040],[0.820,0.074],[0.680,0.100],[0.520,0.106],[0.380,0.092],[0.300,0.062],[0.260,0.036],[0.240,0.020]],
    dorsal:  { x0:0.300, x1:0.460, h:0.150, peak:0.30 },
    dorsal2: { x0:0.720, x1:0.840, h:0.038, peak:0.45 },
    anal:    { x0:0.700, x1:0.840, h:0.038, peak:0.45, dir:1 },
    pelvic:  { x0:0.420, x1:0.500, h:0.036, peak:0.30, dir:1 },
    tail:    { spread:0.135, notch:0.104, ped:0.020 },
    eye:     { x:0.300, y:-0.042, r:0.019 },
    sword: true,
  },
};

// 沿背部/腹部控制点插值出某个 x 处的轮廓高度
// 注意 top 数组由吻端到尾柄（x 递增），bottom 数组由尾柄回吻端（x 递减），两种都要能吃
function profY(pts, x) {
  const n = pts.length;
  const asc = pts[0][0] < pts[n - 1][0];
  const xa = asc ? pts[0][0] : pts[n - 1][0];
  const xb = asc ? pts[n - 1][0] : pts[0][0];
  if (x <= xa) return asc ? pts[0][1] : pts[n - 1][1];
  if (x >= xb) return asc ? pts[n - 1][1] : pts[0][1];
  for (let i = 1; i < n; i++) {
    const x0 = pts[i - 1][0], x1 = pts[i][0];
    if (asc ? x <= x1 : x >= x1) {
      const d = x1 - x0 || 1;
      return lerp(pts[i - 1][1], pts[i][1], (x - x0) / d);
    }
  }
  return pts[n - 1][1];
}

// Catmull-Rom 转贝塞尔：曲线精确穿过每个控制点，closed 时首尾相接
// 控制点 x 会被夹在相邻两点的 x 区间内，避免吻端/尾柄这类竖直端边被样条顶出"倒钩"
function crPath(ctx, pts, L, closed) {
  const n = pts.length;
  const P = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  ctx.beginPath();
  ctx.moveTo(P(0)[0] * L, P(0)[1] * L);
  const steps = closed ? n : n - 1;
  for (let i = 0; i < steps; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const lo = Math.min(p1[0], p2[0]), hi = Math.max(p1[0], p2[0]);
    ctx.bezierCurveTo(
      clamp(p1[0] + (p2[0] - p0[0]) / 6, lo, hi) * L, (p1[1] + (p2[1] - p0[1]) / 6) * L,
      clamp(p2[0] - (p3[0] - p1[0]) / 6, lo, hi) * L, (p2[1] - (p3[1] - p1[1]) / 6) * L,
      p2[0] * L, p2[1] * L
    );
  }
  if (closed) ctx.closePath();
}

// 由 control 点生成平滑闭合的身体轮廓（Catmull-Rom 转贝塞尔，曲线穿过每个控制点）
function bodyPath(ctx, art, L) {
  // top 由吻端到尾柄，bottom 由尾柄回吻端，首尾相接即为一条完整闭合轮廓
  crPath(ctx, art.top.concat(art.bottom), L, true);
}

// 只描「吻端—腹部—尾柄 / 尾柄—背部—吻端」这条外轮廓，
// 尾柄那头的竖直收边不描，免得在尾鳍上压出一道接缝
function bodyOutline(ctx, art, L) {
  crPath(ctx, art.bottom.concat(art.top), L, false);
}

// 背鳍 / 臀鳍 / 腹鳍：贴体伸出的叶形。
// 前缘陡升 → 弧顶 → 后缘缓收 → 尾角落回体表；基部压进身体，接缝被体色盖住
function finPts(art, L, cfg) {
  const down = cfg.dir > 0;
  const prof = down ? art.bottom : art.top;
  const s = down ? 1 : -1;          // 鳍伸出方向（y 向下为正）
  // 基部压入体内的深度（体长比）：follow 长鳍本来就矮，压太深会整条埋进身体
  const inset = cfg.follow ? 0.006 : 0.016;
  const baseY = x => profY(prof, x) - s * inset;
  const pk = cfg.peak == null ? 0.35 : cfg.peak;
  const xa = cfg.x0, xb = cfg.x1;
  const at = t => lerp(xa, xb, t);
  // 顶边以鳍高最高处所在的身体高度为基准，几乎走直线，只向后回收一点，
  // 这样鳍读起来是一片"帆"，而不是沿背线贴着的窄条
  // follow:true 时顶边贴着体表走等高的边，适合牙鲆/鲯鳅/军曹鱼那种贯穿全身的长鳍
  const ref = baseY(at(pk));
  const h = cfg.h;
  const tip = k => ref + s * h * k;
  const edge = (t, k) => (cfg.follow ? baseY(at(t)) : ref) + s * h * (cfg.follow ? 1 : k);
  const pts = [
    [xa, baseY(xa)],
    [at(pk * 0.34), edge(pk * 0.34, 0.60)],
    [at(pk), edge(pk, 1)],
    [at(pk + (1 - pk) * 0.55), edge(pk + (1 - pk) * 0.55, 0.86)],
    [at(pk + (1 - pk) * 0.86), edge(pk + (1 - pk) * 0.86, 0.62)],
    [xb, baseY(xb)],
  ];
  // 基部沿体表插几个点，闭合边贴着轮廓走，不会在背线/腹线上拱出一道细边
  for (let i = 3; i >= 1; i--) pts.push([at(i / 4), baseY(at(i / 4))]);
  return { down, baseY, at, tip: (t, k) => (cfg.follow ? baseY(at(t)) : ref) + s * h * k, pk, ref, pts };
}

function finPath(ctx, art, L, cfg) {
  crPath(ctx, finPts(art, L, cfg).pts, L, true);
}

// 尾鳍：notch 越大分叉越深；round:true 画成外凸的圆扇形（石斑鱼/军曹鱼/牙鲆）
function tailPath(ctx, art, L) {
  const c = art.tail;
  const xb = 0.945 * L, xt = 1.205 * L;
  ctx.beginPath();
  if (c.round) {
    ctx.moveTo(xb, -c.ped * L);
    ctx.quadraticCurveTo(1.045 * L, -c.spread * 0.95 * L, 1.150 * L, -c.spread * 0.62 * L);
    ctx.quadraticCurveTo(xt, 0, 1.150 * L, c.spread * 0.62 * L);
    ctx.quadraticCurveTo(1.045 * L, c.spread * 0.95 * L, xb, c.ped * L);
    ctx.closePath();
    return;
  }
  ctx.moveTo(xb, -c.ped * L);
  ctx.quadraticCurveTo(1.045 * L, -c.spread * 0.88 * L, xt, -c.spread * L);
  ctx.quadraticCurveTo(xt - 0.018 * L, -c.spread * 0.42 * L, xt - c.notch * L, 0);
  ctx.quadraticCurveTo(xt - 0.018 * L, c.spread * 0.42 * L, xt, c.spread * L);
  ctx.quadraticCurveTo(1.045 * L, c.spread * 0.88 * L, xb, c.ped * L);
  ctx.closePath();
}

function drawFish(canvasEl, sp, lenCm) {
  const ctx = canvasEl.getContext('2d');
  const W = canvasEl.width, H = canvasEl.height;
  ctx.clearRect(0, 0, W, H);

  const art = FISH_ART[sp.id] || FISH_ART.crucian;

  // 体长 → 画面尺寸（鲫鱼与草鱼能看出明显大小差）
  // 上限逻辑：先按体长给尺寸，再被画布高度和宽度两次夹住，百公斤级大物也不会撑出边框
  const SPAN = 1.205;   // 吻端到尾鳍末端的长度（体长比）
  let L = clamp((74 + lenCm * 3.3) / SPAN, 80, 260);
  const depth = Math.max(...art.top.map(p => -p[1]), ...art.bottom.map(p => p[1]));
  const needH = (depth * 2 + (art.dorsal ? art.dorsal.h : 0)) * L;
  if (needH > 96) L *= 96 / needH;
  L = Math.min(L, (W - 18) / SPAN);   // 宽度兜底：最长也不越过画布左右各 9px
  const halfH = depth * L;
  const cy = 62;
  const x0 = W * 0.5 - (SPAN * L) / 2;

  // 平面剪影：鱼身与鳍同一个平涂色，只靠一层淡描边勾边
  const fill = sp.color || '#b9c2a0';
  const outline = 'rgba(16,24,22,.42)';

  ctx.save();
  // 鱼头朝右：整体镜像绘制，鱼仍落在 [x0, x0+SPAN*L] 区间内
  ctx.translate(x0 + SPAN * L, cy);
  ctx.scale(-1, 1);

  const paintFin = () => {
    ctx.fillStyle = fill;
    ctx.globalAlpha = 1;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  // 尾鳍在最后面
  tailPath(ctx, art, L);
  paintFin();

  // 背鳍（鲈鱼分两段，中间留凹缺）
  finPath(ctx, art, L, art.dorsal);
  paintFin();
  if (art.dorsal2) {
    finPath(ctx, art, L, art.dorsal2);
    paintFin();
  }
  // 臀鳍、腹鳍
  finPath(ctx, art, L, art.anal);
  paintFin();
  finPath(ctx, art, L, art.pelvic);
  paintFin();

  // 剑鱼：剑状长吻（先画，根部被身体盖住）
  if (art.sword) {
    ctx.beginPath();
    ctx.moveTo(0.245 * L, -0.021 * L);
    ctx.quadraticCurveTo(0.100 * L, -0.013 * L, 0.000 * L, -0.004 * L);
    ctx.lineTo(0.000 * L, 0.004 * L);
    ctx.quadraticCurveTo(0.100 * L, 0.012 * L, 0.245 * L, 0.019 * L);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 身体
  bodyPath(ctx, art, L);
  ctx.fillStyle = fill;
  ctx.fill();
  bodyOutline(ctx, art, L);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 眼睛（牙鲆两只眼同在偏上侧，用 eyes 数组；其余鱼种单个 eye）
  const eyes = art.eyes || (art.eye ? [art.eye] : []);
  eyes.forEach(ey => {
    ctx.beginPath();
    ctx.arc(ey[0] !== undefined ? ey[0] * L : ey.x * L, ey[1] !== undefined ? ey[1] * L : ey.y * L, (ey[2] !== undefined ? ey[2] : ey.r) * L, 0, Math.PI * 2);
    ctx.fillStyle = '#f6f4e8';
    ctx.fill();
  });
  eyes.forEach(ey => {
    const ex = ey[0] !== undefined ? ey[0] : ey.x;
    const eyy = ey[1] !== undefined ? ey[1] : ey.y;
    const er = ey[2] !== undefined ? ey[2] : ey.r;
    ctx.beginPath();
    ctx.arc(ex * L + er * L * 0.16, eyy * L, er * L * 0.56, 0, Math.PI * 2);
    ctx.fillStyle = '#151b1b';
    ctx.fill();
  });

  // 鳍后的一排小鳍（蓝点马鲛 / 黄鳍金枪鱼）
  if (art.finlets) {
    const n = art.finlets;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < n; i++) {
      const x = 0.795 + i * (0.135 / Math.max(1, n - 1));
      [-1, 1].forEach(s => {
        const y = profY(s < 0 ? art.top : art.bottom, x);
        ctx.beginPath();
        ctx.moveTo(x * L, y * L);
        ctx.lineTo((x + 0.013) * L, y * L);
        ctx.lineTo((x + 0.006) * L, (y + s * 0.018) * L);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.stroke();
      });
    }
  }
  // 尾柄上一排棱鳞（竹荚鱼）
  if (art.scutes) {
    ctx.strokeStyle = 'rgba(18,26,24,.38)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const x = 0.868 + i * 0.022;
      ctx.beginPath();
      ctx.moveTo(x * L, -0.019 * L);
      ctx.lineTo((x + 0.009) * L, 0.017 * L);
      ctx.stroke();
    }
  }

  // ---- 各鱼种的识别细节 ----
  if (art.barbels) {
    // 鲤鱼：口边两对须
    ctx.strokeStyle = 'rgba(40,29,16,.72)';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.012 * L, 0.014 * L);
    ctx.quadraticCurveTo(0.008 * L, 0.070 * L, 0.060 * L, 0.108 * L);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.022 * L, 0.018 * L);
    ctx.quadraticCurveTo(0.050 * L, 0.052 * L, 0.092 * L, 0.062 * L);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (art.mouth) {
    // 鲈鱼：大口裂，上颌末端超过眼后缘（眼在 0.115）
    ctx.strokeStyle = 'rgba(18,26,24,.62)';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.000 * L, 0.008 * L);
    ctx.quadraticCurveTo(0.14 * L, 0.038 * L, art.mouth * L, 0.022 * L);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (art.dorsal.spines) {
    // 鲈鱼：硬棘部里的棘条，让"两段背鳍"更明确
    const g = finPts(art, L, art.dorsal);
    for (let i = 0; i < art.dorsal.spines; i++) {
      const t = 0.08 + i * 0.155;
      const bx = g.at(t) * L, by = g.baseY(g.at(t)) * L;
      const tx = g.at(t) * L, ty = g.tip(t, 0.78) * L;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tx + 0.003 * L, ty);
      ctx.strokeStyle = 'rgba(18,26,24,.40)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (art.bill) {
    // 狗鱼：鸭嘴状长吻上的口缝，几乎水平贯穿整个吻部
    ctx.strokeStyle = 'rgba(18,26,24,.5)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0.004 * L, 0.000 * L);
    ctx.quadraticCurveTo(art.bill * 0.5 * L, 0.006 * L, art.bill * L, 0.020 * L);
    ctx.stroke();
  }
  if (art.mouthTip) {
    // 鲫鱼 / 草鱼：小而钝的端位口
    ctx.strokeStyle = 'rgba(18,26,24,.45)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0.002 * L, 0.002 * L);
    ctx.quadraticCurveTo(art.mouthTip * 0.5 * L, 0.013 * L, art.mouthTip * L, 0.016 * L);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  if (art.spots) {
    // 狗鱼：体侧浅色斑
    const spots = [[0.34,-0.020],[0.45,0.010],[0.55,-0.016],[0.64,0.018],[0.73,-0.008]];
    spots.forEach(([sx, sy], i) => {
      ctx.beginPath();
      ctx.ellipse(sx * L, sy * L, 0.019 * L, 0.013 * L, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 ? 'rgba(246,248,232,.20)' : 'rgba(246,248,232,.28)';
      ctx.fill();
    });
  }
  if (art.dorsal.spike) {
    // 鲤鱼：背鳍前缘那根粗硬刺，画成加粗的前缘
    const g = finPts(art, L, art.dorsal);
    ctx.beginPath();
    ctx.moveTo(g.pts[0][0] * L, g.pts[0][1] * L);
    ctx.quadraticCurveTo(
      (g.pts[0][0] + 0.014) * L, (g.pts[0][1] + g.pts[1][1]) / 2 * L,
      g.pts[1][0] * L, g.pts[1][1] * L
    );
    ctx.strokeStyle = 'rgba(18,26,24,.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.restore();

  // 长度标注
  ctx.save();
  const xa = x0, xb = x0 + SPAN * L;
  const yb = Math.min(cy + halfH + 28, H - 12);
  ctx.strokeStyle = 'rgba(230,189,124,.45)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(xa, yb); ctx.lineTo(xb, yb); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(xa, yb - 4); ctx.lineTo(xa, yb + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(xb, yb - 4); ctx.lineTo(xb, yb + 4); ctx.stroke();
  ctx.fillStyle = 'rgba(230,189,124,.75)';
  ctx.font = '11px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(lenCm.toFixed(1) + ' cm', (xa + xb) / 2, yb - 8);
  ctx.restore();
}


  G.FISH_ART = FISH_ART;
  G.drawFish = drawFish;
})(typeof GameGlobal !== "undefined" ? GameGlobal : window);
