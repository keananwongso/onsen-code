const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { environment } = require("./runtime.cjs");
const pkg = require("./package.json");

const appRepo = "keananwongso/onsen-code";
const pages = {
  app: `https://github.com/${appRepo}/releases`,
  codex: "https://github.com/openai/codex/releases/latest",
  t3: "https://github.com/pingdotgg/t3code/releases/latest",
};

function releasePage(key) {
  if (typeof key !== "string" || !Object.hasOwn(pages, key))
    throw Error("Unknown update source");
  return pages[key];
}

// Only publish X.Y.Z or X.Y.Z-preview.N. A final outranks any preview
// with the same three numeric components.
function version(value, channel = "stable") {
  if (typeof value !== "string") return null;
  const match = /^v?(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})(?:-preview\.(0|[1-9]\d{0,8}))?$/.exec(value);
  if (!match || (match[4] && channel !== "preview")) return null;
  return {
    name: value.replace(/^v/, ""),
    parts: [...match.slice(1, 4).map(Number), Number(match[4] ?? Infinity)],
  };
}
function newer(latest, installed, channel = "stable") {
  const a = version(latest, channel)?.parts;
  const b = version(installed, "preview")?.parts;
  if (!a || !b) return false;
  const i = a.findIndex((n, i) => n !== b[i]);
  return i !== -1 && a[i] > b[i];
}

function downloadURL(latest, arch, suffix) {
  if (
    !["arm64", "x64"].includes(arch) ||
    !latest ||
    version(latest, "preview")?.name !== latest
  ) return null;
  return `${pages.app}/download/v${latest}/onsen-code-${latest}-mac-${arch}${suffix}`;
}

function assetURL(latest, arch = process.arch) {
  return downloadURL(latest, arch, ".zip");
}

function dmgURL(latest, arch = process.arch) {
  const demo = arch === "x64" ? "-demo" : "";
  return downloadURL(latest, arch, `${demo}-unsigned.dmg`);
}

function macAsset(release, latest, url) {
  if (
    !url ||
    release.tag_name !== `v${latest}` ||
    release.draft !== false ||
    release.prerelease !== latest.includes("-") ||
    !Array.isArray(release.assets)
  ) return null;
  const filename = url.split("/").pop();
  const asset = release.assets.find((a) => a?.name === filename);
  if (
    asset?.browser_download_url !== url ||
    asset.state !== "uploaded" ||
    !Number.isSafeInteger(asset.size) ||
    asset.size <= 0 ||
    typeof asset.digest !== "string" ||
    !/^sha256:[a-f0-9]{64}$/.test(asset.digest)
  ) return null;
  return { url, size: asset.size, sha256: asset.digest.slice(7) };
}

function selectRelease(data, channel) {
  const releases = channel === "preview" ? data : [data];
  if (!Array.isArray(releases)) throw Error("Invalid release list");
  let best;
  for (const release of releases) {
    const tag = version(release?.tag_name, channel);
    if (!tag || release.draft || Boolean(release.prerelease) !== tag.name.includes("-"))
      continue;
    if (!best || newer(tag.name, best.tag_name, channel)) best = release;
  }
  return best;
}

async function installedCodex() {
  const env = environment();
  const { stdout } = await promisify(execFile)("codex", ["--version"], {
    cwd: env.CODEX_HOME,
    env,
    timeout: 5000,
    maxBuffer: 8192,
  });
  return version(stdout.trim().replace(/^codex-cli /, ""))?.name ?? null;
}

async function checkUpdates(
  demoOnly,
  request = fetch,
  localVersion = installedCodex,
  channel = "stable",
) {
  if (!["stable", "preview"].includes(channel)) throw Error("Unknown update channel");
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
      const release = id === "app" ? selectRelease(data, channel) : null;
      if (id === "app" && !release)
        return { id, installed, status: "No public release found" };
      const latest = release
        ? version(release.tag_name, channel).name
        : version(data.version)?.name;
      if (!latest) throw Error();
      const available = newer(latest, installed, channel);
      return {
        id,
        installed,
        latest,
        available,
        ...(release && {
          asset: available ? macAsset(release, latest, assetURL(latest)) : null,
          dmg: available ? macAsset(release, latest, dmgURL(latest)) : null,
        }),
        status: !installed
          ? "Local version unavailable"
          : available
            ? id === "t3" ? "New upstream release · updates with Onsen" : "Update available"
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
      `https://api.github.com/repos/${appRepo}/releases${channel === "preview" ? "?per_page=100" : "/latest"}`,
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
      check("t3", pkg.dependencies.t3, "https://registry.npmjs.org/t3/latest"),
    );
  }
  return Promise.all(checks);
}
module.exports = { checkUpdates, releasePage, newer, assetURL, dmgURL };
