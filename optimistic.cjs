const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
      colorScheme: "dark",
      viewport: { width: 1512, height: 946 },
    });
    page.setDefaultTimeout(11000);
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto("http://127.0.0.1:4385/");
    const shot = async (name) =>
      page.screenshot({ path: "shots/" + name + ".png" });
    await page.click("#account");
    await page.getByText("Fail next send (demo)").click();
    await page.setInputFiles("#uploads", [
      "shots/thread.png",
      "shots/review.png",
    ]);
    await page.fill(
      "main:first-of-type textarea",
      "Compare these two screenshots and run the search tests.",
    );
    await page.evaluate(() => {
      document.addEventListener(
        "keydown",
        (e) => {
          if (e.key !== "Enter") return;
          const start = performance.now();
          requestAnimationFrame(
            () =>
              (window.result = {
                ms: performance.now() - start,
                images: document.querySelectorAll(".photos img").length,
                body: document.querySelector("textarea").value,
                status: document.querySelector(".delivery")?.textContent,
              }),
          );
        },
        true,
      );
    });
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.result);
    const r = await page.evaluate(() => result);
    console.log(r);
    assert.equal(r.images, 2);
    assert.equal(r.status, "Uploading");
    assert.equal(r.body, "");
    await page.waitForTimeout(260);
    await shot("optimistic");
    await page.waitForSelector("[data-state=Failed]");
    await shot("retry");
    const id = await page.getAttribute("[data-id]", "data-id");
    // Release both delayed fixture receipts together. A wall-clock sleep cannot
    // guarantee overlap when the browser is busy resizing or taking screenshots.
    await page.evaluate(() => {
      const original = outbox.deliver.bind(outbox);
      const gate = new Promise((resolve) => (window.releaseReceipts = resolve));
      window.readyReceipts = 0;
      outbox.deliver = async (...args) => {
        const receipt = await original(...args);
        window.readyReceipts++;
        await gate;
        return receipt;
      };
    });
    await page.click(".delivery button");
    await page.click("#split");
    await page.waitForTimeout(350);
    const bar = await page.locator("#divider").boundingBox();
    await page.mouse.move(bar.x + 3, bar.y + 110);
    await page.mouse.down();
    await page.mouse.move(bar.x - 60, bar.y + 110);
    await page.mouse.up();

    await page.fill("#second textarea", "Test the keyboard behavior too.");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.readyReceipts === 2);
    await page.evaluate(() => {
      window.bothActive = false;
      const listener = new MutationObserver(() => {
        if (current.stream && second.stream) {
          window.bothActive = true;
          listener.disconnect();
        }
      });
      listener.observe(document.querySelector("#shell"), {
        subtree: true,
        childList: true,
        characterData: true,
      });
      window.releaseReceipts();
    });
    await page.keyboard.insertText("Right pane draft");
    await page.keyboard.press("Alt+1");
    await page.keyboard.insertText("Left pane draft");
    await page.waitForFunction(
      () =>
        document.querySelectorAll('.delivery[data-state="Sent"]').length === 2,
    );
    await page.waitForFunction(() => window.bothActive);
    const paneState = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("main")].map((m) => ({
          text: m.querySelector("textarea").value,
          y: m.querySelector("section").scrollTop,
        })),
      );
    const before = await paneState();
    assert.deepEqual(
      before.map((p) => p.text),
      ["Left pane draft", "Right pane draft"],
    );
    await page.evaluate(
      () => (document.querySelector("section").scrollTop = 0),
    );
    await page.waitForTimeout(170);
    await shot("parallel");
    assert.equal((await paneState())[0].y, 0);
    assert(
      await page.evaluate(
        () => document.activeElement === document.querySelector("textarea"),
      ),
    );
    await page.click("#jump");

    await page.waitForFunction(
      () => document.querySelectorAll(".permission").length === 2,
    );
    assert.equal(await page.locator('[data-id="' + id + '"]').count(), 1);
    assert.equal(await page.locator(".photos img").count(), 2);
    await page.waitForTimeout(320);
    await shot("approvals");
    assert.deepEqual(
      (await paneState()).map((p) => p.text),
      ["Left pane draft", "Right pane draft"],
    );
    await page.click("#second .permission button:first-child");
    await page.click(".permission .primary");
    await page.waitForTimeout(680);
    await shot("streaming");
    await page.keyboard.press("Alt+1");
    assert(
      await page.evaluate(
        () => document.activeElement === document.querySelector("textarea"),
      ),
    );
    await page.click("nav .child");
    assert.equal(await page.textContent("#title"), "Accessibility audit");
    assert.deepEqual(
      (await paneState()).map((p) => p.text),
      ["Right pane draft", "Left pane draft"],
    );
    await page.click("#unsplit");
    await page.click('[title="Toggle subagents"]');
    assert.equal(await page.locator("nav .child").count(), 0);
  } finally {
    await browser.close();
  }
})();
