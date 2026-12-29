const fs = require("node:fs"),
  crypto = require("node:crypto");
const read = (name) => fs.readFileSync("ui/" + name, "utf8");
const hashes = [];
let html = read("index.html")
  .replace(
    '<link rel="stylesheet" href="style.css">',
    () => "<style>" + read("style.css") + "</style>",
  )
  .replace(/<script src="([\w.\/-]+)"><\/script>/g, (_, name) => {
    const js = read(name).replace(/\r\n/g, "\n");
    hashes.push(
      "'sha256-" +
        crypto.createHash("sha256").update(js).digest("base64") +
        "'",
    );
    return "<script>" + js + "</script>";
  })
  .replace("script-src 'self'", "script-src " + hashes.join(" "));
html +=
  "\n<!--\n" +
  fs.readFileSync("T3-LICENSE") +
  "\n" +
  fs.readFileSync("node_modules/markdown-it/LICENSE") + "\n" +
  read("LUCIDE-LICENSE") +
  "\n-->";
fs.writeFileSync("onsen-code-demo.html", html);
