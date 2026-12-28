// The installed app: checks GitHub for a newer version, starts the game's server on this PC and shows the game in a window.
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell, utilityProcess } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import updater from 'electron-updater';

const { autoUpdater } = updater, HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), ICON = path.join(ROOT, 'build', 'icon.png');
const wait = ms => new Promise(r => setTimeout(r, ms));
let server = null, address = null, game = null, splash = null, leaving = false;

app.commandLine.appendSwitch('force_high_performance_gpu');
Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { const w = game || splash; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', e => { if (server && !leaving) { e.preventDefault(); stop().then(() => app.quit()); } });
  app.whenReady().then(run);
}

async function run() {
  session.defaultSession.setPermissionRequestHandler((w, what, done) => done(['fullscreen', 'pointerLock', 'clipboard-sanitized-write'].includes(what)));
  const ready = start(); ready.catch(() => {});
  if (app.isPackaged && await update()) return;
  try { address = await ready; } catch (e) { dialog.showErrorBox('Z-blaster could not start', e.message); return app.exit(1); }
  play();
}

/* ---------- server ---------- */
function start() {
  return new Promise((ok, no) => {
    let err = ''; server = utilityProcess.fork(path.join(ROOT, 'server', 'index.js'), [], { env: { ...process.env, PORT: '', DATA_DIR: path.join(app.getPath('userData'), 'data') }, stdio: 'pipe', serviceName: 'Z-blaster server' });
    server.stderr.on('data', d => { err = (err + d).slice(-2000); }); server.on('message', m => ok(`http://127.0.0.1:${m.port}/`));
    server.on('exit', () => { server = null; no(new Error(err || 'The game server stopped.')); if (address && !leaving) { dialog.showErrorBox('Z-blaster stopped', err || 'The game server stopped. Start Z-blaster again.'); app.exit(1); } });
  });
}
// Lets the server write its scores before it closes.
async function stop() { leaving = true; const s = server; if (!s) return; const gone = new Promise(r => s.once('exit', r)); s.postMessage('stop'); await Promise.race([gone, wait(2000)]); if (server) server.kill(); server = null; }

/* ---------- updates ---------- */
// Everyone needs the same version to play together, so a newer one is installed before the game opens. Returns true if the app is about to restart.
async function update() {
  let skip; const skipped = new Promise(r => { skip = r; }), tell = o => { if (splash && !splash.isDestroyed()) splash.webContents.send('state', o); };
  autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = true; autoUpdater.on('error', () => {}); autoUpdater.on('download-progress', p => tell({ text: 'Downloading the new version', part: p.percent / 100 }));
  splash = new BrowserWindow({ width: 420, height: 230, resizable: false, maximizable: false, fullscreenable: false, title: 'Z-blaster', icon: ICON, backgroundColor: '#14120e', show: false, webPreferences: { preload: path.join(HERE, 'preload.cjs') } });
  splash.once('ready-to-show', () => splash?.show()); splash.on('closed', () => { splash = null; if (!game && !leaving) app.quit(); }); ipcMain.once('skip', () => skip('skip')); await splash.loadFile(path.join(HERE, 'update.html'));
  const found = await Promise.race([autoUpdater.checkForUpdates().then(r => r?.isUpdateAvailable ? r : null, () => null), wait(8000).then(() => null), skipped]); later();
  if (!found || found === 'skip') return false; tell({ text: 'Downloading the new version', part: 0, skip: true });
  const got = await Promise.race([autoUpdater.downloadUpdate().then(() => 'done', () => null), skipped]); if (got !== 'done') return false; // a skipped download carries on and is installed when the game closes
  tell({ text: 'Installing the new version', part: 1 }); await stop(); autoUpdater.quitAndInstall(true, true); return true;
}
function later() { setInterval(() => { autoUpdater.checkForUpdates().then(r => r?.isUpdateAvailable && autoUpdater.downloadUpdate()).catch(() => {}); }, 2 * 3600e3); }

/* ---------- game window ---------- */
function play() {
  // backgroundThrottling is off because visitors play through this window while you are online, even if it is minimized.
  game = new BrowserWindow({ width: 1440, height: 900, minWidth: 900, minHeight: 600, title: 'Z-blaster', icon: ICON, backgroundColor: '#14120e', show: false, webPreferences: { backgroundThrottling: false } });
  const w = game, web = w.webContents; w.once('ready-to-show', () => { w.maximize(); w.show(); splash?.destroy(); splash = null; }); w.on('page-title-updated', e => e.preventDefault()); w.setTitle('Z-blaster ' + app.getVersion()); w.on('closed', () => { game = null; });
  web.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); web.on('will-navigate', (e, url) => { if (!url.startsWith(address)) e.preventDefault(); });
  web.on('will-prevent-unload', e => { if (dialog.showMessageBoxSync(w, { type: 'warning', message: 'Leave the battle?', detail: 'Closing the game now counts as being destroyed.', buttons: ['Keep playing', 'Close the game'], defaultId: 0, cancelId: 0 }) === 1) e.preventDefault(); });
  web.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.loadURL(address);
}
