const { app, BrowserWindow, Menu, ipcMain, dialog, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

const UPDATE_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

autoUpdater.autoDownload = false;

autoUpdater.on('update-available', (i) => {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Available',
    message: `Version ${i.version} is available. Download and install now?`,
    buttons: ['Update', 'Later'],
    defaultId: 0
  }).then(({ response }) => {
    if (response === 0) autoUpdater.downloadUpdate();
  });
});

autoUpdater.on('update-downloaded', () => {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Update Ready',
    message: 'Update downloaded. The app will restart to apply it.',
    buttons: ['Restart Now'],
    defaultId: 0
  }).then(() => autoUpdater.quitAndInstall(false, true));
});

autoUpdater.on('error', (e) => console.error(`Updater error: ${e.message}`));

let mainWindow;
let storeDir;
let storeFilesDir;
let storeMetadataFile;
let storeSettingsFile;
let storeEstimateOptionsFile;
let storeAdminPasswordFile;

function setupStore() {
  storeDir = path.join(app.getPath('userData'), 'photo-store');
  storeFilesDir = path.join(storeDir, 'files');
  storeMetadataFile = path.join(storeDir, 'metadata.json');
  storeSettingsFile = path.join(storeDir, 'settings.json');
  storeEstimateOptionsFile = path.join(storeDir, 'estimate-options.json');
  storeAdminPasswordFile = path.join(storeDir, 'admin-password.bin');
  fs.mkdirSync(storeFilesDir, { recursive: true });
}

function readMetadata() {
  if (!fs.existsSync(storeMetadataFile)) return [];
  try { return JSON.parse(fs.readFileSync(storeMetadataFile, 'utf8')); }
  catch { return []; }
}

function writeMetadata(photos) {
  fs.writeFileSync(storeMetadataFile, JSON.stringify(photos, null, 2));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.removeMenu();
  mainWindow.loadFile('index.html');
}

// ── Store IPC ──────────────────────────────────────────────────

ipcMain.handle('store:save-photo', (event, { buffer, localFilename, metadata }) => {
  const filePath = path.join(storeFilesDir, localFilename);
  fs.writeFileSync(filePath, Buffer.from(buffer));
  const photos = readMetadata();
  const idx = photos.findIndex(p => p.localId === metadata.localId);
  if (idx >= 0) photos[idx] = metadata;
  else photos.push(metadata);
  writeMetadata(photos);
});

ipcMain.handle('store:load-metadata', () => readMetadata());

ipcMain.handle('store:save-metadata', (event, photos) => writeMetadata(photos));

ipcMain.handle('store:delete-photo', (event, localId) => {
  const photos = readMetadata();
  const photo = photos.find(p => p.localId === localId);
  if (photo) {
    const filePath = path.join(storeFilesDir, photo.localFilename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  writeMetadata(photos.filter(p => p.localId !== localId));
});

ipcMain.handle('store:get-file-data', (event, localFilename) => {
  const filePath = path.join(storeFilesDir, localFilename);
  if (!fs.existsSync(filePath)) return null;
  const buf = fs.readFileSync(filePath);
  // Return a copy of the underlying ArrayBuffer (avoid shared pool issues)
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return { buffer: ab, filename: localFilename };
});

ipcMain.handle('store:save-settings', (event, settings) => {
  fs.writeFileSync(storeSettingsFile, JSON.stringify(settings, null, 2));
});

ipcMain.handle('store:load-settings', () => {
  if (!fs.existsSync(storeSettingsFile)) return null;
  try { return JSON.parse(fs.readFileSync(storeSettingsFile, 'utf8')); }
  catch { return null; }
});

ipcMain.handle('store:save-estimate-options', (event, options) => {
  fs.writeFileSync(storeEstimateOptionsFile, JSON.stringify(options, null, 2));
});

ipcMain.handle('store:load-estimate-options', () => {
  if (!fs.existsSync(storeEstimateOptionsFile)) return [];
  try { return JSON.parse(fs.readFileSync(storeEstimateOptionsFile, 'utf8')); }
  catch { return []; }
});

// The admin password is encrypted with the Windows account's own key. If that
// isn't available it is not saved, and the app asks again next time.
ipcMain.handle('store:save-admin-password', (event, password) => {
  if (!safeStorage.isEncryptionAvailable()) return;
  fs.writeFileSync(storeAdminPasswordFile, safeStorage.encryptString(String(password)));
});

ipcMain.handle('store:load-admin-password', () => {
  if (!fs.existsSync(storeAdminPasswordFile)) return null;
  try { return safeStorage.decryptString(fs.readFileSync(storeAdminPasswordFile)); }
  catch { return null; }
});

// Saves a quote receipt as a PDF, wherever the person chooses. Resolves to
// true once saved, or false if they cancel.
ipcMain.handle('receipt:save-pdf', async (event, { html, filename }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(app.getPath('documents'), filename),
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (canceled || !filePath) return false;

  const temp = path.join(app.getPath('temp'), `jl-receipt-${Date.now()}.html`);
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false } });
  try {
    fs.writeFileSync(temp, html);
    await win.loadFile(temp);
    const pdf = await win.webContents.printToPDF({
      pageSize: 'Letter',
      printBackground: true,
      margins: { top: 0.25, bottom: 0.25, left: 0.25, right: 0.25 },
    });
    fs.writeFileSync(filePath, pdf);
    return true;
  } finally {
    win.destroy();
    fs.rmSync(temp, { force: true });
  }
});

// ── App lifecycle ──────────────────────────────────────────────

app.on('ready', () => {
  setupStore();
  Menu.setApplicationMenu(null);
  createWindow();
  autoUpdater.checkForUpdates().catch(() => {});
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});
