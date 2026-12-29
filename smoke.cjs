const { T3 } = require("./t3.cjs"),
  { randomUUID: uuid } = require("node:crypto"),
  fs = require("node:fs"),
  { join } = require("node:path"),
  assert = require("node:assert/strict");
const { binary, environment } = require("./runtime.cjs"),
  client = new T3();
(async () => {
  const home = fs.mkdtempSync(
    join(require("node:os").tmpdir(), "onsen-code-smoke-"),
  );
  const env = environment(home),
    folder = join(home, "project");
  fs.mkdirSync(folder);
  fs.writeFileSync(join(folder, "sample.txt"), "fixture");
  await client.boot(
    process.env.ONSEN_CODE_SMOKE_BINARY || binary(environment()),
    {
      HOME: home,
      PATH: process.env.PATH,
      T3CODE_HOME: env.T3CODE_HOME,
      CODEX_HOME: env.CODEX_HOME,
      DO_NOT_TRACK: "1",
    },
    folder,
  );
  const { Harness } = require("./harness.cjs");
  const h = new Harness(() => {});
  h.client = client;
  h.projects.set(folder, "test");
  assert((await h.files(folder, "sample")).includes("sample.txt"));
  await assert.rejects(h.files(home, ""), /Invalid file search/);
  console.log("Project-scoped T3 file search passed");
  const config = await client.request("server.getConfig");
  const provider = config.providers.find((x) => x.instanceId === "codex");
  assert.notEqual(provider.auth.status, "authenticated");
  console.log("Connected to T3 and confirmed no signed-in provider");
  const snapshot = await new Promise((resolve, reject) =>
    client
      .request("orchestration.subscribeShell", { eventLogId: uuid() }, (x) => {
        if (x.snapshot) resolve(x.snapshot);
      })
      .catch(reject),
  );
  const projectId = snapshot.projects[0].id,
    threadId = uuid();
  const payload = {
    type: "thread.create",
    threadId,
    projectId,
    commandId: uuid(),
    createdBy: "user",
    creationSource: "web",
    title: "Empty smoke thread",
    modelSelection: {
      instanceId: "codex",
      model: "gpt-6.3-astra",
      options: { reasoningEffort: "medium" },
    },
    runtimeMode: "approval-required",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
  };
  const first = await client.dispatch(payload);
  assert.deepEqual(await client.dispatch(payload), first);
  const p = await client.request("orchestration.getThreadProjection", {
    threadId,
  });
  assert.equal(p.thread.runtimeMode, "approval-required");
  assert.equal(p.runs.length, 0);
  await new Promise((resolve, reject) =>
    client
      .request(
        "orchestration.subscribeThread",
        { threadId, eventLogId: snapshot.eventLogId },
        (x) => {
          if (x.kind === "snapshot") resolve();
        },
      )
      .catch(reject),
  );
  console.log(
    "Thread creation, duplicate receipt, projection and subscription passed",
  );
  const attachments = ["thread", "review"].map((name) => {
    const b = fs.readFileSync(join(__dirname, "shots", name + ".png"));
    return {
      id: uuid(),
      type: "image",
      name: name + ".png",
      mimeType: "image/png",
      sizeBytes: b.length,
      dataUrl: "data:image/png;base64," + b.toString("base64"),
    };
  });
  const saved = await client.request("assets.persistChatAttachments", {
    threadId,
    messageId: uuid(),
    attachments,
  });
  assert.equal(saved.attachments.length, 2);
  console.log("Two actual local image attachments persisted without a turn");
})().finally(() => client.close());
