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
      window.onsenCode = {
        events() {},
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
    await p.click("#connections");
    await p.selectOption("dialog select", "standard");
    await p.getByText("Check servers", { exact: true }).click();
    await p.click("dialog summary");
    assert.match(
      await p.innerText("dialog details"),
      /CODEX_HOME="\$HOME\/.codex" codex mcp login test-service/,
    );
    await p.keyboard.press("Escape");
    await p.click("#account");
    await p.getByText("Connect local Codex", { exact: true }).click();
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
    console.log(
      "Desktop bridge fixture passed profile selection, login hint, effort filtering and session lock",
    );
  } finally {
    await browser.close();
  }
})();
