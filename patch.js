#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { readAsar, writePatchedAsar } = require('./lib/asar');
const {
  buildPreloadPatch,
  buildMenuPatch,
  buildTrayPatch,
  buildIpcPatch,
  stripPatchBlock,
  hasPatchBlock,
} = require('./lib/runtime-template');

const ROOT = __dirname;
const DICT_PATH = path.join(ROOT, 'dict', 'zh-CN.json');
const ELECTRON_DICT_PATH = path.join(ROOT, 'dict', 'electron-zh-CN.json');
const BACKUP_SUFFIX = '.zh-patch.orig';

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    command: 'help',
    appDir: null,
    targetAsar: null,
    force: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--app-dir' && args[i + 1]) {
      opts.appDir = args[++i];
    } else if (a === '--target-asar' && args[i + 1]) {
      opts.targetAsar = args[++i];
    } else if (a === '--force') {
      opts.force = true;
    } else if (!a.startsWith('-') && opts.command === 'help') {
      opts.command = a.toLowerCase();
    }
  }
  return opts;
}

function detectAppDir(customDir) {
  if (customDir) {
    const resolved = path.resolve(customDir);
    if (!fs.existsSync(path.join(resolved, 'resources', 'app.asar'))) {
      throw new Error(`在指定目录中未找到 resources/app.asar: ${resolved}`);
    }
    return resolved;
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const programFiles = process.env.ProgramFiles || '';
    if (localAppData) {
      candidates.push(path.join(localAppData, 'Programs', 'antigravity'));
      candidates.push(path.join(localAppData, 'Programs', 'Antigravity'));
    }
    if (programFiles) {
      candidates.push(path.join(programFiles, 'Antigravity'));
      candidates.push(path.join(programFiles, 'antigravity'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Antigravity.app/Contents');
  } else {
    candidates.push('/opt/Antigravity', '/usr/lib/antigravity');
  }

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'resources', 'app.asar'))) {
      return dir;
    }
  }
  throw new Error(
    '未能自动检测到 Antigravity 2.0 安装目录。请使用 --app-dir "<安装路径>" 指定目录。'
  );
}

function resolveTargets(opts) {
  if (opts.targetAsar) {
    const asarPath = path.resolve(opts.targetAsar);
    if (!fs.existsSync(asarPath)) {
      throw new Error(`指定的 ASAR 文件不存在: ${asarPath}`);
    }
    return {
      appDir: null,
      asarPath,
      backupPath: asarPath + BACKUP_SUFFIX,
      version: '(独立 ASAR 目标)',
      isLiveInstall: false,
    };
  }
  const appDir = detectAppDir(opts.appDir);
  const asarPath = path.join(appDir, 'resources', 'app.asar');
  const versionFile = path.join(appDir, 'version');
  const version = fs.existsSync(versionFile)
    ? fs.readFileSync(versionFile, 'utf8').trim()
    : '未知';
  return {
    appDir,
    asarPath,
    backupPath: asarPath + BACKUP_SUFFIX,
    version,
    isLiveInstall: true,
  };
}

