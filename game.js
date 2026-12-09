/* =============================================================
 * 抖音小游戏入口文件
 * 运行时无 DOM / BOM；核心逻辑全部挂在 GameGlobal.Lake 上，
 * 通过 require 按顺序加载共享模块，最后加载 main.js 启动主循环。
 * ============================================================= */
require('./js/adapter.js');
require('./js/config.js');
require('./js/audio.js');
require('./js/fishart.js');
require('./js/render.js');
require('./js/game.js');
require('./js/ops.js');
require('./js/extra.js');
require('./js/main.js');
