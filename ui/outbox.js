// A receipt wins over every timeout, even when it belongs to an older attempt.
class Outbox {
  constructor(deliver, change) {
    this.rows = new Map();
    this.deliver = deliver;
    this.change = change;
  }
  send(payload) {
    const id = payload.messageId;
    if (this.rows.has(id)) return;
    this.rows.set(id, { payload, attempt: 0 });
    this.retry(id);
  }
  set(row, status, reason) {
    row.status = status;
    this.change(row, reason);
  }
  ack(id) {
    const row = this.rows.get(id);
    if (!row || row.status === "Sent") return;
    this.set(row, "Sent");
  }
  retry(id) {
    const row = this.rows.get(id);
    if (!row || row.status === "Sent") return;
    const n = ++row.attempt;
    const set = (s, error) => {
      if (n === row.attempt && row.status !== "Sent") this.set(row, s, error);
    };
    set(row.payload.images.length ? "Uploading" : "Sending");
    // Give the UI a paint opportunity before reading image bytes.
    setTimeout(async () => {
      if (n !== row.attempt || row.status === "Sent") return;
      try {
        const receipt = await this.deliver(row.payload, set);
        if (receipt.messageId !== id) throw Error("Unexpected acknowledgement");
        this.ack(id);
      } catch (e) {
        set("Failed", e.message);
      }
    }, 20);
  }
  reconnect() {
    for (const [id, row] of this.rows)
      if (row.status === "Reconnecting") this.retry(id);
  }
}
if (typeof module !== "undefined") module.exports = { Outbox };

// Image and plain-text subset of T3 Code's ChatView.logic.ts at 128d78c.
// Copyright (c) 2026 T3 Tools Inc. MIT, see T3-LICENSE.
function snapshotComposerSend(contents) {
  const images = [...contents.images];
  const messageText = contents.prompt.trim();
  return {
    images,
    attachments: [...images],
    messageText,
    draftText: messageText,
  };
}
function optimisticMessageAttachments(attachments) {
  return attachments.map((attachment) => ({
    type: "image",
    id: attachment.id,
    name: attachment.name,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    previewUrl: attachment.previewUrl,
    ...(attachment.source ? { source: attachment.source } : {}),
  }));
}
if (typeof module !== "undefined")
  Object.assign(module.exports, {
    snapshotComposerSend,
    optimisticMessageAttachments,
  });
