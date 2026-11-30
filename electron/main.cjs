const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { appendFile, mkdir, readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const os = require('node:os');
const { parseWingetTable, stripAnsi } = require('./winget-parser.cjs');

const WINGET_GUIDE = 'https://learn.microsoft.com/windows/package-manager/winget/';
const MAX_OUTPUT = 1_500_000;
const PACKAGE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/;
let mainWindow;
let logDirectory;

function sendTaskOutput(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('task:output', payload);
  }
}

function validatePackageId(id) {
  if (typeof id !== 'string' || !PACKAGE_ID_PATTERN.test(id.trim())) {
    throw new Error('شناسه نرم‌افزار معتبر نیست.');
  }
  return id.trim();
}

async function ensureLogDirectory() {
  if (!logDirectory) {
    logDirectory = join(app.getPath('userData'), 'logs');
    await mkdir(logDirectory, { recursive: true });
  }
  return logDirectory;
}

async function writeLog(level, message, extra = '') {
  const directory = await ensureLogDirectory();
  const line = `[${new Date().toISOString()}] [${level}] ${message}${extra ? `\n${extra}` : ''}\n`;
  await appendFile(join(directory, 'nasbyar.log'), line, 'utf8').catch(() => undefined);
}

function runWinget(args, label = 'در حال اجرای عملیات') {
  return new Promise((resolve) => {
    const taskId = randomUUID();
    let output = '';
    let errors = '';
    let finished = false;
    const startedAt = Date.now();

    sendTaskOutput({ taskId, kind: 'start', label, message: 'فرمان به WinGet ارسال شد.' });

    const child = spawn('winget.exe', args, {
      windowsHide: true,
      shell: false,
      env: { ...process.env, NO_COLOR: '1' },
    });

    const finish = async (result) => {
      if (finished) return;
      finished = true;
      const durationMs = Date.now() - startedAt;
      const combined = `${output}${errors ? `\n${errors}` : ''}`.slice(-MAX_OUTPUT);
      await writeLog(result.ok ? 'INFO' : 'ERROR', `${label} (${result.code ?? 'spawn-error'})`, combined);
      sendTaskOutput({
        taskId,
        kind: result.ok ? 'success' : 'error',
        label,
        message: result.ok ? 'عملیات با موفقیت پایان یافت.' : (result.error || 'اجرای عملیات با خطا روبه‌رو شد.'),
        output: combined,
        durationMs,
      });
      resolve({ ...result, taskId, output: combined, durationMs });
    };

    child.stdout?.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      output = (output + text).slice(-MAX_OUTPUT);
      sendTaskOutput({ taskId, kind: 'progress', label, message: stripAnsi(text).trim().slice(-1200) });
    });
    child.stderr?.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      errors = (errors + text).slice(-MAX_OUTPUT);
      sendTaskOutput({ taskId, kind: 'progress', label, message: stripAnsi(text).trim().slice(-1200) });
    });
    child.on('error', (error) => {
      const message = error.code === 'ENOENT'
        ? 'WinGet پیدا نشد. ابتدا App Installer را از Microsoft Store نصب یا به‌روزرسانی کن.'
        : error.message;
      finish({ ok: false, code: null, error: message });
    });
    child.on('close', (code) => {
      const success = code === 0;
      finish({
        ok: success,
        code,
        error: success ? undefined : (errors.trim() || 'WinGet با کد خطا پایان یافت. جزئیات را در گزارش عملیات ببین.'),
      });
    });
  });
}

async function runReadCommand(args, label) {
  const result = await runWinget(args, label);
  if (!result.ok) throw new Error(result.error || 'خطا در ارتباط با WinGet');
  return result.output;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#0b1220',
    title: 'نصب‌یار',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (!app.isPackaged) {
    mainWindow.loadURL('http://127.0.0.1:5173');
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'));
  }
}

