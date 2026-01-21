const { contextBridge, ipcRenderer } = require("electron");

/**
 * Expose a minimal, safe API for renderer processes.
 *
 * - Theme sync (main -> renderer)
 * - Renderer-ready signal (renderer -> main)
 * - Splash progress (main -> splash renderer)
 */
contextBridge.exposeInMainWorld("electronAPI", {
  /**
   * Subscribe to theme changes triggered from the Electron main process.
   * @param {(theme: "system" | "light" | "dark") => void} callback
   */
  onThemeChanged(callback) {
    ipcRenderer.on("theme-changed", (_event, theme) => {
      if (typeof callback === "function") {
        callback(theme);
      }
    });
  },

  /**
   * Request the current theme from the Electron main process.
   * @returns {Promise<"system" | "light" | "dark">}
   */
  async requestTheme() {
    return ipcRenderer.invoke("get-theme");
  },

  /**
   * Request main process to change theme.
   * @param {"system"|"light"|"dark"} theme
   */
  setTheme(theme) {
    return ipcRenderer.invoke("set-theme", theme);
  },

  /**
   * Ask main process to open StreamDachi (if available).
   */
  openStreamDachi() {
    return ipcRenderer.invoke("open-streamdachi");
  },

  /**
   * Open a URL in the user's default external browser.
   * @param {string} url
   * @returns {Promise<{ok: boolean, error?: string}>}
   */
  openExternal(url) {
    return ipcRenderer.invoke("open-external", url);
  },

  /**
   * Tell the main process the UI has rendered and is ready to be shown.
   * Used to keep the splash screen up until the real app is actually ready.
   */
  notifyReady() {
    ipcRenderer.send("renderer-ready");
  },

  /**
   * Subscribe to splash progress updates from the main process.
   * Used by splash.html to show real loading stages + progress.
   * @param {(payload: any) => void} callback
   */
  onSplashProgress(callback) {
    ipcRenderer.on("splash-progress", (_event, payload) => {
      if (typeof callback === "function") {
        callback(payload);
      }
    });
  },
});
