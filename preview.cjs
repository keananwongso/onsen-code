const http = require("node:http"),
  fs = require("node:fs");
http
  .createServer((req, res) => {
    const path = req.url === "/" ? "index.html" : req.url.slice(1);
    if (path === "node_modules/markdown-it/dist/browser/markdown-it.umd.min.js") {
      res.setHeader("Content-Type", "text/javascript");
      return res.end(fs.readFileSync(__dirname + "/" + path));
    }
    if (
      ![
        "index.html",
        "style.css",
        "icons.js",
        "app.js",
        "outbox.js",
        "appearance.js",
        "controls.js",
      ].includes(path)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      path.endsWith(".js")
        ? "text/javascript"
        : path.endsWith(".css")
          ? "text/css"
          : "text/html",
    );
    res.end(fs.readFileSync(__dirname + "/ui/" + path));
  })
  .listen(4385, "127.0.0.1", () =>
    console.log("Demo only http://127.0.0.1:4385"),
  );
