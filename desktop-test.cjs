const { _electron } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const profile = require("node:fs").mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "onsen-desktop-"),
  );
  require("node:fs").writeFileSync(
    require("node:path").join(profile, "recent-projects.json"),
    JSON.stringify([{folder: profile + "/moved", profile: "standard"}]),
  );
  const app = await _electron.launch({
    args: [
      ...(process.platform === "linux" ? ["--ozone-platform=headless"] : []),
      "--user-data-dir=" + profile,
      ".",
    ],
    chromiumSandbox: true,
    timeout: 18000,
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(5000);
    await page.waitForSelector("#connect", { timeout: 15000 });
    assert.equal(await page.locator(".card, nav button, #projects button").count(), 0);
    assert(!(await page.isVisible("textarea")));
    await page.waitForSelector("#recents button");
    assert.equal(await page.inputValue("#startProfile"), "standard");
    await page.click("#recents button:first-child");
    await page.waitForSelector('#options:has-text("moved or is unavailable")');
    await page.keyboard.press("Escape");
    await page.getByRole("button", {name:"Forget moved"}).click();
    await page.waitForSelector("#recents", {state:"hidden"});
    await page.reload();
    await page.waitForSelector("#connect");
    assert.deepEqual(await page.evaluate(() => window.onsenCode.recentProjects()), []);
    await assert.rejects(page.evaluate(() => window.onsenCode.connect("standard", "/")), /Finder/);
    await page.setViewportSize({ width: 620, height: 520 });
    await page.locator("#startProfile").evaluate((select) => {
      const ctx = document.createElement("canvas").getContext("2d");
      for (const size of [14, 17]) {
        document.documentElement.style.setProperty("--ui-size", size + "px");
        ctx.font = getComputedStyle(select).font;
        for (const option of select.options)
          if (ctx.measureText(option.text).width + 50 > select.clientWidth)
            throw Error("Clipped Codex profile: " + option.text);
      }
      document.documentElement.style.setProperty("--ui-size", "14px");
    });
    await page.setViewportSize({ width: 1320, height: 860 });
    await page.keyboard.press("Meta+n");
    assert.equal(await page.locator("nav button").count(), 0);
    await page.click("#tryDemo");
    await page.waitForSelector(".card");
    await page.setViewportSize({ width: 1320, height: 860 });
    await page.waitForTimeout(350);
    console.log(
      "viewport",
      await page.evaluate(() => [
        innerWidth,
        innerHeight,
        document.body.className,
      ]),
    );
    if (await page.isVisible("#show")) await page.click("#show");
    assert(await page.isVisible("#updates"));
    if (process.platform === "darwin") {
      assert(
        await app.evaluate(({ Menu }) =>
          Menu.getApplicationMenu().items[0].submenu.items.some(
            (item) => item.label === "Check for Updates…",
          ),
        ),
      );
    }
    await page.click("#account");
    assert.equal(await page.locator("dialog").getByText("Connect local Codex").count(), 1);
    await page.keyboard.press("Escape");
    await page.fill("textarea", "Parent draft");
    await page.click(".threadLink");
    await page.fill("#second textarea", "Child draft");
    await page.click("#threads");
    await page.fill("#threadSearch", "Refactor");
    await page.keyboard.press("Enter");
    assert.equal(await page.textContent("#other"), "Refactor navigation");
    assert.equal(await page.inputValue("#second textarea"), "");
    await page.click(".threadLink");
    assert.equal(await page.inputValue("#second textarea"), "Child draft");
    assert.equal(await page.inputValue("textarea"), "Parent draft");
    await page.click("nav .child");
    await page.click("#second .threadLink");
    assert.equal(await page.locator("main section article").count(), 2);
    assert.equal(await page.inputValue("textarea"), "Child draft");
    await page.click("nav .tree button:last-child");
    await page.fill("#second textarea", "Check accessibility");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#second .permission");
    await page.click("#threads");
    assert.match(await page.innerText("#threadRows"), /Needs attention/);
    await page.keyboard.press("Escape");
    await page.click("#second .permission button:first-child");
    assert(await page.locator("#second textarea:focus").count());
    assert.match(await page.textContent("#status2"), /Declined/);
    assert.match(await page.textContent("#status"), /Completed/);
    console.log("Electron demo, preload, parallel pane and decline passed");
  } finally {
    await app.close();
  }
})();
