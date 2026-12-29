import { app, BrowserWindow } from "electron";

// debug: repassa console do renderer ao stdout do main
import { webContents } from "electron";
const hookConsole = (win: BrowserWindow) => {
  const wc = win.webContents;
  for (const level of ["info", "warn", "error"] as const) {
    wc.on("console-message", (_e, lvl, message, line, sourceId) => {
      if (lvl >= 2) console.log(`[renderer:${level}] ${message} (${sourceId}:${line})`);
    });
  }
};
import { join } from "path";

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: "rat-dv",
    backgroundColor: "#0b0f14",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL);
    win.webContents.openDevTools({ mode: "detach" });  // debug
  } else {
    win.loadFile(join(__dirname, "../renderer/index.html"));
  }
  hookConsole(win);
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
