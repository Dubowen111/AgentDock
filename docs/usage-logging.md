# 诊断日志与逐帧探针（临时系统）

> 状态：开发期临时诊断功能，不是正式产品功能。开发结束后按本文末尾「移除指南」整段删除。
> 目的：记录用户操作与界面逐帧几何，帮助定位“闪一下”“位置跳变”“错位”这类难以口头描述的问题。

## 1. 为什么要有它

有些界面问题只持续一两帧（例如收纳窗口时内容先按旧布局画一帧，再跳到新位置）。截图看不出来，口头描述也说不清是哪一帧、差多少毫秒。这个系统把“点击 → 布局变化 → 每一帧的位置”串成一条链写进日志，事后可以精确还原。

## 2. 架构

```
渲染进程                          preload                 主进程
┌─────────────────────┐          ┌──────────────┐        ┌──────────────────┐
│ diag/hooks.js        │          │ logAppend    │        │ diag-log.js      │
│  ├─ 全局事件捕获      │──队列──▶│ (ipcRenderer │──────▶│  ├─ JSONL 追加写  │
│  └─ diag/logger.js   │  500ms   │  .send)      │        │  ├─ 按天轮转      │
│      └─ diag/motion  │          │ logInfo/     │        │  ├─ 7 天清理      │
│         逐帧几何      │          │ logClear/    │        │  ├─ 50MB 降采样   │
└─────────────────────┘          │ logOpen      │        │  └─ 窗口 move/    │
                                  └──────────────┘        │     resize 事件   │
                                                          └────────┬─────────┘
                                                                   ▼
                                              %APPDATA%\agentdock\logs\usage-YYYYMMDD.jsonl
```

渲染层每 500ms 或队列满时批量发送，避免每条日志一次 IPC。主进程用追加写队列串行落盘，避免并发写坏文件。

## 3. 代码清单

### 渲染进程（全部在 `src/renderer/core/diag/`）

| 文件 | 职责 | 关键导出 |
|---|---|---|
| `logger.js` | 事件队列、时间戳、动作链、配置、flush | `initLogger` `logEvent` `beginAction` `setChain` `getChain` `flush` `setEnabled` `updateConfig` `clipText` `getConfig` `isEnabled` `stamp` |
| `motion.js` | rAF 逐帧采样关键区域几何、窗口几何、CSS 变量，只写变化帧 | `startMotion` `stopMotion` |
| `hooks.js` | 全局捕获点击/双击/右键/按键/输入/滚轮/拖拽、resize、异常、MutationObserver、长任务 | `initDiagnostics` |
| `settings-panel.js` | 设置页「诊断日志」面板的开关、打开目录、清空 | `initLogPanel` `refreshLogPanel` |

### 主进程

| 文件 | 职责 | 关键导出 |
|---|---|---|
| `src/main/diag-log.js` | 日志目录、按天文件、串行追加写、清理、上限降采样、窗口事件、IPC 处理 | `init` |

### 调试工具

| 文件 | 职责 |
|---|---|
| `scripts/log-summary.mjs` | 把一天的 JSONL 汇总成时间线，自动标记位置来回跳动、长帧、重复点击 |

### 业务代码接点（只有这些，便于以后删除）

| 文件 | 改动 |
|---|---|
| `src/renderer/boot.js` | 导入 `initDiagnostics`，`init()` 里调用一次 |
| `src/renderer/ui/settings.js` | 导入 `refreshLogPanel`；`switchSettingsTab` 里切换 `#settings-log` 并刷新 |
| `index.html` | 设置页新增「诊断日志」页签和 `#settings-log` 面板 |
| `preload.js` | 暴露 `logAppend` `logInfo` `logClear` `logOpen` |
| `src/main/index.js` | `require('./diag-log')` 并调用 `init()` |
| `scripts/ui-smoke.mjs` | 新增「诊断日志写入」检查 |

## 4. 日志位置与命名

- 正常使用：`%APPDATA%\agentdock\logs\usage-YYYYMMDD.jsonl`
- 带 `--remote-debugging-port` 启动的测试实例：`%APPDATA%\agentdock\logs\test\usage-YYYYMMDD.jsonl`（避免测试数据混进真实日志）
- 按天一个文件，自动删除 7 天前的文件
- 单日文件超过 50MB 后自动丢弃 `motion` 帧（其余事件保留），并写一条 `log/degraded` 记录

