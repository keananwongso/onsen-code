const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      colorScheme: "dark",
      viewport: { width: 1380, height: 900 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:4385/");
    require("node:fs").mkdirSync("shots", { recursive: true });
    const shot = async (name) => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: "shots/" + name + ".png" });
    };
    await shot("thread");
    await page.click(".card button:nth-child(2)");
    await shot("review");
    assert(
      await page.evaluate(() =>
        [...document.querySelectorAll("#patch summary")].every(
          (row) =>
            row.clientHeight < 68 && row.scrollWidth <= row.clientWidth + 1,
        ),
      ),
      "Diff headings should fit the pane",
    );
    await page.waitForTimeout(740);
    await page.keyboard.press("Escape");
    await page.click(".activity button");
    await page.waitForTimeout(300);
    assert.equal(
      await page.getAttribute(".activity button", "aria-expanded"),
      "true",
    );
    await page.click("#hide");
    await page.waitForTimeout(300);
    await page.click("#show");
    await page.waitForTimeout(300);
    await page.fill("textarea", "Run the tests");
    await page
      .getByText("Refactor navigation", { exact: true })
      .first()
      .click();
    await page.click("nav .tree button:last-child");
    assert.equal(await page.inputValue("textarea"), "Run the tests");
    await page.evaluate(() => {
      window.framesMs = [];
      let last = 0;
      function frame(t) {
        if (last) framesMs.push(t - last);
        last = t;
        if (framesMs.length < 130) requestAnimationFrame(frame);
      }
      document.querySelector("textarea").addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const start = performance.now();
          requestAnimationFrame(
            () => (window.inputMs = performance.now() - start),
          );
        }
      });
      requestAnimationFrame(frame);
    });
    await page.keyboard.press("Enter");
    await page.waitForSelector(".permission");
    await shot("approval");
    console.log(
      await page.evaluate(() => ({
        inputToNextFrameMs: inputMs,
        p95FrameIntervalMs: framesMs.sort((a, b) => a - b)[
          Math.floor(framesMs.length * 0.95)
        ],
        samples: framesMs.length,
      })),
    );
    await page.click(".permission .primary");
    await page.mouse.move(750, 350);
    await page.mouse.wheel(0, -700);
    await page.waitForTimeout(400);
    const y = await page
      .locator("main:first-of-type section")
      .evaluate((e) => e.scrollTop);
    await page.waitForSelector("#status:not(.busy)");
    assert.equal(
      await page
        .locator("main:first-of-type section")
        .evaluate((e) => e.scrollTop),
      y,
    );
    await page.click("#jump");
    await page.keyboard.press("Control+k");
    await page.fill("dialog input", "weekly");
    await page.keyboard.press("Enter");
    assert.equal(await page.textContent("#title"), "Weekly digest layout");
    await page.click("#new");
    await page.fill("textarea", "test");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(740);
    await page.keyboard.press("Escape");
    assert.match(await page.textContent("#status"), /Stopped/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click("#show");
    await page.getByText("Search empty state", { exact: true }).first().click();
    await shot("mobile");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
