const test = require("node:test");
const assert = require("node:assert/strict");
const { assetURL, dmgURL, newer, checkUpdates } = require("./updates.cjs");

const hash = "ab".repeat(32);
function release(name) {
  return {
    tag_name: "v" + name,
    draft: false,
    prerelease: name.includes("-"),
    assets: [assetURL(name), dmgURL(name)].filter(Boolean).map((url) => ({
      name: url.split("/").pop(),
      browser_download_url: url,
      state: "uploaded",
      size: 500,
      digest: "sha256:" + hash,
    })),
  };
}

async function check(data, channel = "stable") {
  const [app] = await checkUpdates(
    true,
    async () => Response.json(data),
    undefined,
    channel,
  );
  return app;
}

test("preview ordering compares numeric identifiers and promotes finals", () => {
  assert(newer("0.3.0-preview.10", "0.3.0-preview.9", "preview"));
  assert(newer("0.3.0", "0.3.0-preview.99"));
  assert(!newer("0.3.0-preview.99", "0.3.0", "preview"));
  assert(!newer("0.4.0-preview.1", "0.3.0"));
  assert(!newer("0.3.0", "0.4.0-preview.1"));
  assert(!newer("0.4.0-preview.01", "0.3.0", "preview"));
});

test("preview checks include finals, exclude drafts and ignore response order", async () => {
  const name = "9.0.0-preview.10";
  const list = [
    { ...release("10.0.0"), draft: true },
    { ...release("11.0.0"), prerelease: true },
    release("8.9.1"),
    release(name),
    release("9.0.0-preview.2"),
  ];
  const app = await check(list, "preview");
  assert.equal(app.latest, name);
  assert.deepEqual(app.asset, { url: assetURL(name), size: 500, sha256: hash });
  assert.deepEqual(app.dmg, { url: dmgURL(name), size: 500, sha256: hash });
  list.push(release("9.0.0"));
  assert.equal((await check(list, "preview")).latest, "9.0.0");
  assert.match((await check([], "preview")).status, /No public/);
  assert(!(await check(release(name))).available);
  await assert.rejects(check([], "nightly"), /channel/);
});

test("only exact GitHub asset URLs and complete metadata can enable downloads", async () => {
  const name = "9.0.0";
  const base = "https://github.com/keananwongso/onsen-code/releases/download/v9.0.0/onsen-code-9.0.0-mac-";
  assert.equal(assetURL(name, "arm64"), base + "arm64.zip");
  assert.equal(dmgURL(name, "x64"), base + "x64-demo-unsigned.dmg");
  assert.equal(assetURL("../v9.0.0"), null);
  assert.equal(dmgURL(name, "x64/../../"), null);
  for (const change of [
    { browser_download_url: "https://example.com/update.zip" },
    { name: "other.zip" },
    { state: "starter" },
    { size: -1 },
    { digest: null },
    { digest: "sha256:abc" },
  ]) {
    const data = release(name);
    for (const asset of data.assets) Object.assign(asset, change);
    const app = await check(data);
    assert.equal(app.available, true);
    assert.equal(app.asset, null);
    assert.equal(app.dmg, null);
  }
  const old = await check(release("0.0.1"));
  assert.equal(old.asset, null);
  assert.equal(old.dmg, null);
});
