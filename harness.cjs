const { randomUUID: uuid } = require("node:crypto"),
  { basename } = require("node:path"),
  { setTimeout: delay } = require("node:timers/promises");
const { T3 } = require("./t3.cjs");
function provider(config) {
  const p = config.providers.find(
    (x) => x.instanceId === "codex" && x.driver === "codex",
  );
  if (
    !p?.enabled ||
    p.status !== "ready" ||
    p.auth?.type !== "chatgpt" ||
    p.auth.status !== "authenticated"
  )
    throw Error(
      "Sign in with ChatGPT using npm run login first. API keys are not accepted.",
    );
  return p;
}
function catalog(p) {
  return p.models
    .filter((m) => !m.isCustom)
    .map((m) => {
      const options = m.capabilities?.optionDescriptors || [];
      const d = options.find((x) => x.id === "reasoningEffort");
      const tier = options.find((x) => x.id === "serviceTier");
      const access = options.find((x) => x.id === "cyberAccessProgram");
      return {
        model: m.slug,
        displayName: m.name,
        isDefault: m.isDefault,
        legacy: !!m.isLegacy,
        tiers: (tier?.options || [])
          .filter((o) => ["default", "priority"].includes(o.id))
          .map((o) => o.id),
        currentTier: tier?.currentValue,
        accessLabel: access?.options?.find((o) => o.id === access.currentValue)
          ?.label,
        supportedReasoningEfforts: (d?.options || []).map((x) => ({
          reasoningEffort: x.id,
          label: x.label,
        })),
        defaultReasoningEffort: d?.currentValue || d?.options?.[0]?.id,
      };
    });
}
// Show only fields intended for the timeline. Dynamic tool payloads may contain secrets.
function describeActivity(item) {
  switch (item.type) {
    case "command_execution": {
      const shell = /^(?:\/bin\/)?(?:zsh|bash|sh) -l?c '([^']+)'$/.exec(item.input);
      const command = shell?.[1] || item.input || "";
      const read = /^(?:cat|head|tail|less)\s+(?:--\s+)?([^;&|<>\n]+)$/.exec(command);
      const title = read ? "File read · " + read[1] : item.description || command || item.title || "Command";
      return { title: title.slice(0, 140), info: item.input || title };
    }
    case "dynamic_tool":
      return { title: item.toolName || item.title || "Tool call", info: item.title || item.toolName || "Tool call" };
    case "file_change":
      return { title: "File change · " + item.fileName, info: item.fileName };
    case "file_search":
      return { title: "File search", info: item.pattern || item.title || "Project files" };
    case "web_search":
      return { title: "Web search", info: item.patterns?.join("\n") || item.title || "Web" };
    case "reasoning":
      if (item.text) return { title: item.title || "Reasoning summary", info: item.text };
  }
}
class Harness {
  client = new T3();
  projects = new Map();
  sessions = new Map();
  commands = new Map();
  approvals = new Map();
  constructor(emit) {
    this.emit = emit;
  }
  async ready(binary, env, folder) {
    await this.client.boot(binary, env, folder);
    let cfg = await this.client.request("server.getConfig");
    for (
      let n = 0;
      n < 8 &&
      !cfg.providers.find((x) => x.instanceId === "codex")?.models?.length;
      n++
    ) {
      await delay(500);
      cfg = await this.client.request("server.getConfig");
    }
    const p = provider(cfg),
      models = catalog(p);
    if (!models.length) throw Error("No Codex models available");
    await this.shell();
    this.client.onloss = () => this.recover();
    await this.add(folder);
    return { models, plan: "Codex", folder };
  }
  async shell() {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("No T3 shell snapshot")),
        12000,
      );
      this.client
        .request(
          "orchestration.subscribeShell",
          { eventLogId: uuid() },
          (x) => {
            if (x.kind !== "snapshot") return;
            this.log = x.snapshot.eventLogId;
            this.known = x.snapshot.projects;
            clearTimeout(timer);
            resolve();
          },
        )
        .catch((e) => {
          clearTimeout(timer);
          reject(e);
        });
    });
  }
  async files(folder, query) {
    if (!this.projects.has(folder) || typeof query !== "string" || query.length > 256)
      throw Error("Invalid file search");
    const { entries } = await this.client.request("projects.searchEntries", {
      cwd: folder, query: query.trim(), limit: 12, kind: "file",
    });
    return entries.filter((e) => e.kind === "file" && !e.ignored && !/[\r\n]/.test(e.path))
      .map((e) => e.path);
  }
  async add(folder) {
    if (this.projects.has(folder)) return folder;
    const found = this.known.find((x) => x.workspaceRoot === folder);
    const projectId = found?.id || uuid();
    if (!found)
      await this.client.request("projects.mutate", {
        type: "project.create",
        commandId: uuid(),
        projectId,
        title: basename(folder) || folder,
        workspaceRoot: folder,
      });
    this.projects.set(folder, projectId);
    return folder;
  }
  async recover() {
    if (this.recovery || this.client.closed) return;
    this.recovery = (async () => {
      for (let n = 0; n < 5 && !this.client.closed; n++) {
        try {
          await delay(300 * 2 ** n);
          if (this.client.closed) return;
          await this.client.connect();
          await this.shell();
          for (const s of this.sessions.values()) {
            s.watching = false;
            if (s.created) this.watch(s);
          }
          return;
        } catch {}
      }
      for (const s of this.sessions.values())
        if (s.active)
          this.emit(s.id, "notice", "Disconnected. Check T3 before retrying.");
      throw Error("T3 disconnected");
    })();
    try {
      await this.recovery;
    } catch {
    } finally {
      this.recovery = null;
    }
  }
  async deliver(input) {
    const { id, folder, text, model, effort, messageId, commandId } = input;
    if (this.recovery) await this.recovery;
    if (this.client.ws?.readyState !== 1) await this.recover();
    const p = provider(await this.client.request("server.getConfig"));
    const chosen = catalog(p).find((x) => x.model === model);
    const projectId = this.projects.get(folder);
    if (!chosen || !projectId || !text.trim() || input.attachments.length > 6)
      throw Error("Invalid project, model or message");
    if (
      effort &&
      !chosen.supportedReasoningEfforts.some(
        (x) => x.reasoningEffort === effort,
      )
    )
      throw Error("Reasoning level unavailable");
    if (input.tier !== undefined && !chosen.tiers.includes(input.tier))
      throw Error("Service tier unavailable");
    const options = {};
    if (effort) options.reasoningEffort = effort;
    if (input.tier) options.serviceTier = input.tier;
    const modelSelection = {
      instanceId: "codex",
      model,
      ...(Object.keys(options).length ? { options } : {}),
    };
    if (!this.sessions.has(id)) {
      this.sessions.set(id, { id, folder, createId: uuid(), seen: new Set() });
    }
    const s = this.sessions.get(id);
    if (s.folder !== folder)
      throw Error("This thread has a fixed working folder");
    if (!s.created) {
      await this.client.dispatch({
        type: "thread.create",
        threadId: id,
        projectId,
        commandId: s.createId,
        createdBy: "user",
        creationSource: "web",
        title: text.slice(0, 72),
        modelSelection,
        runtimeMode: "approval-required",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
      });
      s.created = true;
    }
    this.watch(s);
    if (!this.commands.has(commandId)) {
      const attachments = input.attachments.length
        ? (
            await this.client.request("assets.persistChatAttachments", {
              threadId: id,
              messageId,
              attachments: input.attachments,
            })
          ).attachments
        : [];
      this.commands.set(commandId, {
        type: "message.dispatch",
        commandId,
        createdBy: "user",
        creationSource: "web",
        threadId: id,
        messageId,
        text,
        modelSelection,
        attachments,
        dispatchMode: { type: "start_immediately" },
      });
    }
    s.activity = new Map();
    s.phase = "";
    s.run = null;
    s.active = messageId;
    this.emit(id, "sending", messageId);
    const cmd = this.commands.get(commandId);
    for (let attempt = 0; ; attempt++) {
      try {
        await this.client.dispatch(cmd);
        break;
      } catch (e) {
        if (
          attempt >= 2 ||
          !["Disconnected", "No acknowledgement"].includes(e.message)
        )
          throw e;
        if (s.active !== messageId) break;
        this.emit(id, "reconnecting", messageId);
        if (this.recovery) await this.recovery;
        else await delay(500);
      }
    }
    this.sync(s);
    return { messageId };
  }
  watch(s) {
    if (s.watching) return;
    s.watching = true;
    this.client
      .request(
        "orchestration.subscribeThread",
        { threadId: s.id, eventLogId: this.log },
        () => this.sync(s),
      )
      .catch((e) => {
        s.watching = false;
        if (e.message !== "Disconnected") this.emit(s.id, "notice", e.message);
      });
  }
  sync(s) {
    if (s.loading) {
      s.again = true;
      return;
    }
    s.loading = true;
    setTimeout(async () => {
      try {
        const projection = await this.client.request(
          "orchestration.getThreadProjection",
          { threadId: s.id },
        );
        await this.apply(s, projection);
      } catch (e) {
        this.emit(s.id, "notice", e.message);
      } finally {
        s.loading = false;
        if (s.again) {
          s.again = false;
          this.sync(s);
        }
      }
    }, 55);
  }
  async apply(s, p) {
    const run = p.runs.find((r) => r.userMessageId === s.active);
    if (!run) return;
    s.run = run.id;
    const emit = (k, v) => this.emit(s.id, k, v);
    emit("ack", s.active);
    for (const [key, a] of this.approvals) {
      if (a.threadId !== s.id) continue;
      const request = p.runtimeRequests.find((x) => x.id === a.requestId);
      if (request && request.status !== "pending") {
        this.approvals.delete(key);
        emit("resolved", key);
      }
    }
    // T3 can give each assistant message its own node beneath the turn or agent.
    const parents = new Map(
      (p.nodes || [])
        .filter((n) => n.runId === run.id && n.kind === "assistant_message")
        .map((n) => [n.id, n.parentNodeId]),
    );
    const replies = p.messages.filter(
      (m) => m.runId === run.id && m.role === "assistant",
    );
    const owner = (m) => parents.get(m.nodeId) ?? m.nodeId ?? run.rootNodeId;
    for (const a of p.subagents.filter((a) => a.runId === run.id)) {
      const messages = replies
        .filter((m) => owner(m) === a.id)
        .map((m) => m.text);
      emit("child", {
        id: a.id,
        title: a.title || "Subagent",
        prompt: a.prompt,
        status: a.status,
        text: messages.join("\n") || a.result || a.progress || "",
        origin: a.origin,
      });
    }
    for (const m of replies.filter((m) => owner(m) === run.rootNodeId))
      emit("text", { id: m.id, text: m.text });
    const items = p.turnItems.filter((i) => i.runId === run.id);
    let phase = "";
    for (const item of items) {
      const active = item.status === "running" || item.status === "pending";
      const tool = describeActivity(item);
      if (tool && active) phase = tool.title;
      if (tool) {
        s.activity ??= new Map();
        const status = item.status || "";
        if (s.activity.get(item.id) !== status) {
          s.activity.set(item.id, status);
          emit("tool", { ...tool, id: item.id, status });
        }
        continue;
      }
      if (s.seen.has(item.id)) continue;
      if (
        item.type === "approval_request" &&
        p.runtimeRequests.some(
          (x) => x.id === item.requestId && x.status === "pending",
        )
      ) {
        const key = uuid(),
          detail = [item.requestKind, item.prompt, item.reason]
            .filter(Boolean)
            .join("\n");
        this.approvals.set(key, {
          threadId: s.id,
          requestId: item.requestId,
          canApprove: !!item.prompt && !item.fullAccessOverride,
        });
        s.seen.add(item.id);
        emit("approval", {
          key,
          detail,
          canApprove: this.approvals.get(key).canApprove,
        });
      }
    }
    if (phase !== (s.phase || "")) {
      s.phase = phase;
      emit("phase", phase);
    }
    if (
      run.completedAt ||
      [
        "completed",
        "interrupted",
        "failed",
        "cancelled",
        "rolled_back",
      ].includes(run.status)
    ) {
      const count = Math.max(
        0,
        ...p.checkpoints.map((c) => c.appRunOrdinal || 0),
      );
      if (count)
        try {
          const { diff } = await this.client.request(
            "orchestration.getFullThreadDiff",
            { threadId: s.id, toTurnCount: count },
          );
          if (diff)
            emit(
              "diff",
              diff
                .split(/(?=^diff --git )/m)
                .filter(Boolean)
                .map((d) => [d.match(/^\+\+\+ b\/(.+)$/m)?.[1] || "Patch", d]),
            );
        } catch {
          emit("notice", "No checkpoint diff available");
        }
      for (const [key, a] of this.approvals)
        if (a.threadId === s.id) this.approvals.delete(key);
      s.active = null;
      emit("end", { status: run.status });
    }
  }
  async decide(key, allow) {
    const a = this.approvals.get(key);
    if (!a || (allow && !a.canApprove))
      throw Error("This request cannot be approved here.");
    await this.client.dispatch({
      type: "runtime-request.respond",
      threadId: a.threadId,
      commandId: uuid(),
      requestId: a.requestId,
      decision: allow ? "accept" : "decline",
    });
    this.approvals.delete(key);
  }
  async stop(id) {
    const s = this.sessions.get(id);
    if (!s?.run || !s.active) throw Error("No active run yet");
    await this.client.dispatch({
      type: "run.interrupt",
      commandId: uuid(),
      threadId: id,
      runId: s.run,
      holdQueue: true,
    });
  }
  close() {
    this.client.close();
  }
}
module.exports = { Harness, provider, catalog };
