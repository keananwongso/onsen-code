const { contextBridge, ipcRenderer } = require("electron");
const call =
  (name) =>
  (...args) =>
    ipcRenderer.invoke(name, ...args);
contextBridge.exposeInMainWorld("onsenCode", {
  demoOnly: process.platform === "darwin" && process.arch === "x64",
  checkUpdates: call("checkUpdates"),
  openRelease: call("openRelease"),
  onUpdates: (fn) => ipcRenderer.on("show-updates", () => fn()),
  connect: call("connect"),
  discover: call("discover"),
  install: call("install"),
  pick: call("pick"),
  send: call("send"),
  stop: call("stop"),
  decide: call("decide"),
  events: (fn) => ipcRenderer.on("event", (_, data) => fn(data)),
});
