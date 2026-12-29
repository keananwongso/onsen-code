const { join } = require("node:path"),
  { mkdirSync } = require("node:fs"),
  { homedir } = require("node:os");
function environment(root = join(homedir(), ".onsen-code"), profile = "dedicated") {
  const env = {};
  for (const k of [
    "PATH",
    "HOME",
    "USER",
    "LANG",
    "TMPDIR",
    "SystemRoot",
    "USERPROFILE",
    "APPDATA",
    "LOCALAPPDATA",
    "DISPLAY",
    "WAYLAND_DISPLAY",
    "XDG_RUNTIME_DIR",
    "DBUS_SESSION_BUS_ADDRESS",
    "TEMP",
    "TMP",
    "SHELL",
  ])
    if (process.env[k]) env[k] = process.env[k];
  env.T3CODE_HOME = join(root, "t3");
  env.CODEX_HOME = join(root, "codex");
  if (profile === "standard") env.CODEX_HOME = join(homedir(), ".codex");
  if (process.platform === "darwin")
    env.PATH = [env.PATH, "/opt/homebrew/bin", "/usr/local/bin"]
      .filter(Boolean)
      .join(":");
  env.DO_NOT_TRACK = "1";
  for (const p of profile === "standard"
    ? [env.T3CODE_HOME]
    : [env.T3CODE_HOME, env.CODEX_HOME])
    mkdirSync(p, { recursive: true, mode: 0o700 });
  return env;
}
const binary = (env) =>
  join(
    env.T3CODE_HOME,
    "runtime",
    "versions",
    require("./package.json").dependencies.t3,
    process.platform === "win32" ? "t3.exe" : "t3",
  );
module.exports = { environment, binary };
if (require.main === module) {
  const env = environment();
  const login = process.argv[2] === "login";
  const result = require("node:child_process").spawnSync(
    login ? "codex" : process.execPath,
    login
      ? ["login"]
      : [join(__dirname, "node_modules/t3/bin/t3.mjs"), "--version"],
    { env, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
