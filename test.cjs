const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { setTimeout: wait } = require("node:timers/promises");
const { Outbox } = require("./ui/outbox.js"),
  { Harness, provider } = require("./harness.cjs");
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
