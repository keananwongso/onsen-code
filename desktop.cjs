const {
    app,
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
let updateCheck;
let win,
  host,
  connecting = false;
async function folder() {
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
async function connect(profile) {
  if (connecting || host) throw Error("Already connecting or connected");
  connecting = true;
  try {
    const dir = await folder();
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
    return await host.ready(binary(env), env, dir);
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
  for (const [channel, fn] of Object.entries({
    connect,
    checkUpdates: () => {
      updateCheck ??= checkUpdates(
        process.platform === "darwin" && process.arch === "x64",
      ).finally(() => {
        updateCheck = null;
      });
      return updateCheck;
    },
    openRelease: (id) => shell.openExternal(releasePage(id)),
    discover,
    install,
    pick: async () => {
      const dir = await folder();
      return dir && host.add(dir);
    },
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
