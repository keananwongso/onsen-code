// Optional, run beside the pinned, unmodified upstream checkout.
const { execFileSync } = require("node:child_process"),
  assert = require("node:assert/strict"),
  { stripTypeScriptTypes } = require("node:module");
const source = execFileSync(
  "git",
  [
    "-C",
    "upstream",
    "show",
    "128d78c17b4f1de84840153d6060acbb12ff6e4c:apps/web/src/components/ChatView.logic.ts",
  ],
  { encoding: "utf8" },
);
function original(name) {
  const i = source.indexOf("export function " + name + "(");
  assert.notEqual(i, -1);
  const body = source
    .slice(i, source.indexOf("\n}", i) + 2)
    .replace("export ", "");
  return Function(
    "trimMessageText",
    stripTypeScriptTypes(body) + ";return " + name,
  )((text) => text.trim());
}
const local = require("./ui/outbox.js");
const images = ["a", "b"].map((id) => ({
  type: "image",
  id,
  name: id + ".png",
  mimeType: "image/png",
  sizeBytes: 728,
  previewUrl: "blob:" + id,
}));
const input = {
  images,
  files: [],
  prompt: "Review both",
  sendableTerminalContexts: [],
  terminalContexts: [],
  previewAnnotations: [],
  reviewComments: [],
  threadContexts: [],
  environmentContexts: [],
};
const sourceSnapshot = original("snapshotComposerSend")(input),
  snapshot = local.snapshotComposerSend(input);
images.pop();
for (const key in snapshot)
  assert.deepEqual(snapshot[key], sourceSnapshot[key]);
assert.deepEqual(
  local.optimisticMessageAttachments(snapshot.images),
  original("optimisticMessageAttachments")(sourceSnapshot.images),
);
console.log("Snapshot and attachment fields match the pinned T3 image path.");
