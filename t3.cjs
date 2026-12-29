const { spawn } = require("node:child_process"),
  net = require("node:net"),
  { randomUUID: uuid, createHmac } = require("node:crypto"),
  { setTimeout: delay } = require("node:timers/promises");
const host = "127.0.0.1";
async function freePort() {
  const s = net.createServer();
  await new Promise((resolve, reject) =>
    s.once("error", reject).listen(0, host, resolve),
  );
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}
class T3 {
  pending = new Map();
  i = 0;
  async boot(binary, env, cwd) {
    const port = await freePort(),
      credential = uuid() + uuid(),
      secret = uuid();
    this.url = "http://" + host + ":" + port;
    this.child = spawn(
      binary,
      ["--bootstrap-fd", "3", "--auto-bootstrap-project-from-cwd"],
      { cwd, env, stdio: ["ignore", "ignore", "ignore", "pipe"] },
    );
    this.child.once("error", () => (this.failed = true));
    this.child.stdio[3]
      .on("error", () => {})
      .end(
        JSON.stringify({
          mode: "desktop",
          noBrowser: true,
          host,
          port,
          t3Home: env.T3CODE_HOME,
          desktopBootstrapToken: credential,
          desktopReadinessSecret: secret,
          shellEnvironmentPrepared: true,
          tailscaleServeEnabled: false,
          tailscaleServePort: 443,
        }) + "\n",
      );
    const challenge = uuid(),
      expected = createHmac("sha256", secret)
        .update("t3-desktop-readiness:" + challenge)
        .digest("hex");
    for (let i = 0; i < 160; i++) {
      if (this.failed || this.child.exitCode !== null)
        throw Error("T3 exited during startup");
      const proof = await fetch(
        this.url + "/.well-known/t3/desktop-readiness?challenge=" + challenge,
        { signal: AbortSignal.timeout(900), redirect: "error" },
      )
        .then((r) => r.text())
        .catch(() => "");
      if (proof.trim() === expected) break;
      if (i === 159) throw Error("T3 readiness timed out");
      await delay(250);
    }
    const response = await fetch(this.url + "/api/auth/browser-session", {
      method: "POST",
      redirect: "error",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ credential }),
    });
    if (!response.ok)
      throw Error("Local authorization failed " + response.status);
    this.cookie = response.headers.get("set-cookie").split(";")[0];
    await this.connect();
  }
  async connect() {
    const response = await fetch(this.url + "/api/auth/websocket-ticket", {
      method: "POST",
      redirect: "error",
      headers: { cookie: this.cookie },
    });
    if (!response.ok)
      throw Error("Socket authorization failed " + response.status);
    const { ticket } = await response.json();
    const ws = (this.ws = new WebSocket(
      this.url.replace("http:", "ws:") +
        "/ws?orchestrationProtocol=2&wsTicket=" +
        encodeURIComponent(ticket),
    ));
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data),
        id = msg.requestId,
        p = this.pending.get(id);
      if (!p) return;
      if (msg._tag === "Chunk") {
        ws.send(JSON.stringify({ _tag: "Ack", requestId: id }));
        for (const x of msg.values) p.ondata?.(x);
        return;
      }
      if (msg._tag !== "Exit") return;
      this.pending.delete(id);
      clearTimeout(p.timer);
      if (msg.exit._tag === "Success") p.resolve(msg.exit.value);
      else
        p.reject(
          Error(
            "T3 rejected " +
              p.tag +
              ": " +
              (msg.exit.cause?.[0]?.error?.message ||
                "check your project and model"),
          ),
        );
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      for (const p of this.pending.values()) {
        clearTimeout(p.timer);
        p.reject(Error("Disconnected"));
      }
      this.pending.clear();
      if (!this.closed) this.onloss?.();
    };
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = () => reject(Error("Socket unavailable"));
    });
  }
  request(tag, payload = {}, ondata) {
    return new Promise((resolve, reject) => {
      if (this.ws?.readyState !== 1) return reject(Error("Disconnected"));
      const id = String(++this.i);
      const timer = ondata
        ? null
        : setTimeout(() => {
            this.pending.delete(id);
            reject(Error("No acknowledgement"));
          }, 25000);
      this.pending.set(id, { resolve, reject, tag, timer, ondata });
      this.ws.send(
        JSON.stringify({ _tag: "Request", id, tag, payload, headers: [] }),
      );
    });
  }
  dispatch(payload) {
    return this.request("orchestration.dispatchCommand", payload);
  }
  close() {
    this.closed = true;
    this.ws?.close();
    this.child?.kill();
  }
}
module.exports = { T3 };
