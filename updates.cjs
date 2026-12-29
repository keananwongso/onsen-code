const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { environment } = require("./runtime.cjs");
const pkg = require("./package.json");

const appRepo = "keananwongso/onsen-code";
const pages = {
  app: `https://github.com/${appRepo}/releases`,
  codex: "https://github.com/openai/codex/releases/latest",
};

function releasePage(key) {
  if (typeof key !== "string" || !Object.hasOwn(pages, key))
    throw Error("Unknown update source");
  return pages[key];
}

// Only stable three-part versions participate in update notifications.
function stable(value) {
  return typeof value === "string" &&
    /^v?\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(value)
    ? value.replace(/^v/, "")
    : null;
}
function newer(latest, installed) {
  if (!stable(latest) || !stable(installed)) return false;
  const a = stable(latest).split(".").map(Number);
  const b = stable(installed).split(".").map(Number);
  const i = a.findIndex((n, i) => n !== b[i]);
  return i !== -1 && a[i] > b[i];
}

async function installedCodex() {
  const env = environment();
  const { stdout } = await promisify(execFile)("codex", ["--version"], {
    cwd: env.CODEX_HOME,
    env,
    timeout: 5000,
    maxBuffer: 8192,
  });
  return stable(stdout.trim().replace(/^codex-cli /, ""));
}

async function checkUpdates(
  demoOnly,
  request = fetch,
  localVersion = installedCodex,
) {
  async function check(id, installed, url) {
    try {
      const response = await request(url, {
        signal: AbortSignal.timeout(9000),
        redirect: "error",
        headers: { "User-Agent": "Onsen-Code-Update-Check" },
      });
      if (id === "app" && response.status === 404)
        return { id, installed, status: "No public release found" };
      if (!response.ok) throw Error();
      const data = await response.json();
      const latest = stable(id === "app" ? data.tag_name : data.version);
      if (!latest || data.draft || data.prerelease) throw Error();
      const available = newer(latest, installed);
      return {
        id,
        installed,
        latest,
        available,
        status: !installed
          ? "Local version unavailable"
          : available
            ? "Update available"
            : "Up to date",
      };
    } catch {
      return { id, installed, status: "Check failed · try again" };
    }
  }
  const checks = [
    check(
      "app",
      pkg.version,
      `https://api.github.com/repos/${appRepo}/releases/latest`,
    ),
  ];
  if (!demoOnly) {
    const version = await localVersion().catch(() => null);
    checks.push(
      check(
        "codex",
        version,
        "https://registry.npmjs.org/@openai%2fcodex/latest",
      ),
    );
  }
  return Promise.all(checks);
}
module.exports = { checkUpdates, releasePage, newer };
