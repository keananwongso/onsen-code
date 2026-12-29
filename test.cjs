const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { setTimeout: wait } = require("node:timers/promises");
const { Outbox } = require("./ui/outbox.js"),
  { Harness, provider, catalog } = require("./harness.cjs");
const payload = (messageId) => ({
  messageId,
  commandId: messageId + "-cmd",
  images: ["a", "b"],
});
test("late receipt beats retry, duplicates and stale failure", async () => {
  const changes = [],
    attempts = [];
  const o = new Outbox(
    (p, set) =>
      new Promise((resolve, reject) =>
        attempts.push({ p, set, resolve, reject }),
      ),
    (r) => changes.push(r.status),
  );
  o.send(payload("A"));
  o.send(payload("A"));
  await wait(40);
  assert.equal(attempts.length, 1);
  attempts[0].set("Reconnecting");
  o.reconnect();
  await wait(40);
  assert.equal(attempts.length, 2);
  assert.strictEqual(attempts[0].p, attempts[1].p);
  attempts[0].resolve({ messageId: "A" });
  await wait(0);
  attempts[1].reject(Error("offline"));
  await wait(0);
  o.ack("A");
  assert.deepEqual(changes, ["Uploading", "Reconnecting", "Uploading", "Sent"]);
});
test("independent messages settle out of order and preserve images on retry", async () => {
  const attempts = {};
  const o = new Outbox(
    (p) =>
      new Promise(
        (resolve, reject) => (attempts[p.messageId] = { resolve, reject }),
      ),
    () => {},
  );
  o.send(payload("A"));
  o.send(payload("B"));
  await wait(40);
  attempts.B.resolve({ messageId: "B" });
  attempts.A.reject(Error("offline"));
  await wait(0);
  assert.equal(o.rows.get("A").status, "Failed");
  assert.equal(o.rows.get("B").status, "Sent");
  assert.deepEqual(o.rows.get("A").payload.images, ["a", "b"]);
  o.retry("A");
  await wait(40);
  attempts.A.resolve({ messageId: "A" });
  await wait(0);
  assert.equal(o.rows.size, 2);
  assert.equal(o.rows.get("A").status, "Sent");
});
const providerInfo = {
  driver: "codex",
  instanceId: "codex",
  status: "ready",
  enabled: true,
  auth: { type: "chatgpt", status: "authenticated" },
  models: [{ slug: "model", name: "sample" }],
};
test("auth gate rejects missing auth, keys and alternate drivers", () => {
  for (const p of [
    {},
    { ...providerInfo, auth: { type: "apiKey", status: "authenticated" } },
    { ...providerInfo, driver: "other" },
  ])
    assert.throws(() => provider({ providers: [p] }));
  assert.equal(provider({ providers: [providerInfo] }), providerInfo);
});
test("T3 projection handles partial messages, child, approval, stop and completion", async () => {
  const events = [],
    sent = [],
    h = new Harness((...args) => events.push(args));
  h.client.dispatch = async (cmd) => {
    sent.push(cmd);
  };
  const s = { id: "t", active: "m", seen: new Set() };
  h.sessions.set("t", s);
  const p = {
    runs: [
      { id: "r", rootNodeId: "root", userMessageId: "m", status: "running" },
    ],
    messages: [{ id: "a", role: "assistant", text: "hi", runId: "r" }],
    subagents: [{ id: "child", runId: "r", prompt: "check" }],
    turnItems: [
      {
        id: "approve",
        requestId: "req",
        type: "approval_request",
        prompt: "npm test",
        runId: "r",
      },
    ],
    runtimeRequests: [{ id: "req", status: "pending" }],
    checkpoints: [],
  };
  await h.apply(s, p);
  await h.apply(s, p);
  assert.equal(events.filter((e) => e[1] === "approval").length, 1);
  assert(events.some((e) => e[1] === "child"));
  assert(events.some((e) => e[1] === "text"));
  await h.decide(events.find((e) => e[1] === "approval")[2].key, true);
  await h.stop("t");
  assert.equal(sent[0].decision, "accept");
  assert.equal(sent[0].type, "runtime-request.respond");
  assert.equal(sent[1].type, "run.interrupt");
  p.runs[0].status = "failed";
  await h.apply(s, p);
  assert.equal(events.at(-1)[2].status, "failed");
});
test("only advertised model options can reach an approval-required T3 thread", async () => {
  const model = {
    slug: "sample",
    name: "Sample",
    isLegacy: true,
    capabilities: {
      optionDescriptors: [
        {
          id: "reasoningEffort",
          options: [{ id: "xhigh", label: "Extra High" }],
        },
        {
          id: "serviceTier",
          currentValue: "default",
          options: [{ id: "default" }, { id: "priority" }, { id: "unknown" }],
        },
      ],
    },
  };
  const info = { ...providerInfo, models: [model, ...providerInfo.models] };
  const [choice] = catalog(info);
  assert.equal(choice.legacy, true);
  assert.equal(choice.supportedReasoningEfforts[0].label, "Extra High");
  assert.deepEqual(choice.tiers, ["default", "priority"]);
  const commands = [],
    h = new Harness(() => {});
  h.projects.set("/demo", "project");
  h.watch = h.sync = () => {};
  h.client = {
    ws: { readyState: 1 },
    request: async () => ({ providers: [info] }),
    dispatch: async (cmd) => commands.push(cmd),
  };
  const input = {
    id: "thread",
    messageId: "m",
    commandId: "c",
    folder: "/demo",
    text: "Test",
    model: "sample",
    effort: "xhigh",
    attachments: [],
  };
  await assert.rejects(
    h.deliver({ ...input, tier: "unknown" }),
    /Service tier/,
  );
  await assert.rejects(
    h.deliver({ ...input, model: "model", effort: "", tier: "priority" }),
    /Service tier/,
  );
  await assert.rejects(
    h.deliver({ ...input, effort: "low" }),
    /Reasoning level/,
  );
  assert.equal(commands.length, 0);
  await h.deliver({ ...input, tier: "default" });
  assert.equal(commands[0].runtimeMode, "approval-required");
  assert.deepEqual(commands[0].modelSelection, commands[1].modelSelection);
  assert.deepEqual(commands[1].modelSelection.options, {
    reasoningEffort: "xhigh",
    serviceTier: "default",
  });
  await h.deliver({
    ...input,
    messageId: "m2",
    commandId: "c2",
    tier: "priority",
  });
  assert.equal(commands[2].modelSelection.options.serviceTier, "priority");
});
test("replay uses identical dispatch and persists attachments once", async () => {
  const h = new Harness(() => {}),
    commands = [];
  let uploads = 0;
  h.projects.set("/demo", "project");
  h.watch = h.sync = () => {};
  h.client = {
    ws: { readyState: 1 },
    request: async (tag) => {
      if (tag === "server.getConfig") return { providers: [providerInfo] };
      if (tag === "assets.persistChatAttachments") {
        uploads++;
        return { attachments: [{ id: "server" }] };
      }
      throw Error(tag);
    },
    dispatch: async (cmd) => {
      commands.push(cmd);
      if (commands.length === 2) throw Error("No acknowledgement");
    },
  };
  await h.deliver({
    id: "thread",
    messageId: "m",
    commandId: "c",
    folder: "/demo",
    text: "Hi",
    model: "model",
    attachments: [{}],
  });
  assert.equal(uploads, 1);
  assert.equal(commands[0].runtimeMode, "approval-required");
  assert.strictEqual(commands[1], commands[2]);
});
test("expired approval cannot be accepted after a later projection", async () => {
  const events = [],
    h = new Harness((...a) => events.push(a));
  const s = { id: "p", active: "m", seen: new Set() };
  const p = {
    runs: [{ id: "r", userMessageId: "m", status: "waiting" }],
    turnItems: [
      {
        id: "i",
        type: "approval_request",
        runId: "r",
        requestId: "k",
        prompt: "test",
      },
    ],
    messages: [],
    subagents: [],
    runtimeRequests: [{ id: "k", status: "pending" }],
  };
  await h.apply(s, p);
  const key = events.find((e) => e[1] === "approval")[2].key;
  p.runtimeRequests[0].status = "expired";
  await h.apply(s, p);
  assert(events.some((e) => e[1] === "resolved" && e[2] === key));
  await assert.rejects(() => h.decide(key, true));
});

