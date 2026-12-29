const { _electron } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const app = await _electron.launch({
    args: ["--ozone-platform=headless", "."],
    chromiumSandbox: true,
    timeout: 18000,
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(5000);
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
    await page.click("#account");
    assert.equal(await page.getByText("Connect local Codex").count(), 1);
    await page.keyboard.press("Escape");
    await page.click("#split");
    await page.fill("#second textarea", "Check accessibility");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#second .permission");
    await page.click("#second .permission button:first-child");
    assert.match(await page.textContent("#status2"), /Declined/);
    assert.match(await page.textContent("#status"), /Completed/);
    console.log("Electron demo, preload, parallel pane and decline passed");
  } finally {
    await app.close();
  }
})();
