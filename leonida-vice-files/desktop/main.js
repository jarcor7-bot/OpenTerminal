/* Leonida Vice Files for Windows: the same app as the website, in its own window, with every
   file (pictures included) bundled so it never needs a connection.

   The app is served from a private app:// address instead of file://, so the browser storage it
   uses for your progress (localStorage and IndexedDB) works exactly as it does on the website. */
const { app, BrowserWindow, protocol, net, shell, Menu } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "app");
const HOST = "vice-files";
const START = `app://${HOST}/index.html`;

// The portable .exe keeps progress in a folder beside itself, so it can live on a USB stick.
if (process.env.PORTABLE_EXECUTABLE_DIR) {
  app.setPath("userData", path.join(process.env.PORTABLE_EXECUTABLE_DIR, "Vice Files data"));
}

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

  app.whenReady().then(() => {
    protocol.handle("app", (req) => {
      const url = new URL(req.url);
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
      const file = path.normalize(path.join(ROOT, rel));
      if (url.host !== HOST || !file.startsWith(ROOT + path.sep)) return new Response("Not found", { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });

    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1280, height: 860, minWidth: 380, minHeight: 560,
      title: "Leonida Vice Files", backgroundColor: "#140c20", autoHideMenuBar: true, show: false,
      icon: path.join(ROOT, "icons", "icon-512.png"),
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
    });
    win.once("ready-to-show", () => win.show());

    // Links to the web (sources, credits, the website) open in the normal browser.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) shell.openExternal(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (e, url) => {
      if (!url.startsWith(`app://${HOST}/`)) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
    });
    // Keyboard shortcuts a browser would have: reload, zoom and full screen.
    win.webContents.on("before-input-event", (e, input) => {
      if (input.type !== "keyDown") return;
      const ctrl = input.control || input.meta;
      if (input.key === "F5" || (ctrl && input.key.toLowerCase() === "r")) { win.webContents.reload(); e.preventDefault(); }
      else if (input.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
      else if (ctrl && (input.key === "=" || input.key === "+")) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
      else if (ctrl && input.key === "-") { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
      else if (ctrl && input.key === "0") { win.webContents.setZoomLevel(0); e.preventDefault(); }
    });

    win.loadURL(START);
  });

  app.on("window-all-closed", () => app.quit());
}
