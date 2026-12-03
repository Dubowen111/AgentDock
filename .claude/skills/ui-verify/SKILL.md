---
name: ui-verify
description: MyClaudeCli（本项目）界面改动后在真实应用里做 CDP 验证的固定流程。改完 src/renderer 或 index.html/styles.css 后必用。
---

# MyClaudeCli 界面 CDP 验证

对 MyClaudeCli 的界面改动做真实验证：隐藏桌面启动实例 → 连 CDP 检查 DOM/行为/落盘 → 清理现场。

## 前置：先构建

渲染层跑的是 esbuild 产物 `build/renderer.js`，改了 `src/renderer/**` 必须先重建，否则验证的是旧代码（症状：新 HTML + 旧 JS 行为）：

```
cd C:\MY_Code\MyClaudeCli && npx esbuild renderer.js --bundle --format=iife --target=chrome130 --sourcemap --outfile=build/renderer.js
```

## 启动测试实例（隐藏桌面，不打扰用户）

1. 确认 9334 端口无残留：`netstat -ano | grep 9334`（有则 `taskkill //PID <pid> //T //F` 定向清理）
2. Git Bash 里 taskkill 必须写双斜杠 `//PID`，单斜杠会被转成路径
3. 启动（run_in_background，脚本会阻塞等待子进程）：

```
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\MY_Code\MyClaudeCli\Claude临时文件\private_desktop_launch.ps1" -Exe "C:\MY_Code\MyClaudeCli\node_modules\electron\dist\electron.exe" -WorkDir "C:\MY_Code\MyClaudeCli" --remote-debugging-port=9334 .
```

## 写检查脚本

临时脚本放 `Claude临时文件\` 下，`import { withPage, check, report } from '../scripts/ui-verify.mjs'`：

- `ctx.js(expr)`：在页面里执行 JS（returnByValue）
- `ctx.screenshot(file, clip?)`：Page.captureScreenshot 存 PNG（隐藏桌面不遮挡，可用；clip 里 scale 可放大局部）
- `ctx.mouse(x, y)`：注入 mouseMoved（能触发 ：hover/CSS 悬停；隐藏桌面下 focus/blur 事件会被 Chromium 静默抑制，焦点类交互要伪造）
- `ctx.sleep(ms)`：等 UI/落盘
- 结果用 `check(name, ok, detail)` 收集、`report(results)` 打印 PASS/FAIL 并返回退出码

参考实现：`scripts/verify-effort.mjs`（思考强度滑杆的完整检查，含悬停展开、写盘断言、还原用户设置）。

## 硬性规矩

- 验证会真实写 `~/.claude/settings.json`：脚本开头先记用户原值，结束必须还原
- 改代码后要重启实例验证，CDP `Page.reload` 会卡死，不要用
- 结束清理：按端口找到 PID，`taskkill //PID <pid> //T //F`，临时截图删掉
- 断言不许只做"不报错"，必须读实际 DOM/存储值比对预期