## 5. 记录内容

| 类别 `c` | 名称 `n` | 内容 |
|---|---|---|
| `app` | `start` `visibility` `focus` `blur` `ready` | 启动环境、窗口尺寸、屏幕参数、显示器工作区 |
| `action` | `click` `dblclick` `contextmenu` `keydown` `wheel` `dragstart` `drop` | 元素选择器、文字摘要、坐标、修饰键、动作链 |
| `input` | `text` | 输入框/文本框全文（默认最多 2000 字）、长度、光标位置 |
| `layout` | `mutation` `resize` | body class、根节点 style（截断 800 字）、四个布局变量、窗口尺寸 |
| `motion` | `f` | 逐帧几何，只写变化字段，见下节 |
| `window` | `move` `resize` `maximize` `show` 等 | 主进程视角的窗口 bounds、工作区、显示器边界（move/resize 限流 30ms） |
| `perf` | `longtask` | 超过 50ms 的长任务 |
| `error` | `window` `rejection` | 页面异常、未捕获 Promise |
| `suspect` | `repeat-click` | 4 秒内重复点击同一元素 3 次以上，便于发现“点不动”类体验问题 |
| `log` | `enabled` `dropped` `degraded` | 日志系统自身状态 |

### 动作链 `chain`

一次点击/双击/按键会生成 `c1`、`c2`……格式的动作链。之后的布局变化、逐帧记录在 4 秒内都会带同一个 `ch`/`chain`。分析时用 `--chain c37` 可以只看一次交互的完整过程。

### `motion` 帧字段

| 字段 | 含义 |
|---|---|
| `i` | 帧序号（只统计采样帧） |
| `dt` | 距上一采样帧的毫秒数，>34ms 标记 `long: 1` |
| `w` | `[screenX, screenY, outerWidth, outerHeight, innerWidth, innerHeight]`，变化时才有 |
| `g` | 区域几何 `{区域: [left, top, width, height]}`，只含变化的区域 |
| `o` | 滚动位置 `{区域: [scrollTop, scrollLeft]}`，只含变化 |
| `v` | 布局变量变化，如 `{"--hist-left": "140px"}` |
| `k` | body class 变化 |
| `hb` | 心跳帧（1 秒无变化时一条） |
| `ch` | 动作链 |

区域缩写：`browse` 文件栏、`fav` 收藏夹、`gl` 全局历史、`cur` 当前历史、`main` 主区、`term` 终端容器、`composer` 输入区、`quickbar` 快捷栏、`prompt` 输入框、`tabs` 标签栏、`collapse` 收纳按钮。

## 6. 配置

读取 `settings.json` 的 `logging` 字段，全部可选：

```json
{
  "logging": {
    "enabled": true,
    "fullText": true,
    "frameRate": 60,
    "maxText": 2000
  }
}
```

- `enabled`：总开关，设置页可切换，切换即时生效
- `fullText`：是否记录输入全文；设 `false` 时只记长度
- `frameRate`：逐帧采样上限，默认 60，范围 5～60
- `maxText`：单条文本上限，默认 2000 字

> 注意：设置页切换开关会写入 `settings.json`，会改变该文件的 MD5。自动化测试不应触碰这个开关。

调试钩子：控制台执行 `window.__agentdockDiag.setEnabled(false)` 可临时关闭（不写 `settings.json`），`setEnabled(true)` 恢复。该钩子随诊断系统一起删除。

## 7. 性能与体积

- 逐帧采样：每帧读取 11 个元素的 `getBoundingClientRect`、4 个 CSS 变量、滚动位置，再做差异比较；没有变化不写盘，每秒最多一条心跳。
- 平时开销主要来自 rAF 采样本身；有动画/拖动时才产生连续帧记录。
- 实测数据（隐藏桌面测试实例，2026-11-30）：见第 10 节。

## 8. 分析方法

```bash
# 最新一天的日志汇总
node scripts/log-summary.mjs

# 指定文件
node scripts/log-summary.mjs --file "C:\Users\DBW\AppData\Roaming\agentdock\logs\usage-20261130.jsonl"

# 只看某个时间点前后 90 秒（复现问题后按时间找）
node scripts/log-summary.mjs --around 21:55:30

# 只看某一次交互的完整链条
node scripts/log-summary.mjs --chain c37

# 测试实例的日志
node scripts/log-summary.mjs --test

# 限制时间线条数
node scripts/log-summary.mjs --max 200
```

