const { inventory } = require("./mcp.cjs"),
  fs = require("node:fs"),
  { join } = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
if (process.argv.includes("--fixture")) {
  const lines = require("node:readline").createInterface({
    input: process.stdin,
  });
  lines.on("line", (line) => {
    const m = JSON.parse(line);
    if (m.id === undefined) return;
    const result =
      m.method === "initialize"
        ? {
            protocolVersion: m.params.protocolVersion,
            capabilities: { tools: {} },
            serverInfo: { name: "onsen-code-test", version: "1.0" },
          }
        : m.method === "tools/list"
          ? {
              tools: [
                {
                  name: "sample_lookup",
                  description: "Fixture only",
                  inputSchema: { type: "object", properties: {} },
                },
              ],
            }
          : m.method === "resources/list"
            ? { resources: [] }
            : m.method === "resources/templates/list"
              ? { resourceTemplates: [] }
              : {};
    if (m.method === "tools/call")
      fs.writeFileSync(join(process.cwd(), "unexpected-call"), "requested");
    console.log(JSON.stringify({ jsonrpc: "2.0", id: m.id, result }));
  });
} else {
  const root = fs.mkdtempSync(join(os.tmpdir(), "onsen-code-discovery-"));
  const env = { HOME: root, CODEX_HOME: root, PATH: process.env.PATH };
  fs.writeFileSync(
    join(root, "config.toml"),
    "[mcp_servers.onsen_code_test]\ncommand = " +
      JSON.stringify(process.execPath) +
      "\nargs = " +
      JSON.stringify([__filename, "--fixture"]) +
      "\ncwd = " +
      JSON.stringify(root) +
      "\n",
  );
  inventory(env).then((rows) => {
    const row = rows.find((x) => x.name === "onsen_code_test");
    console.log("Synthetic discovery", row);
    assert.deepEqual(row.tools, ["sample_lookup"]);
    assert(!fs.existsSync(join(root, "unexpected-call")));
    console.log(
      "Signed-out MCP tool discovery passed without calling any tools.",
    );
  });
}
