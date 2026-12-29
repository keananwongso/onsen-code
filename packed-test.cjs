const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  http = require("node:http"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  const server = http.createServer((req, res) => {
    res.setHeader("content-type", "text/html");
    res.end(fs.readFileSync(__dirname + "/onsen-code-demo.html"));
  });
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const p = await browser.newPage();
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto("http://127.0.0.1:" + server.address().port);
    assert.equal(await p.title(), require("./package.json").productName);
    assert.equal(await p.textContent("#rail header strong"), require("./package.json").productName);
    await p.click("#split", { timeout: 5500 });
    assert.equal(await p.textContent("#title"), "Search empty state");
    assert(await p.isVisible("#second"));
    console.log("Standalone HTML loaded over loopback and opened both panes");
  } finally {
    server.close();
    await browser.close();
  }
})();
