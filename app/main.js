// app/main.js
import { app, BrowserWindow } from "electron";
import path from "path";
import { fileURLToPath } from "url";

// Fix for ES module __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
    },
  });

  // ✅ Correct path — no extra "app/app/"
  win.loadFile(path.join(__dirname, "news.html"));

  // Optional: open DevTools automatically (handy for debugging)
  // win.webContents.openDevTools();

  // Optional: handle window close properly
  win.on("closed", () => {
    win.destroy();
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    // macOS behaviour: re-create a window if none are open
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  // On macOS, keep app running until user quits explicitly
  if (process.platform !== "darwin") {
    app.quit();
  }
});