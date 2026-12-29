const { contextBridge, ipcRenderer } = require("electron");
const call =
  (name) =>
  (...args) =>
    ipcRenderer.invoke(name, ...args);
contextBridge.exposeInMainWorld("onsenCode", {
  demoOnly: process.platform === "darwin" && process.arch === "x64",
  previewBuild: process.argv.includes("--onsen-preview"),
  downloadUpdate: call("downloadUpdate"),
  saveDmg: call("saveDmg"),
  restartUpdate: call("restartUpdate"),
  onUpdateState: (fn) => ipcRenderer.on("update-state", (_, state) => fn(state)),
  checkUpdates: call("checkUpdates"),
  openRelease: call("openRelease"),
  onUpdates: (fn) => ipcRenderer.on("show-updates", () => fn()),
  connect: call("connect"),
  recentProjects: call("recentProjects"),
  forgetProject: call("forgetProject"),
  discover: call("discover"),
  install: call("install"),
  pick: call("pick"),
  files: call("files"),
  send: call("send"),
  stop: call("stop"),
  decide: call("decide"),
  events: (fn) => ipcRenderer.on("event", (_, data) => fn(data)),
});
