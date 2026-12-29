const { spawn } = require("node:child_process");
const { createInterface } = require("node:readline");
// Discover only on an explicit local request. Never forward raw JSON, URLs, schemas,
// resource metadata, arbitrary error bodies, headers or tool results to Electron.
function inventory(env) {
  return new Promise((resolve, reject) => {
    const child = spawn("codex", ["app-server"], {
      cwd: env.CODEX_HOME,
      env,
      stdio: ["pipe", "pipe", "ignore"],
    });
    const rows = [],
      seen = new Set();
    let done = false;
    function finish(error) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      if (error) reject(Error(error));
      else resolve(rows);
    }
    const timer = setTimeout(
      () => finish("Codex discovery timed out. Check your MCP configuration."),
      45000,
    );
    child.once("error", () => finish("Install Codex CLI and check your PATH."));
    child.once("exit", () =>
      finish("Codex stopped before discovery completed."),
    );
    child.stdin.on("error", () => finish("Codex input closed."));
    const send = (msg) => child.stdin.write(JSON.stringify(msg) + "\n");
    let id = 1;
    send({
      id,
      method: "initialize",
      params: {
        clientInfo: { name: "onsen_code_local", title: "Onsen Code", version: "0.2.0" },
      },
    });
    function list(cursor) {
      send({
        id: ++id,
        method: "mcpServerStatus/list",
        params: { detail: "toolsAndAuthOnly", limit: 50, cursor },
      });
    }
    createInterface({ input: child.stdout }).on("line", (line) => {
      if (done) return;
      try {
        const msg = JSON.parse(line);
        if (msg.method) {
          if (msg.id !== undefined)
            send({
              id: msg.id,
              error: { code: -32601, message: "Unavailable in discovery" },
            });
          return;
        }
        if (msg.id !== id) return;
        if (msg.error)
          return finish(
            "Codex rejected discovery. Check your CLI version and server configuration.",
          );
        if (id === 1) {
          send({ method: "initialized" });
          list(null);
          return;
        }
        const { data, nextCursor } = msg.result;
        for (const item of data)
          rows.push({
            name: item.name,
            state: item.runtimeStatus || null,
            auth: item.authStatus || "unknown",
            tools: Object.keys(item.tools || {}),
            failed: !!item.toolsError,
          });
        if (!nextCursor) return finish();
        if (seen.has(nextCursor) || seen.size > 99)
          return finish("Incomplete discovery");
        seen.add(nextCursor);
        list(nextCursor);
      } catch {
        finish("Unexpected Codex discovery response.");
      }
    });
  });
}
module.exports = { inventory };
