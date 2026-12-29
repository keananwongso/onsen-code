const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter, once } = require("node:events");
const { createHash } = require("node:crypto");
const { mkdtemp, readFile, readdir, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { assetURL, dmgURL } = require("./updates.cjs");
const { createMacUpdater, fetchAsset } = require("./mac-updater.cjs");

const version = "0.3.0-preview.2";
const body = "Test archive";
const asset = {
  url: assetURL(version),
  sha256: createHash("sha256").update(body).digest("hex"),
  size: body.length,
};
const request = async () => new Response(body);
const app = { isPackaged: false, getVersion: () => "0.2.0" };

test("downloads only verified GitHub assets and never replaces a file", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "onsen-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, "app.dmg");
  for (const override of [
    { url: "https://example.com/package" },
    { size: body.length - 1 },
    { size: body.length + 1 },
    { sha256: "0".repeat(64) },
  ]) {
    await assert.rejects(fetchAsset({ ...asset, ...override }, file, request));
  }
  await assert.rejects(fetchAsset(asset, file, async () =>
    Response.redirect("https://release-assets.githubusercontent.com.evil.test/app")));
  assert.deepEqual(await readdir(dir), []);
  const dmg = { ...asset, url: dmgURL(version) };
  await fetchAsset(dmg, file, async (url, options) => {
    assert.equal(options.redirect, "manual");
    if (url === dmg.url)
      return Response.redirect("https://release-assets.githubusercontent.com/app");
    return request();
  });
  await assert.rejects(fetchAsset(asset, file, request), { code: "EEXIST" });
  assert.equal(await readFile(file, "utf8"), body);
  assert.deepEqual(await readdir(dir), ["app.dmg"]);
});

test("unpackaged apps cannot stage an update", async () => {
  const updater = createMacUpdater({ app, autoUpdater: new EventEmitter(), onState: assert.fail });
  assert.equal(await updater.supported(), false);
  assert.equal(await updater.download(version, asset), false);
  assert.equal(updater.restart(), false);
});

test("signed updates use a private verified feed and require native readiness", async (t) => {
  const autoUpdater = new EventEmitter();
  const events = new EventEmitter();
  const onState = (state) => events.emit("change", state);
  const updater = createMacUpdater({ app, autoUpdater, onState }, {
    verify: async () => true, request,
  });
  let feed, restarted = false;
  autoUpdater.setFeedURL = ({ url }) => { feed = url; };
  autoUpdater.checkForUpdates = () => events.emit("feed");
  autoUpdater.quitAndInstall = () => { restarted = true; };
  t.after(() => autoUpdater.emit("update-not-available"));
  assert.equal(await updater.download("0.1.0", { ...asset, url: assetURL("0.1.0") }), false);
  assert.equal(await updater.download(version, { ...asset, url: dmgURL(version) }), false);
  assert.equal(await updater.download(version, { ...asset, sha256: "1".repeat(64) }), true);
  assert.deepEqual(await once(events, "change"), ["error"]);
  const started = once(events, "feed", { signal: AbortSignal.timeout(5000) });
  assert.equal(await updater.download(version, asset), true);
  assert.equal(await updater.download(version, asset), false);
  await started;
  assert.equal(updater.state(), "downloading");
  assert.equal(updater.restart(), false);
  assert.equal(new URL(feed).hostname, "127.0.0.1");
  assert.equal((await fetch(new URL("/", feed))).status, 404);
  const manifest = await (await fetch(feed)).json();
  assert.equal(manifest.name, version);
  assert.equal(await (await fetch(manifest.url)).text(), body);
  autoUpdater.emit("update-downloaded");
  assert.equal(updater.state(), "ready");
  assert.equal(updater.restart(), true);
  assert.equal(restarted, true);
});
