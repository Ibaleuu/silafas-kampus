const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

const APP_URL = 'https://silafas-kampus.vercel.app';

function createWindow() {
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    title: 'SILAFAS Kampus — Portal Pengaduan Kampus',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  win.loadURL(APP_URL);

  // Keep internal app navigation inside the window, open external links in default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(APP_URL)) {
      win.loadURL(url);
    } else {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Keyboard shortcuts: F5 / Ctrl+R to reload, Alt+Left / Alt+Right for history
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F5' || (input.control && input.key.toLowerCase() === 'r')) {
      event.preventDefault();
      win.webContents.reload();
    } else if (input.alt && input.key === 'ArrowLeft' && win.webContents.canGoBack()) {
      event.preventDefault();
      win.webContents.goBack();
    } else if (input.alt && input.key === 'ArrowRight' && win.webContents.canGoForward()) {
      event.preventDefault();
      win.webContents.goForward();
    }
  });

  // Clean offline screen if internet is unavailable
  win.webContents.on('did-fail-load', (_e, errorCode, _desc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    const offlineHtml = `
      <!doctype html>
      <html lang="id"><head><meta charset="utf-8" /><title>SILAFAS Kampus</title>
      <style>
        body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:'Segoe UI',sans-serif;text-align:center;padding:24px;}
        .box{max-width:380px;background:#1e293b;border:1px solid #334155;border-radius:18px;padding:32px 26px;}
        h2{margin:0 0 10px;font-size:22px;}
        p{margin:0 0 22px;color:#94a3b8;font-size:14px;line-height:1.55;}
        a{display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;padding:11px 24px;border-radius:10px;font-weight:700;}
      </style></head>
      <body><div class="box">
        <h2>Koneksi Terputus</h2>
        <p>Tidak dapat memuat ${validatedURL || APP_URL}. Pastikan laptop/PC terhubung ke internet lalu coba lagi.</p>
        <a href="${APP_URL}">Muat Ulang</a>
      </div></body></html>`;
    win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(offlineHtml)}`);
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