ipcMain.handle('system:get-info', async () => {
  const info = {
    platform: process.platform,
    release: os.release(),
    arch: os.arch(),
    wingetAvailable: false,
    wingetVersion: null,
    appVersion: app.getVersion(),
  };
  if (process.platform !== 'win32') {
    return { ...info, message: 'نصب‌یار در این نسخه برای ویندوز طراحی شده است.' };
  }
  const result = await runWinget(['--version', '--disable-interactivity'], 'بررسی وضعیت WinGet');
  if (result.ok) {
    info.wingetAvailable = true;
    info.wingetVersion = result.output.trim().split('\n').filter(Boolean).at(-1) || null;
  }
  return { ...info, message: info.wingetAvailable ? 'اتصال به WinGet برقرار است.' : 'WinGet در سیستم در دسترس نیست.' };
});

ipcMain.handle('packages:search', async (_event, query) => {
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 120) {
    throw new Error('عبارت جست‌وجو باید بین ۲ تا ۱۲۰ نویسه باشد.');
  }
  const output = await runReadCommand([
    'search', '--query', query.trim(), '--source', 'winget',
    '--accept-source-agreements', '--disable-interactivity',
  ], 'جست‌وجوی نرم‌افزارها');
  return parseWingetTable(output).map((item) => ({ ...item, manager: 'winget' }));
});

ipcMain.handle('packages:installed', async () => {
  const output = await runReadCommand([
    'list', '--accept-source-agreements', '--disable-interactivity',
  ], 'دریافت فهرست نرم‌افزارهای نصب‌شده');
  return parseWingetTable(output).map((item) => ({ ...item, manager: item.source || 'winget' }));
});

ipcMain.handle('packages:updates', async () => {
  const output = await runReadCommand([
    'upgrade', '--source', 'winget', '--accept-source-agreements', '--disable-interactivity',
  ], 'بررسی به‌روزرسانی‌ها');
  return parseWingetTable(output).map((item) => ({ ...item, manager: 'winget' }));
});

ipcMain.handle('packages:details', async (_event, rawId) => {
  const id = validatePackageId(rawId);
  return runReadCommand([
    'show', '--id', id, '--exact', '--source', 'winget',
    '--accept-source-agreements', '--disable-interactivity',
  ], `دریافت جزئیات ${id}`);
});

ipcMain.handle('packages:install', async (_event, rawId) => {
  const id = validatePackageId(rawId);
  return runWinget([
    'install', '--id', id, '--exact', '--source', 'winget',
    '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity',
  ], `نصب ${id}`);
});

ipcMain.handle('packages:update', async (_event, rawId) => {
  const id = validatePackageId(rawId);
  return runWinget([
    'upgrade', '--id', id, '--exact', '--source', 'winget',
    '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity',
  ], `به‌روزرسانی ${id}`);
});

ipcMain.handle('packages:update-all', async () => runWinget([
  'upgrade', '--all', '--source', 'winget',
  '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity',
], 'به‌روزرسانی همه نرم‌افزارها'));

ipcMain.handle('packages:uninstall', async (_event, rawId) => {
  const id = validatePackageId(rawId);
  return runWinget([
    'uninstall', '--id', id, '--exact',
    '--accept-source-agreements', '--disable-interactivity',
  ], `حذف ${id}`);
});

ipcMain.handle('settings:get', async () => {
  const file = join(app.getPath('userData'), 'settings.json');
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return { theme: 'dark', checkUpdatesOnLaunch: false, closeToTray: false };
  }
});

ipcMain.handle('settings:save', async (_event, settings) => {
  if (!settings || typeof settings !== 'object') throw new Error('تنظیمات نامعتبر است.');
  const safeSettings = {
    theme: settings.theme === 'light' ? 'light' : 'dark',
    checkUpdatesOnLaunch: Boolean(settings.checkUpdatesOnLaunch),
    closeToTray: Boolean(settings.closeToTray),
  };
  const file = join(app.getPath('userData'), 'settings.json');
  await writeFile(file, JSON.stringify(safeSettings, null, 2), 'utf8');
  return safeSettings;
});

ipcMain.handle('app:open-winget-guide', async () => shell.openExternal(WINGET_GUIDE));
ipcMain.handle('app:open-logs', async () => {
  const directory = await ensureLogDirectory();
  return shell.openPath(directory);
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
