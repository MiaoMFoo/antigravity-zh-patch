# Antigravity 桌面端简体中文界面补丁（Windows / macOS）

面向 **Google Antigravity 桌面客户端（2.x 系列，当前已适配并实测至最新版 `v2.42.0`）**（Electron，支持 **Windows** 与 **macOS**）的非侵入式、可热切换、可一键还原的简体中文界面补丁。**零第三方依赖**，仅需系统自带的 Node.js 即可运行。

> **当前实测适配版本**：`Antigravity v2.42.0`（兼容 `2.x` 系列，Electron `44.9.1`）｜ **当前补丁版本**：`v1.9.7`

## 核心特性

- **跨平台支持（Windows & macOS）**：自动识别 Windows（`resources/app.asar`）与 macOS（`/Applications/Antigravity.app/Contents/Resources/app.asar` 与 `~/Applications/Antigravity.app`），分别提供 Windows `.bat` 与 macOS `.command` 一键脚本。
- **无损注入，不改动主程序二进制**：不修改 `language_server`，仅在 `app.asar` 的 Electron 壳层 4 个模块（`dist/preload.js`、`dist/menu.js`、`dist/tray.js`、`dist/ipcHandlers.js`）注入可清理的本地化脚本，并自动重算 ASAR 文件的 SHA-256 块校验。
- **高覆盖率真实词典（v1.9.7）**：内置 **1,407 条前端精确词条 + 125 条动态正则规则 + 63 条原生菜单/系统弹窗/系统通知词条**，全面覆盖：
  - 欢迎页、左侧栏、对话画布、输入框、命令面板、斜杠命令、批准授权弹窗、文件/项目选择器
  - 设置全页面（常规 / 应用程序 / 外观与主题 / 快捷键 / 通知 / 模型与配额 / 环境密钥 / 浏览器 / 账号 / 权限 / 反馈表单 / 内置技能说明）
  - 右侧辅助面板（审阅 / 打开文件 / 终端 / 内置浏览器工具栏与下载列表 / 侧边提问 / 自定义分区）
  - 自动化任务、插件市场、执行步骤进度耗时与相对时间
  - **Electron 原生右键菜单、顶部菜单栏（含 macOS 应用菜单）、托盘菜单、更新/退出弹窗及系统通知**
- **防误翻保护**：自动跳过代码块、终端（`xterm`）、代码编辑器、输入框、可编辑区域以及对话正文中的非控件文本，不会修改你的代码、文件路径或 AI 回复内容。
- **实时中英文热切换**：安装后在 Antigravity 窗口内按 **`Ctrl + Alt + L`**（macOS 按 **`Control + Option + L`**）可免重启即时切换「简体中文 / English」。
- **自动备份与一键还原**：首次安装自动备份原版为 `app.asar.zh-patch.orig`，支持重复覆盖升级与字节级无损还原。

## 目录结构

```text
antigravity-zh-patch/
├── dict/
│   ├── zh-CN.json              # 前端界面中文词典（精确匹配 + 动态正则）
│   └── electron-zh-CN.json     # Electron 原生菜单、托盘、系统弹窗与系统通知词典
├── lib/
│   ├── asar.js                 # 零依赖纯 Node.js ASAR 解析、重打包与 SHA-256 校验模块
│   └── runtime-template.js     # 沙盒安全的 DOM 本地化运行时与 Electron 主进程拦截模板
├── rules/
│   ├── zh-cn.md                # 可选全局规则模板（让 AI 执行进度与对话标题也默认使用中文）
│   └── set-zh-title.js         # 可选对话中文自动命名脚本（通过本地官方接口写入中文标题）
├── patch.js                    # 跨平台命令行主程序（apply / restore / status）
├── 一键汉化.bat                 # Windows 双击一键安装/升级脚本
├── 还原英文.bat                 # Windows 双击一键还原脚本
├── 一键汉化-macOS.command       # macOS 一键安装/升级脚本
├── 还原英文-macOS.command       # macOS 一键还原脚本
└── package.json
```

