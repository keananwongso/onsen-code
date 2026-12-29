// Exercise the renderer's desktop path with synthetic IPC responses only.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(8000);
    await p.addInitScript(() => {
      window.calls = [];
      window.updateChecks = 0;
      window.onsenCode = {
        onUpdates(fn) {
          window.menuCheck = fn;
        },
        async checkUpdates() {
          window.updateChecks++;
          return [
            {
              id: "app",
              installed: "0.2.0",
              latest: "0.3.0",
              status: "Update available",
              available: true,
            },
            {
              id: "codex",
              installed: "0.1.0",
              latest: "0.2.0",
              status: "Update available",
              available: true,
            },
            { id: "t3", installed: "0.1.18", latest: "0.1.19", available: true, status: "New upstream release" },
          ];
        },
        async openRelease(id) {
          window.opened = id;
        },
        events(listener) {
          window.emit = listener;
        },
        send(payload) {
          return new Promise((resolve, reject) =>
            calls.push({ payload, resolve, reject }),
          );
        },
        async discover(profile) {
          calls.push(profile);
          return [
            {
              name: "test-service",
              tools: [],
              state: null,
              auth: "notLoggedIn",
            },
          ];
        },
        async connect(profile) {
          if (window.cancelPick) return;
          calls.push(profile);
          return {
            folder: "/tmp/sample",
            plan: "Fixture",
            models: [
              {
                model: "a",
                displayName: "Test A",
                isDefault: true,
                supportedReasoningEfforts: [
                  { reasoningEffort: "low" },
                  { reasoningEffort: "xhigh" },
                ],
                defaultReasoningEffort: "xhigh",
              },
              {
                model: "b",
                displayName: "Test B",
                supportedReasoningEfforts: [],
              },
            ],
          };
        },
      };
    });
    await p.goto("http://127.0.0.1:4385/");
    assert.equal(await p.evaluate(() => updateChecks), 0);
    await p.click("#updates");
    await p.waitForSelector("#updates.available");
    assert.equal(
      await p.getAttribute("#updates", "title"),
      "New releases · Onsen Code, Codex CLI, T3 Code server",
    );
    await p.click(".updatePanel button.available:first-child");
    assert.equal(await p.evaluate(() => window.opened), "app");
    await p.getByText("T3 Code server", { exact: true }).click();
    assert.equal(await p.evaluate(() => window.opened), "t3");
    await p.check(".updatePanel input");
    await p.reload();
    await p.waitForSelector("#updates.available");
    assert.equal(await p.evaluate(() => updateChecks), 1);
    await p.evaluate(() => window.menuCheck());
    assert.equal(await p.evaluate(() => updateChecks), 2);
    await p.keyboard.press("Escape");
    console.log(
      "Update badge, manual checks, opt-in reload and release routing passed",
    );
    await p.click("#connections");
    await p.selectOption("dialog select", "standard");
    await p.getByText("Check servers", { exact: true }).click();
    await p.click("dialog summary");
    assert.match(
      await p.innerText("dialog details"),
      /CODEX_HOME="\$HOME\/.codex" codex mcp login test-service/,
    );
    await p.keyboard.press("Escape");
    assert.equal(await p.inputValue("#startProfile"), "standard");
    await p.evaluate(() => { window.cancelPick = true; });
    await p.click("#connect");
    await p.waitForSelector("dialog", { state: "hidden" });
    assert(await p.isVisible("#welcome"));
    assert.equal(await p.locator("#projects button, nav button").count(), 0);
    await p.evaluate(() => { window.cancelPick = false; });
    await p.click("#connect");
    await p.waitForSelector('#account:has-text("Fixture")');
    assert.deepEqual(await p.evaluate(() => calls), ["standard", "standard"]);
    assert.equal(await p.inputValue("#effort"), "xhigh");
    await p.click("#effortButton");
    assert.equal(await p.locator("#choices button").count(), 2);
    await p.keyboard.press("Escape");
    await p.click("#modelButton");
    await p
      .getByText("Test B", { exact: true })
      .filter({ visible: true })
      .click();
    assert(!(await p.isVisible("#effortButton")));
    await p.click("#connections");
    assert(await p.locator("dialog select").isDisabled());
    await p.keyboard.press("Escape");
    await p.setInputFiles("#uploads", ["shots/thread.png", "shots/review.png"]);
    await p.fill("textarea", "First");
    await p.keyboard.press("Enter");
    await p.fill("textarea", "Next draft");
    await p.waitForFunction(() => calls.length === 3);
    await p.evaluate(() => {
      const { payload, reject } = calls[2];
      emit({ id: payload.id, type: "reconnecting", value: payload.messageId });
      reject(Error("Connection lost"));
    });
    await p.click(".delivery button");
    await p.waitForFunction(() => calls.length === 4);
    await p.evaluate(() => {
      const { payload } = calls[2];
      if (JSON.stringify(payload) !== JSON.stringify(calls[3].payload))
        throw Error("Retry changed the payload");
      const event = (type, value) => emit({ id: payload.id, type, value });
      event("ack", payload.messageId);
      event("text", { id: "reply", text: "Streaming" });
      event("end", { status: "completed" });
      event("reconnecting", payload.messageId);
      calls[3].reject(Error("Late disconnect"));
    });
    assert.equal(await p.locator("[data-id]").count(), 1);
    assert.equal(await p.locator(".photos img").count(), 2);
    assert.equal(await p.inputValue("textarea"), "Next draft");
    assert.equal(await p.textContent(".delivery"), "Sent");
    assert.match(await p.textContent("#status"), /completed/);
    console.log(
      "Interrupted two-image retry, late disconnect and draft retention passed",
    );
    console.log(
      "Desktop bridge fixture passed profile selection, login hint, effort filtering and session lock",
    );
  } finally {
    await browser.close();
  }
})();
