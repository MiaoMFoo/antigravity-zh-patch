#!/bin/bash
set -e
cd "$(dirname "$0")"
echo "===================================================="
echo "  Antigravity 2.0 桌面端 简体中文界面补丁 - macOS 一键还原"
echo "===================================================="
echo ""
echo "[提示] 请确保已完全退出 Antigravity（按 Cmd + Q 并退出顶部菜单栏后台图标）。"
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[错误] 未检测到 Node.js，请先安装 Node.js 18+。"
  read -r -p "按回车键退出..."
  exit 1
fi

node "./patch.js" restore
echo ""
read -r -p "按回车键退出..."