## 快速使用

> 前置要求：已安装 [Node.js](https://nodejs.org/)（18+）及 Antigravity 桌面端（2.x，当前已适配至 `v2.42.0`）。

### Windows
1. **完全退出 Antigravity**（右键 Windows 右下角系统托盘图标 -> `Quit` / `退出`）。
2. 双击运行 **`一键汉化.bat`**，或在 PowerShell 中运行 `node patch.js apply`。
3. 重新启动 Antigravity 即可生效，窗口内按 **`Ctrl + Alt + L`** 可随时热切换中/英文。
4. 如需还原：退出应用后双击 **`还原英文.bat`**（或运行 `node patch.js restore`）。

### macOS
1. **完全退出 Antigravity**（按 `Cmd + Q`，并确保顶部菜单栏的 Antigravity 图标也已退出）。
2. 打开终端进入解压目录执行：
   ```bash
   chmod +x 一键汉化-macOS.command 还原英文-macOS.command
   node patch.js apply
   ```
   （赋权后也可直接双击 **`一键汉化-macOS.command`** / **`还原英文-macOS.command`**。）
3. 重新启动 Antigravity 即可生效，窗口内按 **`Control + Option + L`** 可随时热切换中/英文。
4. 如需还原：退出应用后运行 `node patch.js restore` 或双击 **`还原英文-macOS.command`**。

> **macOS 签名说明（Apple Silicon 必看）**：macOS 会校验 `.app` 应用包的数字签名。修改 `Contents/Resources/app.asar` 后，部分 macOS 版本（尤其是 M 系列芯片）可能提示“应用已损坏”或拒绝启动。如遇到此情况，请在终端对本地副本执行本地临时签名，或直接运行 `node patch.js restore` 还原为原版签名状态：
> ```bash
> codesign --force --deep --sign - /Applications/Antigravity.app
> ```

### 常用命令与高级参数
```bash
# 查看当前补丁状态
node patch.js status

# 手动指定安装目录（Windows / macOS 均支持）
node patch.js apply --app-dir "/Applications/Antigravity.app"
node patch.js apply --app-dir "C:\Path\To\antigravity"

# 针对指定 app.asar 文件测试
node patch.js apply --target-asar "/path/to/app.asar"
```

## 可选：让 AI 的动态执行进度与自动对话标题也使用中文

对话中工具执行的动态描述、阶段性思考汇报与子智能体摘要是由 AI 模型实时生成的，左侧边栏的新对话标题也由服务端内置英文提示词自动生成。你可以将仓库中的全局规则与中文命名脚本复制到 Antigravity 全局配置目录：

- **Windows**：
  - `rules/zh-cn.md` → `%USERPROFILE%\.gemini\config\rules\zh-cn.md`
  - `rules/set-zh-title.js` → `%USERPROFILE%\.gemini\config\scripts\set-zh-title.js`
- **macOS**：
  - `rules/zh-cn.md` → `~/.gemini/config/rules/zh-cn.md`
  - `rules/set-zh-title.js` → `~/.gemini/config/scripts/set-zh-title.js`

配置后，所有新建对话中 AI 的回复、中间过渡反馈、实时进度提示和步骤清单标题都会默认使用简体中文，并在首轮对话自动为当前会话生成简洁中文标题（若对话已被你手动重命名，脚本会自动跳过不覆盖）。

## 自定义与补充词条

如需修改或补充翻译，直接编辑：
- `dict/zh-CN.json`：前端界面文案（`exact` 精确映射 + `patterns` 正则规则）
- `dict/electron-zh-CN.json`：原生菜单、系统弹窗与系统通知文案

修改保存后，退出 Antigravity 并重新运行一次安装脚本即可覆盖更新，支持幂等重复执行。

## 官方版本更新后如何处理

当 Antigravity 自动更新到新版本后，官方会覆盖新的 `app.asar`。只需完全退出应用并重新运行一次安装脚本即可重新启用中文界面。

## 许可证

[MIT](LICENSE)
