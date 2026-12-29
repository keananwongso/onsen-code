const { _electron } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const profile = require("node:fs").mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "onsen-desktop-"),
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
    await page.waitForSelector(".card", { timeout: 15000 });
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
    assert.equal(await page.getByText("Connect local Codex").count(), 1);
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
