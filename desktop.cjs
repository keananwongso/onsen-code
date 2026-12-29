const {
    app,
    autoUpdater,
    BrowserWindow,
    ipcMain,
    dialog,
    Menu,
    MenuItem,
    shell,
  } = require("electron"),
  path = require("node:path"),
  fs = require("node:fs");
const { Harness } = require("./harness.cjs"),
  { environment, binary } = require("./runtime.cjs");
const { checkUpdates, releasePage } = require("./updates.cjs");
const { createMacUpdater, fetchAsset } = require("./mac-updater.cjs");
let win,
  host,
  connecting = false;
async function folder(recent, profile) {
  if (recent !== undefined) {
    if (!recentProjects().some(p => p.folder === recent && (!profile || p.profile === profile)))
      throw Error("Choose this project in Finder first.");
    const canonical = await fs.promises.realpath(recent).catch(() => null);
    const stat = canonical === recent && await fs.promises.stat(recent).catch(() => null);
    if (!stat || !stat.isDirectory())
      throw Error("This project moved or is unavailable. Choose its folder again.");
    return recent;
  }
  const pick = await dialog.showOpenDialog(win, {
    properties: ["openDirectory"],
    title: "Choose a trusted project folder",
  });
  if (!pick.canceled) return fs.realpathSync(pick.filePaths[0]);
}
const { inventory } = require("./mcp.cjs");
function local(profile) {
  if (process.platform === "darwin" && process.arch === "x64")
    throw Error("This Intel build is demo only.");
  if (!["standard", "dedicated"].includes(profile))
    throw Error("Choose a Codex profile.");
  return environment(undefined, profile);
}
async function discover(profile) {
  const env = local(profile);
  const decision = await dialog.showMessageBox(win, {
    type: "question",
    buttons: ["Cancel", "Check servers"],
    defaultId: 0,
    cancelId: 0,
    message: "Check MCP servers in " + env.CODEX_HOME + "?",
    detail:
      "Codex may start configured commands and contact remote servers. Only proceed if you trust this profile. Onsen Code requests tool names and status only.",
  });
  return decision.response ? inventory(env) : null;
}
async function install() {
  const env = local("dedicated");
  if (fs.existsSync(binary(env)))
    return "T3 is installed. Use codex login in your selected profile, then connect.";
  const decision = await dialog.showMessageBox(win, {
    type: "question",
    buttons: ["Cancel", "Install T3"],
    defaultId: 0,
    cancelId: 0,
    message: "Install the official T3 Code runtime?",
    detail:
      "Requires Node.js 24 or later. The bundled t3 installer downloads its pinned release from GitHub, verifies the checksum and installs it under ~/.onsen-code/t3.",
  });
  if (!decision.response) return "Setup cancelled.";
  await new Promise((resolve, reject) => {
    const child = require("node:child_process").spawn(
      "node",
      [path.join(__dirname, "node_modules/t3/bin/t3.mjs"), "--version"],
      { env, cwd: env.T3CODE_HOME, stdio: "ignore" },
    );
    child.once("error", () =>
      reject(Error("Install Node.js 24 and check PATH.")),
    );
    child.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(
            Error(
              "T3 setup failed. Run npm run setup from source to see details.",
            ),
          ),
    );
  });
  if (!fs.existsSync(binary(env)))
    throw Error("The runtime was not found after setup.");
  return "T3 is ready. Sign in with ChatGPT via the Codex CLI, then connect.";
}
// Only successful native folder choices become candidates for reopening.
function recentProjects() {
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "recent-projects.json"), "utf8"));
    return saved.filter(({ folder, profile }) =>
      typeof folder === "string" && path.isAbsolute(folder) &&
      ["dedicated", "standard"].includes(profile)).slice(0, 6);
  } catch {
    return [];
  }
}
function saveProjects(items) {
  const file = path.join(app.getPath("userData"), "recent-projects.json");
  fs.writeFileSync(file + ".tmp", JSON.stringify(items.slice(0, 6)), {mode: 0o600});
  fs.renameSync(file + ".tmp", file);
  return items.slice(0, 6);
}
function remember(folder, profile) {
  try {
    return saveProjects([{folder, profile}, ...recentProjects().filter(p => p.folder !== folder)])
      .filter(p => p.profile === profile).map(p => p.folder);
  } catch {
    console.warn("Unable to save recent projects");
    return [];
  }
}
let connectedProfile;
async function connect(profile, recent) {
  if (connecting || host) throw Error("Already connecting or connected");
  connecting = true;
  try {
    const dir = await folder(recent);
    if (!dir) return;
    const env = local(profile);
    if (!fs.existsSync(binary(env)))
      throw Error("Choose Install or verify T3 first.");
    const { response } = await dialog.showMessageBox(win, {
      type: "question",
      buttons: ["Cancel", "Connect"],
      defaultId: 0,
      cancelId: 0,
      message: "Use your ChatGPT plan with local T3 Code?",
      detail:
        "Using " +
        env.CODEX_HOME +
        " and its configured MCP servers. Onsen Code will use Codex in " +
        dir +
        ". Sent messages, screenshots and relevant project context go to OpenAI and count against your plan. The agent can inspect files and request tool permissions. Only open trusted projects.",
    });
    if (!response) return;
    host = new Harness((id, type, value) => {
      if (!win.isDestroyed())
        win.webContents.send("event", { id, type, value });
    });
    const result = await host.ready(binary(env), env, dir);
    connectedProfile = profile;
    return { ...result, recentFolders: remember(dir, profile) };
  } catch (e) {
    host?.close();
    host = null;
    throw e;
  } finally {
    connecting = false;
  }
}
app.whenReady().then(() => {
  win = new BrowserWindow({
    show: false,
    width: 1380,
    height: 910,
    minWidth: 620,
    minHeight: 520,
    title: "Onsen Code",
    autoHideMenuBar: true,
    backgroundColor: "#fcfbf8",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      additionalArguments: app.getVersion().includes("-preview.") ? ["--onsen-preview"] : [],
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  win.webContents.on("before-input-event", (_, key) =>
    win.webContents.setIgnoreMenuShortcuts(
      Boolean(
        (key.meta || key.control) &&
        (key.key === "," ||
          (key.shift && ["i", "e"].includes(key.key.toLowerCase()))),
      ),
    ),
  );
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_w, _p, cb) =>
    cb(false),
  );
  win.webContents.on("did-start-loading", () => {
    host?.close();
    host = null;
  });
  const updater = createMacUpdater({
    app, autoUpdater,
    onState: (state) => {
      if (!win.isDestroyed()) win.webContents.send("update-state", state);
    },
  });
  const pending = new Map();
  const offers = new Map();
  async function check(channel = "stable") {
    if (!["stable", "preview"].includes(channel)) throw Error("Invalid channel");
    if (!pending.has(channel)) {
      offers.delete(channel);
      const request = checkUpdates(
        process.platform === "darwin" && process.arch === "x64",
        undefined, undefined, channel,
      ).finally(() => pending.delete(channel));
      pending.set(channel, request);
    }
    const [[row, ...other], supportsDownload] = await Promise.all([
      pending.get(channel), updater.supported(),
    ]);
    // Keep asset URLs and digests in main. IPC accepts only a channel.
    const { asset, dmg, ...info } = row;
    const canDownload = supportsDownload && !!asset;
    const canSaveDmg = process.platform === "darwin" && !supportsDownload && !!dmg;
    offers.set(channel, { ...info, asset, dmg, canDownload, canSaveDmg });
    return [{
      ...info, supportsDownload, canDownload, canSaveDmg, updateState: updater.state(),
    }, ...other];
  }
  for (const [channel, fn] of Object.entries({
    connect,
    recentProjects,
    forgetProject: (dir) => saveProjects(recentProjects().filter(p => p.folder !== dir)),
    checkUpdates: check,
    downloadUpdate: async (channel) => {
      const offer = offers.get(channel);
      if (!offer?.canDownload || !(await updater.download(offer.latest, offer.asset)))
        throw Error("Update unavailable");
    },
    saveDmg: async (channel) => {
      const offer = offers.get(channel);
      if (!offer?.canSaveDmg) throw Error("No disk image available");
      const { canceled, filePath } = await dialog.showSaveDialog(win, {
        title: "Save unsigned Onsen Code preview",
        defaultPath: path.join(app.getPath("downloads"), path.basename(offer.dmg.url)),
        filters: [{ name: "Disk image", extensions: ["dmg"] }],
      });
      if (canceled) return false;
      if (!filePath?.endsWith(".dmg")) throw Error("Choose a .dmg file");
      await fetchAsset(offer.dmg, filePath);
      shell.showItemInFolder(filePath);
      return true;
    },
    restartUpdate: async () => {
      if (updater.state() !== "ready") throw Error("No update ready");
      const { response } = await dialog.showMessageBox(win, {
        type: "question",
        message: "Restart Onsen Code to install the update?",
        detail: "Running tasks will stop and unsaved drafts will be lost. If you wait, the update installs on next quit.",
        buttons: ["Restart to update", "Later"],
        defaultId: 1, cancelId: 1,
      });
      if (response === 0) updater.restart();
    },
    openRelease: (id) => shell.openExternal(releasePage(id)),
    discover,
    install,
    pick: async (recent) => {
      if (!host || connecting) throw Error("Connect Codex first.");
      const dir = await folder(recent, connectedProfile);
      if (!dir) return;
      if (recent !== undefined) {
        const { response } = await dialog.showMessageBox(win, {
          type: "question",
          message: "Open this project with Codex?",
          detail: dir + "\nOnly open projects you trust. Codex can inspect this folder.",
          buttons: ["Cancel", "Open"],
          defaultId: 0,
          cancelId: 0,
        });
        if (response !== 1) return;
      }
      await host.add(dir);
      return { folder: dir, recentFolders: remember(dir, connectedProfile) };
    },
    files: (folder, query) => host.files(folder, query),
    send: (x) => host.deliver(x),
    stop: (id) => host.stop(id),
    decide: (k, v) => host.decide(k, v),
  })) {
    ipcMain.handle(channel, (event, ...args) => {
      if (
        event.senderFrame !== win.webContents.mainFrame ||
        !event.senderFrame.url.startsWith("file:")
      )
        throw Error("Unknown sender");
      return fn(...args);
    });
  }
  if (process.platform === "darwin") {
    const menu = Menu.getApplicationMenu();
    menu.items[0].submenu.insert(
      1,
      new MenuItem({
        label: "Check for Updates…",
        click: () => win.webContents.send("show-updates"),
      }),
    );
    Menu.setApplicationMenu(menu);
  }
  win.once("ready-to-show", () => win.show());
  win.loadFile("ui/index.html");
});
app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => host?.close());