const { checkUpdates, releasePage, newer } = require("./updates.cjs");
test("only newer stable releases produce notifications", async () => {
  assert(newer("v0.10.0", "0.9.9"));
  for (const v of ["0.10.0", "0.9.99", "1.0.0-beta.1", "latest", null])
    assert(!newer(v, "0.10.0"));
  const rows = await checkUpdates(
    false,
    async (url) =>
      Response.json(
        url.includes("github") ? { tag_name: "v9.0.0" } : { version: "1.10.0" },
      ),
    async () => "1.9.0",
  );
  assert.deepEqual(
    rows.map((r) => r.available),
    [true, true, true],
  );
  assert.equal(rows[2].id, "t3");
  assert.equal(rows[2].installed, require("./package.json").dependencies.t3);
  assert.match(rows[2].status, /upstream/);
  assert.equal(releasePage("t3"), "https://github.com/pingdotgg/t3code/releases/latest");
  assert.throws(() => releasePage("https://example.com"));
  assert.throws(() => releasePage("__proto__"));
  assert.equal(
    releasePage("app"),
    "https://github.com/keananwongso/onsen-code/releases",
  );
});
test("no releases, offline and missing providers stay distinct", async () => {
  const rows = await checkUpdates(
    false,
    async (url) => {
      if (url.includes("github")) return new Response(null, { status: 404 });
      throw Error("offline");
    },
    async () => "1.0.0",
  );
  assert.match(rows[0].status, /No public/);
  assert.match(rows[1].status, /failed/);
  const missing = await checkUpdates(
    false,
    async () => Response.json({ version: "1.0.0" }),
    async () => {
      throw Error("missing");
    },
  );
  assert.equal(missing[1].available, false);
  assert.match(missing[1].status, /unavailable/);
  const demo = await checkUpdates(true, async () =>
    Response.json({ tag_name: "v0.2.0" }),
  );
  assert.equal(demo.length, 1);
  assert.equal(demo[0].status, "Up to date");
});
test("T3 message nodes route to their own parent turn or agent", async () => {
  const events = [];
  const h = new Harness((_, type, value) => events.push([type, value]));
  const s = { id: "t", active: "m", seen: new Set() };
  const p = {
    runs: [
      { id: "r", rootNodeId: "root", userMessageId: "m", status: "completed" },
    ],
    nodes: ["root", "child"].map((parentNodeId) => ({
      id: parentNodeId + "-reply",
      parentNodeId,
      runId: "r",
      kind: "assistant_message",
    })),
    messages: ["root-reply", "child-reply", "unknown"].map((nodeId) => ({
      id: nodeId,
      nodeId,
      runId: "r",
      role: "assistant",
      text: nodeId,
    })),
    subagents: [{ id: "child", runId: "r" }],
    turnItems: [],
    runtimeRequests: [],
    checkpoints: [],
  };
  await h.apply(s, p);
  assert.deepEqual(
    events.map(([type, data]) => [type, data.text]),
    [
      ["ack", undefined],
      ["child", "child-reply"],
      ["text", "root-reply"],
      ["end", undefined],
    ],
  );
});
test("projected activity reports real file and tool states without leaking MCP arguments", async () => {
  const events = [];
  const h = new Harness((_, type, value) => events.push([type, value]));
  const s = { id: "t", active: "m", seen: new Set() };
  const p = {
    runs: [{ id: "r", rootNodeId: "root", userMessageId: "m", status: "running" }],
    messages: [], subagents: [], runtimeRequests: [], checkpoints: [],
    turnItems: [
      { runId: "r", id: "read", type: "command_execution", input: "/bin/zsh -lc 'cat pond.txt'", status: "completed" },
      { runId: "r", id: "mcp", type: "dynamic_tool", toolName: "lookup", input: {key:"PRIVATE"}, status: "running" },
    ],
  };
  await h.apply(s, p);
  await h.apply(s, p);
  p.turnItems[1].status = "completed";
  await h.apply(s, p);
  assert.deepEqual(events.filter(([k]) => k === "phase").map(([,v]) => v), ["lookup", ""]);
  assert.deepEqual(events.filter(([k]) => k === "tool").map(([,v]) => v.title), ["File read · pond.txt", "lookup", "lookup"]);
  assert(!JSON.stringify(events).includes("PRIVATE"));
});
