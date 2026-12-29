const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({ viewport: { width: 1320, height: 820 } });
    await p.goto("http://127.0.0.1:4385/");
    await p.evaluate(() => {
      for (let i = 0; i < 800; i++) thread("atlas-web", "History " + i);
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
    await p.waitForTimeout(500);
    const metrics = [];
    for (let i = 0; i < 5; i++) {
      await p.fill("main:first-of-type textarea", "Case " + i);
      await p.evaluate(() => {
        const handler = (event) => {
          if (event.key !== "Enter") return;
          window.result = null;
          const start = window.keyStart;
          queueMicrotask(() => {
            const cost = performance.now() - start;
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                window.result = {
                  handler: cost,
                  twoFrames: performance.now() - start,
                  bottom:
                    view.scrollHeight - view.clientHeight - view.scrollTop,
                  rows: document.querySelectorAll("[data-id]").length,
                };
              }),
            );
          });
        };
        document.addEventListener(
          "keydown",
          () => {
            window.keyStart = performance.now();
          },
          { capture: true, once: true },
        );
        document.addEventListener("keydown", handler, { once: true });
      });
      await p.keyboard.press("Enter");
      await p.waitForFunction(() => window.result);
      const sample = await p.evaluate(() => result);
      console.log(sample);
      assert.equal(sample.rows, i + 1);
      assert(sample.bottom < 5);
      metrics.push(sample);
      await p.waitForSelector('#status.busy:has-text("Working")', {
        timeout: 5000,
      });
      await p.keyboard.press("Escape");
      assert.match(await p.textContent("#status"), /Stopped/);
    }
    for (const key of ["handler", "twoFrames"])
      console.log(
        "median " + key,
        metrics.map((x) => x[key]).sort((a, b) => a - b)[2],
      );
  } finally {
    await b.close();
  }
})();
