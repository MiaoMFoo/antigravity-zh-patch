# Antigravity 2.0 桌面端简体中文界面补丁

面向 **Google Antigravity 2.0 独立桌面客户端**（Electron）的非侵入式、可热切换、可一键还原的简体中文界面补丁。**零第三方依赖**，仅需系统自带的 Node.js 即可运行。

## 核心特性

- **无损注入，不改动主程序二进制**：不修改 `language_server.exe`，仅在 `resources/app.asar` 的 Electron 壳层 4 个模块（`dist/preload.js`、`dist/menu.js`、`dist/tray.js`、`dist/ipcHandlers.js`）注入可清理的本地化脚本，并自动重算 ASAR 文件的 SHA-256 块校验。
- **高覆盖率真实词典（v1.8.1）**：内置 **1,339 条前端精确词条 + 109 条动态正则规则 + 50 条原生菜单/系统弹窗/系统通知词条**，全面覆盖：
  - 欢迎页、左侧栏、对话画布、输入框、命令面板、文件/项目选择器
  - 设置全页面（常规 / 应用程序 / 外观与主题 / 快捷键 / 通知 / 模型与配额 / 环境密钥 / 浏览器 / 账号 / 权限 / 反馈表单 / 内置技能说明）
  - 右侧辅助面板（审阅 / 打开文件 / 终端 / 内置浏览器工具栏与下载列表 / 侧边提问 / 自定义分区）
  - 自动化任务与插件市场
  - 执行步骤进度与耗时（`已思考` / `已执行` / `已运行` / `已探索`）与相对时间（`刚刚` / `19分钟` / `3 分钟前`）
  - **Electron 原生右键菜单、顶部菜单栏、托盘菜单、更新/退出弹窗及 Windows 系统通知**
- **防误翻保护**：自动跳过代码块、终端（`xterm`）、代码编辑器、输入框、可编辑区域以及对话正文中的非控件文本，不会修改你的代码、文件路径或 AI 回复内容。
- **实时中英文热切换**：安装后在 Antigravity 窗口内按 **`Ctrl + Alt + L`** 可免重启即时切换「简体中文 / English」。
- **自动备份与一键还原**：首次安装自动备份原版为 `app.asar.zh-patch.orig`，支持重复覆盖升级与字节级无损还原。

## 目录结构

```text
antigravity-zh-patch/
├── dict/
│   ├── zh-CN.json           # 前端界面中文词典（精确匹配 + 动态正则）
│   └── electron-zh-CN.json  # Electron 原生菜单、托盘、系统弹窗与系统通知词典
├── lib/
│   ├── asar.js              # 零依赖纯 Node.js ASAR 解析、重打包与 SHA-256 校验模块
│   └── runtime-template.js  # 沙盒安全的 DOM 本地化运行时与 Electron 主进程拦截模板
├── rules/
│   └── zh-cn.md             # 可选全局规则模板（让 AI 的动态执行进度也默认输出中文）
├── patch.js                 # 命令行主程序（apply / restore / status）
├── 一键汉化.bat              # Windows 双击一键安装/升级脚本
├── 还原英文.bat              # Windows 双击一键还原脚本
└── package.json
```

## 快速使用（Windows）

> 前置要求：已安装 [Node.js](https://nodejs.org/)（18+）及 Antigravity 2.0 桌面端。

### 1. 安装 / 升级中文补丁
1. **完全退出 Antigravity 2.0**（右键 Windows 右下角系统托盘图标 -> `Quit` / `退出`）。
2. 双击运行 **`一键汉化.bat`**，或在终端中运行：
   ```powershell
   node patch.js apply
   ```
3. 重新启动 Antigravity 2.0 即可生效。

### 2. 实时切换中英文
- 在 Antigravity 窗口内随时按 **`Ctrl + Alt + L`**，可在简体中文与英文界面之间即时切换（无需重启）。

### 3. 还原为官方英文界面
1. 完全退出 Antigravity 2.0。
2. 双击运行 **`还原英文.bat`**，或在终端中运行：
   ```powershell
   node patch.js restore
   ```

### 4. 查看当前状态
```powershell
node patch.js status
```

### 5. 高级参数
```powershell
# 手动指定安装目录
node patch.js apply --app-dir "C:\Path\To\antigravity"

# 针对指定 app.asar 文件测试
node patch.js apply --target-asar "D:\test\app.asar"
```

## 可选：让 AI 的动态执行进度也使用中文

对话中工具执行的动态描述文案（如实时进度提示与命令摘要）是由 AI 模型实时生成的，非界面静态文本。你可以将仓库中的 `rules/zh-cn.md` 复制到 Antigravity 2.0 全局规则目录：

```text
%USERPROFILE%\.gemini\config\rules\zh-cn.md
```

之后所有新建对话中，AI 的回复、实时进度提示和步骤清单标题都会默认使用简体中文。

## 自定义与补充词条

如需修改或补充翻译，直接编辑：
- `dict/zh-CN.json`：前端界面文案（`exact` 精确映射 + `patterns` 正则规则）
- `dict/electron-zh-CN.json`：原生菜单、系统弹窗与 Windows 通知文案

修改保存后，退出 Antigravity 并重新运行一次 `一键汉化.bat`（或 `node patch.js apply`）即可覆盖更新，支持幂等重复执行。

## 官方版本更新后如何处理

当 Antigravity 2.0 自动更新到新版本后，官方会覆盖新的 `app.asar`。只需完全退出应用并重新运行一次 `一键汉化.bat` 即可重新启用中文界面。

## 许可证

[MIT](LICENSE)
