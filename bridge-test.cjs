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
        async files(folder, query) {
          return folder === "/tmp/sample" && query === "pon" ? ["pond.txt", "pond notes.md"] : [];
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
        async pick(folder) {
          if (folder !== "/tmp/another") throw Error("Unexpected project");
          if (window.cancelPick) return;
          return { folder, recentFolders: [folder, "/tmp/sample"] };
        },
        async connect(profile) {
          if (window.cancelPick) return;
          calls.push(profile);
          return {
            folder: "/tmp/sample",
            plan: "Fixture",
            recentFolders: ["/tmp/sample", "/tmp/another"],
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
                tiers: ["default", "priority"],
                currentTier: "default",
                accessLabel: "Standard",
              },
              {
                model: "b",
                displayName: "Test B",
                supportedReasoningEfforts: [],
              },
              {
                model: "legacy",
                displayName: "Older model",
                legacy: true,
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
    assert.match(await p.innerText("#modelButton"), /Test A Extra High/);
    await p.click("#modelButton");
    assert.equal(await p.locator(".modelTraits button").count(), 2);
    assert.equal(await p.locator(".modelRow").count(), 2);
    await p.click("#modelButton");
    assert(!(await p.isVisible("#choices")));
    await p.click("#modelButton");
    await p.getByText("Show more", { exact: true }).click();
    assert.equal(await p.locator(".modelRow").count(), 3);
    await p.getByRole("button", { name: "Favorite Older model" }).click();
    await p.keyboard.press("Escape");
    await p.click("#modelButton");
    await p.click('[aria-label="Favorites"]');
    assert.equal(await p.locator(".modelRow").count(), 1);
    await p.getByRole("button", { name: "Unfavorite Older model" }).click();
    await p.click('.providerRail [aria-label="Codex"]');
    await p.fill(".modelSearch input", "Older");
    assert.equal(await p.locator(".modelRow").count(), 1);
    await p.fill(".modelSearch input", "Test B");
    await p.keyboard.press("Enter");
    assert.equal(await p.inputValue("#model"), "b");
    assert.equal(await p.inputValue("#effort"), "");
    assert(!(await p.isVisible("#choices")));
    await p.click("#modelButton");
    assert.equal(await p.locator(".tierSwitch").count(), 0);
    await p.keyboard.press("Control+1");
    assert.equal(await p.inputValue("#model"), "a");
    await p.click(".tierSwitch button:last-child");
    assert.match(await p.getAttribute("#modelButton", "title"), /Fast/);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowUp");
    await p.keyboard.press("Enter");
    assert.equal(await p.inputValue("#effort"), "low");
    await p.click("#modelButton");
    await p.click(".modelFooter > button");
    await p.waitForSelector("dialog[open]");
    assert.match(await p.innerText("dialog"), /No pending/);
    await p.keyboard.press("Escape");
    await p.click("#connections");
    assert(await p.locator("dialog select").isDisabled());
    await p.keyboard.press("Escape");
    await p.fill("textarea", "/approv");
    await p.keyboard.press("Enter");
    await p.waitForSelector("dialog[open]");
    assert.match(await p.innerText("dialog"), /No pending/);
    await p.keyboard.press("Escape");
    await p.click("#split");
    await p.fill("#second textarea", "Read @pon");
    await p.waitForSelector("#suggestions2 [role=option]");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Tab");
    assert.equal(await p.inputValue("#second textarea"), 'Read @"pond notes.md" ');
    await p.fill("#second textarea", "/model");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".modelRow");
    await p.keyboard.press("Control+2");
    assert.equal(await p.inputValue("#model2"), "b");
    assert.equal(await p.inputValue("#model"), "a");
    await p.click("#unsplit");
    await p.setInputFiles("#uploads", ["shots/thread.png", "shots/review.png"]);
    await p.fill("textarea", "First");
    await p.keyboard.press("Enter");
    await p.fill("textarea", "Next draft");
    await p.waitForFunction(() => calls.length === 3);
    assert.equal(await p.evaluate(() => calls[2].payload.tier), "priority");
    assert.equal(await p.evaluate(() => calls[2].payload.effort), "low");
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
      event("text", { id: "reply", text: "## Summary\n- **Files** and `code`\n- <img src=x onerror=alert(1)> ![x](https://example.com)" });
      event("tool", {id:"tool1",title:"Project search",info:"Sample",status:"running"});
      event("phase", "Project search");
    });
    assert.equal(await p.textContent(".phase"), "Project search");
    assert.equal(await p.locator(".answer h2, .answer strong, .answer code").count(), 3);
    assert.equal(await p.locator(".answer img").count(), 0);
    assert(await p.locator(".progress").evaluate(e => e.getAnimations({subtree:true}).length > 0));
    await p.emulateMedia({reducedMotion:"reduce"});
    assert.equal(await p.locator(".progress").evaluate(e => e.getAnimations({subtree:true}).length), 0);
    await p.evaluate(() => {
      const {payload} = calls[2];
      const event = (type, value) => emit({ id: payload.id, type, value });
      event("tool", {id:"tool1",title:"Project search",info:"Sample",status:"completed"});
      event("approval", {key:"permission",detail:"Test request",canApprove:false});
    });
    await p.click("#status .approvals");
    assert.equal(await p.locator(".permission:focus").count(), 1);
    assert(!(await p.isVisible(".permission .primary")));
    assert.equal(await p.locator(".progress").count(), 0);
    await p.evaluate(() => {
      const {payload} = calls[2];
      const event = (type, value) => emit({ id: payload.id, type, value });
      event("resolved", "permission");
      event("end", { status: "completed" });
      event("reconnecting", payload.messageId);
      calls[3].reject(Error("Late disconnect"));
    });
    assert.equal(await p.locator(".progress, .permission").count(), 0);
    assert.equal(await p.locator(".activity").count(), 1);
    assert.equal(await p.textContent(".activity small"), "completed");
    assert.equal(await p.locator("[data-id]").count(), 1);
    assert.equal(await p.locator(".photos img").count(), 2);
    assert.equal(await p.inputValue("textarea"), "Next draft");
    assert.equal(await p.textContent(".delivery"), "Sent");
    const saved = p.locator('#projects button[title="/tmp/another"]');
    await p.evaluate(() => { window.cancelPick = true; });
    await saved.click();
    assert.equal(await p.inputValue("textarea"), "Next draft");
    assert.equal(await p.textContent("#crumb"), "sample");
    await p.evaluate(() => { window.cancelPick = false; });
    await saved.click();
    await p.waitForSelector('#crumb:has-text("another")');
    assert.equal(await saved.count(), 1);
    assert.equal(await p.inputValue("textarea"), "");
    await p.click('#projects button[title="/tmp/sample"]');
    assert.equal(await p.inputValue("textarea"), "Next draft");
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
