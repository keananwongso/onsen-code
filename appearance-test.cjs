const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const p = await b.newPage({
        viewport: { width: 1340, height: 874 },
        colorScheme: "light",
      }),
      errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    p.setDefaultTimeout(6500);
    fs.mkdirSync("appearance", { recursive: true });
    const click = (s) => p.click(s),
      press = (k) => p.keyboard.press(k),
      wait = (t = 350) => p.waitForTimeout(t),
      shot = async (n) => {
        await wait();
        await p.screenshot({ path: "appearance/" + n + ".png" });
        console.log(n);
      };
    await p.goto("http://127.0.0.1:4385/");
    await shot("light");
    let frames = [],
      cdp;
    if (process.env.RECORD) {
      cdp = await p.context().newCDPSession(p);
      cdp.on("Page.screencastFrame", (f) => {
        frames.push(f);
        cdp
          .send("Page.screencastFrameAck", { sessionId: f.sessionId })
          .catch(() => {});
      });
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 87 });
      await wait(650);
    }
    await click("#settings");
    await wait(500);
    await click("[data-mode=dark]");
    await wait(600);
    for (const t of ["graphite", "orchid", "slate"]) {
      await click("[data-preset=" + t + "]");
      await wait(500);
    }
    for (const [k, v] of [
      ["chat", "Literary"],
      ["ui", "Humanist"],
      ["code", "Menlo"],
    ])
      await p.selectOption("#type-" + k, v);
    await click('[aria-label="Increase conversation size"]');
    await shot("settings");
    await wait(650);
    await press("Escape");
    await shot("dark");
    await click("#modelButton");
    await shot("model");
    await press("Escape");
    assert(await p.locator("#modelButton:focus").count());
    await press("Control+Shift+e");
    await shot("effort");
    await wait(650);
    await press("ArrowDown");
    await wait();
    await press("Enter");
    assert.equal(await p.inputValue("#effort"), "high");
    await wait(450);
    await click("#split");
    await wait(550);
    await p.focus("#second textarea");
    await press("Control+Shift+e");
    await press("Home");
    await press("Enter");
    assert.equal(await p.inputValue("#effort2"), "low");
    assert.equal(await p.inputValue("#effort"), "high");
    await shot("split");
    await wait(700);
    if (cdp) {
      await cdp.send("Page.stopScreencast");
      const dir = fs.mkdtempSync("/tmp/film-");
      fs.writeFileSync(
        dir + "/list",
        frames
          .map(({ metadata: m, data }, i) => {
            fs.writeFileSync(
              dir + "/" + i + ".jpg",
              Buffer.from(data, "base64"),
            );
            return (
              "file '" +
              i +
              ".jpg'\nduration " +
              Math.min(
                1,
                Math.max(
                  0.01,
                  (frames[i + 1]?.metadata.timestamp ?? m.timestamp + 1) -
                    m.timestamp,
                ),
              )
            );
          })
          .join("\n") +
          "\nfile '" +
          (frames.length - 1) +
          ".jpg'\n",
      );
      require("child_process").execFileSync("ffmpeg", [
        "-loglevel",
        "error",
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        dir + "/list",
        "-vf",
        "fps=24",
        "-pix_fmt",
        "yuv420p",
        "-an",
        "-movflags",
        "+faststart",
        "dist/onsen-code-0.2.0.mp4",
      ]);
    }
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        appearance.values.mode,
        appearance.values.theme,
        appearance.values.chatSize,
        appearance.values.ui,
        appearance.values.chat,
        appearance.values.code,
      ]),
      ["dark", "slate", 19, "Humanist", "Literary", "Menlo"],
    );
    await click("#review");
    await shot("diff");
    await click("#close");
    await click("#connections");
    await click("dialog summary");
    await shot("connections");
    await press("Escape");
    await press("Control+,");
    await click("[data-mode=system]");
    const color = () => p.evaluate(() => getComputedStyle(document.body).color);
    const light = await color();
    await p.emulateMedia({ colorScheme: "dark" });
    await wait();
    assert.notEqual(await color(), light);
    await p.setViewportSize({ width: 360, height: 700 });
    await shot("mobile-settings");
    assert(
      await p.evaluate(
        () =>
          document.querySelector("dialog").scrollWidth <=
          document.querySelector("dialog").clientWidth,
      ),
    );
    await press("Escape");
    await click("#modelButton");
    assert(await p.locator("#choices").evaluate((menu) => menu.scrollWidth <= menu.clientWidth));
    await shot("mobile");
    await press("Escape");
    await press("Control+Shift+i");
    await press("Escape");
    await p.evaluate(() => {
      live = true;
      models = [
        {
          model: document.querySelector("#model").value,
          supportedReasoningEfforts: [],
        },
      ];
      efforts();
    });
    await click("#modelButton");
    assert.equal(await p.locator(".modelTraits button").count(), 0);
    assert.equal(await p.inputValue("#effort"), "");
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
