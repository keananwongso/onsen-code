const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1300, height: 780 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    const go = async () => {
      await page.goto("http://127.0.0.1:4385/");
      await page.waitForSelector(".card");
    };
    const stage = process.argv[2] || "candidate";
    fs.mkdirSync("audit", { recursive: true });
    const shot = async (key) => {
      await page.waitForTimeout(280);
      await page.screenshot({ path: "audit/" + stage + "-" + key + ".png" });
    };
    await go();
    await page.setInputFiles("#uploads", [
      "shots/thread.png",
      "shots/review.png",
    ]);
    await page.fill("main:first-of-type textarea", "Left only");
    await page.click("#images button:first-child");
    const removed = await page.evaluate(() => ({
      sends: document.querySelectorAll("[data-id]").length,
      draft: box.value,
      remaining: current.images.length,
    }));
    console.log("remove", removed);
    await go();
    await page.setInputFiles("#uploads", "shots/thread.png");
    await page.click("#split");
    await page.click("nav .child");
    await shot("swap");
    const swapped = await page.evaluate(() => ({
      visible: document.querySelectorAll("#second .thumb").length,
      stored: second.images.length,
    }));
    console.log("after swap", swapped);
    assert.deepEqual(swapped, { visible: 1, stored: 1 });
    assert.equal(await page.locator("#images img").count(), 0);
    await page.click("#model2Button");
    await page.locator("#choices button").nth(1).click();
    await page.click("#effort2Button");
    await page.locator("#choices button").filter({ hasText: "High" }).click();
    await page.setInputFiles("#uploads", "shots/review.png");
    await page.fill("main:first-of-type textarea", "Keep me here");
    await page.fill("#second textarea", "Right only");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#second [data-id]");
    console.log(
      "right send",
      await page.evaluate(() => ({
        images: document.querySelectorAll("#second .photos img").length,
        title: second.title,
      })),
    );
    const routing = await page.evaluate(() => {
      const row = Array.from(outbox.rows.values())[0];
      return {
        right: row.payload.id === second.id,
        filename: row.payload.images[0].name,
        other: current.images[0].name,
        draft: box.value,
        model: row.payload.model,
        effort: row.payload.effort,
      };
    });
    assert.deepEqual(routing, {
      right: true,
      filename: "thread.png",
      other: "review.png",
      draft: "Keep me here",
      model: "gpt-5-mini",
      effort: "high",
    });
    await page.waitForSelector("#second .permission");
    await page.click("#second .permission button:first-child");
    await page.click("#unsplit");
    await page.click("#crumb");
    assert.equal(await page.textContent("#title"), "Search empty state");
    await go();
    await page.setViewportSize({ width: 970, height: 760 });
    await page.click("#split");
    await shot("narrow");
    const widths = await page.evaluate(() =>
      [...document.querySelectorAll("main")].map((m) => m.clientWidth),
    );
    assert(Math.min(...widths) > 420);
    await page.focus("#divider");
    await page.keyboard.press("ArrowRight");
    assert(
      (await page.evaluate(() => document.querySelector("main").clientWidth)) >
        widths[0],
    );
    await page.setViewportSize({ width: 360, height: 720 });
    await page.waitForTimeout(300);
    await page.setInputFiles("#uploads", [
      "shots/thread.png",
      "shots/review.png",
    ]);
    await page.fill("main:first-of-type textarea", "Review both layouts");
    await shot("phone");
    assert.equal(await page.locator("#images img").count(), 2);
    assert(
      await page.evaluate(
        () => box.form.scrollWidth <= box.form.clientWidth + 1,
      ),
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.click("#show");
    assert.equal(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector("aside")).transitionDuration,
      ),
      "0s",
    );
    await page.click("#hide");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1320, height: 820 });
    await go();
    await page.evaluate(() => {
      for (let i = 0; i < 800; i++) {
        const h = thread("atlas-web", "History " + i);
        h.log.append(el("div", "answer", "Earlier note " + i));
      }
      for (let i = 0; i < 350; i++) {
        current.log.append(
          el("div", "user", "Question " + i),
          el(
            "div",
            "answer",
            "I reviewed the component and verified keyboard focus in this case.",
          ),
        );
      }
      current.bottom = true;
      update(current);
      view.scrollTop = view.scrollHeight;
    });
    await page.waitForTimeout(300);
    const perf = await page.evaluate(async () => {
      box.value = "Run tests";
      box.oninput();
      const start = performance.now();
      box.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
      const handler = performance.now() - start;
      await new Promise((r) => requestAnimationFrame(r));
      return {
        handlerMs: handler,
        frameMs: performance.now() - start,
        rows: document.querySelectorAll("nav button").length,
        draft: box.value,
        ack: document.querySelector(".delivery")?.dataset.state,
      };
    });
    console.log("800 threads + 350 exchanges", perf);
    await shot("long");
    await page.waitForSelector(".permission");
    await page.click(".permission button:first-child");
    assert.deepEqual(errors, []);
    if (stage !== "baseline") {
      assert.equal(removed.sends, 0);
      assert.equal(removed.remaining, 1);
      assert.equal(removed.draft, "Left only");
      assert(perf.rows < 150);
      assert.equal(perf.ack, "Sending");
    }
  } finally {
    await browser.close();
  }
})();
