@echo off
chcp 65001 >nul
echo ====================================================
echo   Antigravity 2.0 桌面端 简体中文界面补丁 - 一键安装
echo ====================================================
echo.
echo [提示] 请确保已完全退出 Antigravity（包括右下角托盘图标）。
echo.
node "%~dp0patch.js" apply
echo.
pause