汇总会输出：分类统计、错误、可疑操作、**位置来回跳动**（同一区域/窗口在 800ms 内 A→B→A 且跳变超过 4px）、长帧统计、非帧事件时间线。时间线按事件真实时间排序，不受批量写盘顺序影响。

### 定位一次“闪动”的步骤

1. 复现问题后记录大概时间。
2. `--around HH:MM:SS` 过滤，先看「位置来回跳动」和长帧。
3. 找到可疑的 `chain`，再用 `--chain cN` 看点击、布局变化、窗口 move/resize、逐帧几何的先后顺序。
4. 关键判断：窗口先变还是内容先变、差几毫秒、中间有没有一帧回到旧位置。

## 9. 收纳专项

收纳（`#collapse-btn`）会同时触发两件事：

1. 渲染层 `boot.js` 切换 body 的 `collapsed` class、更新布局变量；
2. 主进程 `windows/compact.js` 调 `setBounds` 把窗口贴到屏幕边缘。

日志会分别记录两侧：渲染层的 `layout/mutation`、`layout/resize`、`motion` 帧里的 `w`/`k`/`v`；主进程的 `window/move`、`window/resize`。点击本身是一条 `action/click` 链，后续帧带同一个 `ch`。这样能判断是“窗口先动、内容后重排”还是反过来，以及中间是否存在一帧错位。

已知限制：窗口被完全遮挡或最小化时，Chromium 会暂停/降频 rAF，逐帧数据会出现大间隔；隐藏桌面上的测试实例属于这种情况，真实可见窗口不受影响。

## 10. 实测数据

（2026-11-30，隐藏桌面测试实例，1280×720 / 缩放 1.5 / 60fps 采样）

- 正常空闲 20.4 秒：日志增长 2.2KB，约 0.4MB/小时
- 连续收纳/展开 3 个来回：日志增长约 22KB，平均每次 7KB 左右
- CPU：同一实例空闲 20 秒，开启诊断占单核 7.2%，关闭后 5.8%，差值约 1.4 个百分点；重复测量波动约 ±1.5 个百分点，因此实际开销在 1% 量级
- 说明：隐藏桌面实例的窗口处于被遮挡状态，Chromium 可能降频 rAF，真实可见窗口的帧记录会更连续，CPU 开销也会略高；上述数字作为下限参考

## 11. 隐私

- 输入框、聊天输入内容默认按全文写入（`fullText: true`），明文保存在本机，不上传。
- 单条最多 2000 字，超出截断并标记 `clipped`。
- 设置页提供「清空日志」按钮；日志目录可用「打开日志文件夹」直接查看和删除。
- 把日志发给别人之前请先确认内容。

## 12. 移除指南（开发结束后）

按顺序做，三步即可删干净：

### 第一步：关闭

- 设置页「诊断日志」取消勾选，或把 `settings.json` 的 `logging.enabled` 设为 `false`。
- 确认不再需要后，删除 `%APPDATA%\agentdock\logs` 目录。

### 第二步：删除业务接点

1. `src/renderer/boot.js`：删除 `import { initDiagnostics } ...` 和 `initDiagnostics(settings);`
2. `src/renderer/ui/settings.js`：删除 `refreshLogPanel` 导入、`settings-log` 切换行、`tab === 'log'` 刷新行
3. `index.html`：删除 `data-tab="log"` 按钮和整个 `#settings-log` 面板
4. `preload.js`：删除 `logAppend` `logInfo` `logClear` `logOpen` 四行
5. `src/main/index.js`：删除 `diagLog` require 和 `diagLog.init();`
6. `scripts/ui-smoke.mjs`：删除「诊断日志写入」检查（`diagLog` 代码块和 push 行）

### 第三步：删除诊断代码

1. 删除目录 `src/renderer/core/diag/`（logger.js、motion.js、hooks.js、settings-panel.js）
2. 删除 `src/main/diag-log.js`
3. 删除 `scripts/log-summary.mjs`
4. 删除本文档（或保留作为历史记录）
5. `npm run build:renderer` 重新构建，确认包体回落
6. 跑 `npm run smoke` 和 `npm run ui-smoke`，确认全绿

删除后不应残留任何 `logAppend` / `log:append` / `logging` 引用，可用编辑器全局搜索核对。