function isAntigravityRunning() {
  if (process.platform !== 'win32') return false;
  try {
    const out = execSync('tasklist /FI "IMAGENAME eq Antigravity.exe" /NH', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return /Antigravity\.exe/i.test(out);
  } catch (_) {
    return false;
  }
}

function loadDicts() {
  const dict = JSON.parse(fs.readFileSync(DICT_PATH, 'utf8'));
  const electronDict = JSON.parse(fs.readFileSync(ELECTRON_DICT_PATH, 'utf8'));
  return { dict, electronDict };
}

function cmdStatus(opts) {
  const target = resolveTargets(opts);
  const archive = readAsar(target.asarPath);
  const preload = archive.readFileText('dist/preload.js');
  const menu = archive.readFileText('dist/menu.js');
  const tray = archive.readFileText('dist/tray.js');
  const ipc = archive.readFileText('dist/ipcHandlers.js');
  const { dict, electronDict } = loadDicts();

  console.log('=== Antigravity 2.0 中文补丁状态 ===');
  if (target.appDir) console.log(`安装目录: ${target.appDir}`);
  console.log(`目标文件: ${target.asarPath}`);
  console.log(`应用版本: ${target.version}`);
  console.log(`原版备份: ${fs.existsSync(target.backupPath) ? '已存在 (' + target.backupPath + ')' : '尚未创建'}`);
  console.log(`前端汉化 (dist/preload.js):     ${hasPatchBlock(preload) ? '已应用' : '未应用'}`);
  console.log(`菜单弹窗 (dist/menu.js):        ${hasPatchBlock(menu) ? '已应用' : '未应用'}`);
  console.log(`托盘汉化 (dist/tray.js):        ${hasPatchBlock(tray) ? '已应用' : '未应用'}`);
  console.log(`系统通知 (dist/ipcHandlers.js): ${hasPatchBlock(ipc) ? '已应用' : '未应用'}`);
  console.log(
    `词典规模: 前端精确词条 ${Object.keys(dict.exact || {}).length} 条 + 动态规则 ${(dict.patterns || []).length} 条 + 原生菜单 ${Object.keys(electronDict.menuLabels || {}).length} 条`
  );
}

function cmdApply(opts) {
  const target = resolveTargets(opts);
  if (target.isLiveInstall && !opts.force && isAntigravityRunning()) {
    console.error('[错误] 检测到 Antigravity.exe 正在运行！');
    console.error('请先完全退出 Antigravity（包括系统托盘中的后台图标），再重新运行本工具。');
    console.error('提示：Windows 可在系统托盘右键 Antigravity 图标 -> Quit 完全退出。');
    process.exit(1);
  }

  const { dict, electronDict } = loadDicts();
  const archive = readAsar(target.asarPath);

  // Create canonical backup of original unpatched ASAR if not already backed up
  if (!fs.existsSync(target.backupPath)) {
    const preloadCheck = archive.readFileText('dist/preload.js');
    if (!hasPatchBlock(preloadCheck)) {
      fs.copyFileSync(target.asarPath, target.backupPath);
      console.log(`[备份] 已创建原始文件备份: ${target.backupPath}`);
    }
  }

  const origPreload = stripPatchBlock(archive.readFileText('dist/preload.js'));
  const origMenu = stripPatchBlock(archive.readFileText('dist/menu.js'));
  const origTray = stripPatchBlock(archive.readFileText('dist/tray.js'));
  const origIpc = stripPatchBlock(archive.readFileText('dist/ipcHandlers.js'));

  const patchedPreload = origPreload + buildPreloadPatch(dict);
  const patchedMenu = origMenu + buildMenuPatch(electronDict, dict);
  const patchedTray = origTray + buildTrayPatch(electronDict);
  const patchedIpc = origIpc + buildIpcPatch(electronDict);

  // Syntax check all generated JS snippets before writing to ASAR
  new Function(patchedPreload);
  new Function(patchedMenu);
  new Function(patchedTray);
  new Function(patchedIpc);

  const tmpPath = target.asarPath + '.zh-patch.tmp';
  try {
    const result = writePatchedAsar(target.asarPath, tmpPath, {
      'dist/preload.js': patchedPreload,
      'dist/menu.js': patchedMenu,
      'dist/tray.js': patchedTray,
      'dist/ipcHandlers.js': patchedIpc,
    });
    fs.renameSync(tmpPath, target.asarPath);
    console.log('[成功] Antigravity 2.0 简体中文补丁已应用！');
    console.log(`  应用版本: ${target.version}`);
    console.log(`  已更新文件: ${result.patchedFiles.join(', ')}`);
    console.log(`  词典词条: ${Object.keys(dict.exact || {}).length} 条精确映射 + ${(dict.patterns || []).length} 条动态规则`);
    console.log('  快捷切换: 打开应用后可随时按 Ctrl + Alt + L 在「简体中文 / English」之间实时切换。');
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try { fs.unlinkSync(tmpPath); } catch (_) {}
    }
    throw err;
  }
}

function cmdRestore(opts) {
  const target = resolveTargets(opts);
  if (target.isLiveInstall && !opts.force && isAntigravityRunning()) {
    console.error('[错误] 检测到 Antigravity.exe 正在运行！请先完全退出后再执行还原。');
    process.exit(1);
  }

  if (fs.existsSync(target.backupPath)) {
    fs.copyFileSync(target.backupPath, target.asarPath);
    fs.unlinkSync(target.backupPath);
    console.log(`[成功] 已从原始备份恢复: ${target.asarPath}`);
    return;
  }

  // Fallback: cleanly strip patch markers if no backup file exists
  const archive = readAsar(target.asarPath);
  const preload = archive.readFileText('dist/preload.js');
  const menu = archive.readFileText('dist/menu.js');
  const tray = archive.readFileText('dist/tray.js');
  const ipc = archive.readFileText('dist/ipcHandlers.js');
  if (!hasPatchBlock(preload) && !hasPatchBlock(menu) && !hasPatchBlock(tray) && !hasPatchBlock(ipc)) {
    console.log('[提示] 当前 app.asar 未安装中文补丁，无需还原。');
    return;
  }

  const tmpPath = target.asarPath + '.zh-restore.tmp';
  try {
    writePatchedAsar(target.asarPath, tmpPath, {
      'dist/preload.js': stripPatchBlock(preload),
      'dist/menu.js': stripPatchBlock(menu),
      'dist/tray.js': stripPatchBlock(tray),
      'dist/ipcHandlers.js': stripPatchBlock(ipc),
    });
    fs.renameSync(tmpPath, target.asarPath);
    console.log(`[成功] 已移除中文补丁并还原英文界面: ${target.asarPath}`);
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try { fs.unlinkSync(tmpPath); } catch (_) {}
    }
    throw err;
  }
}

function printHelp() {
  console.log(`
Antigravity 2.0 桌面端简体中文界面补丁工具

用法:
  node patch.js apply    [--app-dir <目录>] [--force]   安装/更新中文界面补丁
  node patch.js restore  [--app-dir <目录>] [--force]   还原为官方英文界面
  node patch.js status   [--app-dir <目录>]             查看当前补丁状态

高级选项:
  --app-dir <目录>        手动指定 Antigravity 安装目录
  --target-asar <文件>    针对指定 app.asar 文件操作（适合测试）
  --force                跳过进程运行检查

快捷键:
  安装完成后，在 Antigravity 2.0 窗口内按 Ctrl + Alt + L 可实时切换中/英文界面。
`);
}

try {
  const opts = parseArgs(process.argv);
  if (opts.command === 'apply') {
    cmdApply(opts);
  } else if (opts.command === 'restore') {
    cmdRestore(opts);
  } else if (opts.command === 'status') {
    cmdStatus(opts);
  } else {
    printHelp();
  }
} catch (err) {
  console.error('[失败]', err.message);
  process.exit(1);
}
