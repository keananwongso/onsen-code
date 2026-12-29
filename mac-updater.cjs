const { execFile } = require("node:child_process");
const { createHash, randomUUID } = require("node:crypto");
const { createReadStream, createWriteStream } = require("node:fs");
const { link, mkdtemp, rm } = require("node:fs/promises");
const { createServer } = require("node:http");
const { tmpdir } = require("node:os");
const { dirname, join, resolve } = require("node:path");
const { pipeline } = require("node:stream/promises");
const { promisify } = require("node:util");
const { assetURL, dmgURL, newer } = require("./updates.cjs");

async function signedMac(app) {
  if (process.platform !== "darwin" || !app.isPackaged) return false;
  try {
    // Ad-hoc signatures on local packages cannot authenticate an update.
    await promisify(execFile)("/usr/bin/codesign", [
      "--verify", "--strict", "--deep",
      '-R=anchor apple generic and identifier "dev.onsencode.desktop" and certificate leaf[field.1.2.840.113635.100.6.1.13] exists',
      resolve(app.getPath("exe"), "../../.."),
    ], { timeout: 30000 });
    return true;
  } catch {
    return false;
  }
}

async function fetchAsset(asset, file, request = fetch) {
  const version = asset?.url?.split("/").at(-2)?.slice(1);
  if (!asset?.url || ![assetURL(version), dmgURL(version)].includes(asset.url) ||
      !Number.isSafeInteger(asset.size) || asset.size < 1 ||
      asset.size > 512 * 1024 * 1024 || !/^[a-f0-9]{64}$/.test(asset.sha256))
    throw Error("Invalid release asset");

  // Publish the complete file atomically without replacing anything.
  const dir = await mkdtemp(join(dirname(file), ".onsen-"));
  const part = join(dir, "download");
  try {
    await retrieve(asset, part, request);
    if (process.platform === "darwin" && asset.url === dmgURL(version)) {
      const time = Math.floor(Date.now() / 1000).toString(16);
      await promisify(execFile)("/usr/bin/xattr", [
        "-w", "com.apple.quarantine", "0081;" + time + ";Onsen Code;" + randomUUID(), part,
      ]);
    }
    await link(part, file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function retrieve(asset, file, request) {
  const options = { redirect: "manual", signal: AbortSignal.timeout(600000) };
  let res = await request(asset.url, options);
  if (res.status === 302) {
    const target = new URL(res.headers.get("location"));
    await res.body?.cancel();
    if (target.protocol !== "https:" || target.username || target.password ||
        target.origin !== "https://release-assets.githubusercontent.com")
      throw Error("Unexpected download host");
    res = await request(target.href, options);
  }
  if (res.status !== 200 || !res.body) throw Error("Download failed");
  const hash = createHash("sha256");
  let bytes = 0;
  await pipeline(
    res.body,
    async function* (source) {
      for await (const chunk of source) {
        bytes += chunk.length;
        if (bytes > asset.size) throw Error("Oversized update");
        hash.update(chunk);
        yield chunk;
      }
    },
    createWriteStream(file, { flags: "wx", mode: 0o600 }),
  );
  if (bytes !== asset.size || hash.digest("hex") !== asset.sha256)
    throw Error("Invalid update");
}

// Squirrel.Mac consumes an HTTP feed and verifies the new app against the
// installed app's signing requirement. Expose only the already verified ZIP.
function localFeed(file, size, version, route) {
  return createServer((req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    if (req.headers.host !== host || req.method !== "GET")
      return res.writeHead(403).end();
    if (req.url === route) {
      const url = "http://" + host + route + "/app.zip";
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ url, name: version }));
    } else if (req.url === route + "/app.zip") {
      res.writeHead(200, {
        "Content-Type": "application/zip",
        "Content-Length": size,
      });
      pipeline(createReadStream(file), res).catch(() => res.destroy());
    } else res.writeHead(404).end();
  }).listen(0, "127.0.0.1");
}

function createMacUpdater({ app, autoUpdater, onState }, {
  verify = signedMac, request = fetch,
} = {}) {
  let state = "idle";
  let support, server, dir, timer;
  let nativePending = false;
  const supported = () => (support ??= verify(app));
  function change(next) {
    state = next;
    onState(next);
  }
  function finish(next) {
    if (state !== "downloading") return;
    clearTimeout(timer);
    server?.close();
    server?.closeAllConnections();
    server = null;
    if (dir) rm(dir, { recursive: true, force: true }).catch(() => {});
    dir = null;
    change(next);
  }
  const fail = () => finish("error");
  function nativeResult(next) {
    if (!nativePending) return;
    nativePending = false;
    finish(next);
  }
  autoUpdater.on("error", () => nativeResult("error"));
  autoUpdater.on("update-not-available", () => nativeResult("error"));
  autoUpdater.on("update-downloaded", () => nativeResult("ready"));

  async function stage(version, asset) {
    dir = await mkdtemp(join(tmpdir(), "onsen-update-"));
    const file = join(dir, "app.zip");
    await fetchAsset(asset, file, request);
    const route = "/" + randomUUID();
    server = localFeed(file, asset.size, version, route);
    server.on("error", fail);
    server.once("listening", () => {
      try {
        const url = "http://127.0.0.1:" + server.address().port + route;
        autoUpdater.setFeedURL({ url, serverType: "default" });
        // Native events carry no request ID. After a timeout, don't accept
        // another download until this native request actually terminates.
        nativePending = true;
        timer = setTimeout(fail, 300000);
        autoUpdater.checkForUpdates();
      } catch {
        nativePending = false;
        fail();
      }
    });
  }

  return {
    supported,
    state: () => state,
    async download(version, asset) {
      if (!asset || !asset.url || asset.url !== assetURL(version) ||
          !newer(version, app.getVersion(), "preview") ||
          !(await supported()) || nativePending || !["idle", "error"].includes(state)) return false;
      change("downloading");
      stage(version, { ...asset }).catch(fail);
      return true;
    },
    restart() {
      if (state !== "ready") return false;
      autoUpdater.quitAndInstall();
      return true;
    },
  };
}

module.exports = { createMacUpdater, fetchAsset };
