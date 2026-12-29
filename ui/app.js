const $ = (q) => document.querySelector(q),
  icon = (k) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    paths[k] +
    "</svg>";
const el = (tag, cls = "", text = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
};
function button(text, fn, i) {
  const b = el("button", "", text);
  b.type = "button";
  b.onclick = fn;
  if (i) b.insertAdjacentHTML("afterbegin", icon(i));
  return b;
}
for (const e of document.querySelectorAll("[data-i]"))
  e.insertAdjacentHTML("afterbegin", icon(e.dataset.i));
const body = document.body,
  box = $("textarea"),
  view = $("section"),
  modal = $("dialog"),
  opts = $("#options"),
  api = window.onsenCode;
const projects = [],
  threads = [],
  mobile = matchMedia("(max-width:760px)");
let second,
  filter,
  current,
  live = false,
  recentFolders = [],
  models = [],
  railLimit = 60;
const fixture = [
  [
    "src/components/Search.tsx",
    "@@ -21,3 +21,6 @@\n const query = input.trim()\n-if (!items.length) return null\n+if (!items.length && query) {\n+  return <EmptyState query={query} />\n+}\n+if (!items.length) return <Recent />\n return <Results items={items} />",
  ],
  [
    "src/components/EmptyState.tsx",
    '@@ -0,0 +1,5 @@\n+export function EmptyState({ query }) {\n+  return <section role="status">\n+    No results for “{query}”. Try a shorter search.\n+  </section>\n+}',
  ],
];
function thread(folder, title = "New thread") {
  const t = {
    id: crypto.randomUUID(),
    images: [],
    receipts: new Map(),
    messages: new Map(),
    folder,
    title,
    log: el("article"),
    draft: "",
    files: [],
    bottom: true,
    status: "Ready",
    pending: new Map(),
    model: $("#model").value,
    effort: $("#effort").value,
  };
  threads.unshift(t);
  return t;
}
function user(t, s) {
  const bubble = el("div", "user", s);
  t.log.append(bubble);
  const a = el("div", "author");
  a.innerHTML = '<b class="logo"></b> Onsen Code';
  t.log.append(a);
  t.author = a;
  return bubble;
}
// Model text is untrusted. Keep HTML escaped and external resources inert.
const markdown = window.markdownit({ html: false, linkify: false });
markdown.renderer.rules.image = (tokens, i) => markdown.utils.escapeHtml(tokens[i].content);
markdown.renderer.rules.link_open = () => "";
markdown.renderer.rules.link_close = () => "";
const sources = new WeakMap();
function renderReply(node, source) {
  if (sources.get(node) === source) return;
  sources.set(node, source);
  node.innerHTML = markdown.render(source);
}
function answer(t, text = "") {
  const e = el("div", "answer");
  if (text) renderReply(e, text);
  t.log.insertBefore(e, t.progress || null);
  return e;
}
function activity(t, title, info) {
  const d = el("div", "activity"),
    b = button(
      "",
      () => b.setAttribute("aria-expanded", String(d.classList.toggle("open"))),
      "terminal",
    );
  b.setAttribute("aria-expanded", "false");
  b.append(el("span", "", title));
  b.insertAdjacentHTML("beforeend", icon("chevron-right"));
  const area = el("div", "reveal"),
    p = el("pre", "", info);
  area.append(p);
  d.append(b, area);
  t.log.insertBefore(d, t.progress || null);
  return d;
}
function stats(container, diff) {
  container.append(el("span", "spacer"));
  for (const [prefix, cls] of [
    ["+", "plus"],
    ["-", "minus"],
  ]) {
    const count = diff
      .split("\n")
      .filter(
        (x) => x.startsWith(prefix) && !x.startsWith(prefix.repeat(3)),
      ).length;
    if (count) container.append(el("span", cls, prefix + count));
  }
}
function card(t) {
  if (!t.files.length) return;
  const files = t.files,
    d = el("div", "card"),
    head = button(
      files.length + " file" + (files.length === 1 ? "" : "s") + " changed",
      () => review(true, files),
      "diff",
    );
  head.append(el("span", "spacer"), el("span", "", "Review"));
  head.insertAdjacentHTML("beforeend", icon("chevron-right"));
  d.append(head);
  files.forEach(([name, diff], i) => {
    const b = button(name, () => review(true, files, i), "file-code");
    stats(b, diff);
    d.append(b);
  });
  t.log.insertBefore(d, t.progress || null);
}
function review(on, files = current.files, index = 0) {
  body.classList.toggle("reviewing", on);
  $("#drawer").inert = !on;
  if (!on) return;
  const patch = $("#patch");
  patch.replaceChildren();
  if (!files.length) patch.append(el("p", "", "No changes in this thread."));
  files.forEach(([name, diff], i) => {
    const details = el("details"),
      heading = el("summary", "", name),
      pre = el("pre");
    stats(heading, diff);
    details.open = index === i;
    for (const line of diff.split("\n"))
      pre.append(
        el(
          "span",
          line.startsWith("+") ? "ins" : line.startsWith("-") ? "del" : "",
          line || " ",
        ),
      );
    details.append(heading, pre);
    patch.append(details);
  });
  patch.scrollTop = 0;
}
function rail(hidden) {
  body.classList.toggle("closed", hidden);
  $("aside").inert = hidden;
}
$("#hide").onclick = $("#shade").onclick = () => rail(true);
$("#show").onclick = () => rail(false);
mobile.onchange = () => {
  rail(mobile.matches);
  if (mobile.matches && second) pin(null);
};
rail(mobile.matches);
const grip = $("#grip");
grip.onpointerdown = (e) => {
  grip.setPointerCapture(e.pointerId);
  body.classList.add("drag");
};
grip.onpointermove = (e) => {
  if (grip.hasPointerCapture(e.pointerId))
    body.style.setProperty(
      "--w",
      Math.max(206, Math.min(364, e.clientX)) + "px",
    );
};
grip.onlostpointercapture = () => body.classList.remove("drag");
$("#review").onclick = () => review(!body.classList.contains("reviewing"));
$("#close").onclick = () => review(false);
function label(path) {
  return path.split(/[\\/]/).pop() || path;
}
function list() {
  renderThreads();
  const nav = $("nav"),
    ps = $("#projects");
  nav.replaceChildren();
  ps.replaceChildren();
  for (const p of projects) {
    const b = button(
      "",
      () => {
        filter = filter === p ? null : p;
        const t = threads.find((x) => x.folder === p);
        if (filter && t) select(t);
        else if (filter) fresh(p);
        else list();
      },
      "folder",
    );
    b.title = p;
    b.append(
      el("span", "", label(p)),
      el("small", "", String(threads.filter((t) => t.folder === p).length)),
    );
    b.classList.toggle("active", filter === p);
    ps.append(b);
  }
  for (const path of recentFolders) {
    if (projects.includes(path)) continue;
    const b = button("", () => openProject(path), "folder");
    b.title = path;
    b.append(el("span", "", label(path)), el("small", "", "Open"));
    ps.append(b);
  }
  $("#clear").hidden = !filter;
  const childrenByParent = new Map();
  const roots = [];
  for (const t of threads) {
    if (t.parent) {
      if (!childrenByParent.has(t.parent)) childrenByParent.set(t.parent, []);
      childrenByParent.get(t.parent).push(t);
    } else if (!filter || t.folder === filter) roots.push(t);
  }
  const visible = roots.slice(0, railLimit);
  for (const t of [current, second])
    if (t) {
      const root = t.parent || t;
      if (!visible.includes(root) && roots.includes(root))
        visible.unshift(root);
    }
  for (const t of visible) {
    const children = childrenByParent.get(t) || [];

    const b = button("", () => select(t));
    b.title = t.title;
    b.append(el("span", "", t.title));
    if (t.busy) b.append(el("small", t.pending.size ? "" : "running", t.pending.size ? "Review" : "•••"));
    b.classList.toggle("active", t === current);
    if (t.failed) b.append(el("small", "failure", "Failed"));
    b.classList.toggle("pinned", t === second);
    if (!children.length) nav.append(b);
    else {
      const root = el("div", "tree"),
        toggle = button(
          "",
          () => {
            t.folded = !t.folded;
            list();
          },
          t.folded ? "chevron-right" : "chevron-down",
        );
      toggle.title = "Toggle subagents";
      toggle.setAttribute("aria-expanded", String(!t.folded));
      root.append(toggle, b);
      nav.append(root);
      if (!t.folded)
        for (const child of children) {
          const c = button("", () => select(child));
          c.className = "child";
          c.classList.toggle("active", child === current);
          c.classList.toggle("pinned", child === second);
          c.append(
            el("span", "", child.title),
            el(
              "small",
              "",
              child.busy
                ? child.pending.size
                  ? "Review"
                  : "Running"
                : child.status,
            ),
          );
          nav.append(c);
        }
    }
  }
  if (visible.length < roots.length)
    nav.append(
      button(
        "Show more threads",
        () => {
          railLimit += 60;
          list();
        },
        "chevron-down",
      ),
    );
}
$("#clear").onclick = () => {
  filter = null;
  list();
};
function select(t) {
  if (t === second) {
    const old = current;
    pin(null);
    select(t);
    pin(old);
    if (!t.readonly) box.focus();
    return;
  }
  if (t.parent) t.parent.folded = false;
  if (current) {
    current.scroll = view.scrollTop;
    current.draft = box.value;
  }
  current = t;
  drawImages();
  review(false);
  if (mobile.matches || (second && innerWidth < 1150)) rail(true);
  view.replaceChildren(t.log);
  t.log.getAnimations().forEach((a) => a.cancel());
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
    t.log.animate(
      [
        { opacity: 0.35, transform: "translateY(4px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 155, easing: "ease-out" },
    );
  box.value = t.draft;
  size();
  $("#model").value = t.model || $("#model").options[0]?.value;
  efforts(t.effort);
  update(t);
  view.scrollTop = t.bottom ? view.scrollHeight : t.scroll;
  $("#jump").hidden = t.bottom;
  if (!mobile.matches && !t.readonly) box.focus({ preventScroll: true });
}
let deferredRail;
function showWork(t) {
  const active = t.busy && !t.pending.size &&
    ["Sending", "Uploading", "Reconnecting", "Working…"].includes(t.status);
  if (!active) {
    clearInterval(t.clock);
    t.progress?.remove();
    t.progress = null;
    return;
  }
  if (!t.progress) {
    const row = t.progress = el("div", "progress");
    const steam = el("span", "steam");
    steam.setAttribute("aria-hidden", "true");
    steam.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 17c4-5-3-7 0-12"/><path d="M12 17c4-5-3-8 0-14"/><path d="M18 17c4-5-3-7 0-12"/></svg>';
    const elapsed = el("span", "elapsed");
    const tick = () => {
      const seconds = Math.floor((performance.now() - t.started) / 1000);
      elapsed.textContent = seconds < 60 ? seconds + "s" :
        Math.floor(seconds / 60) + "m " + seconds % 60 + "s";
    };
    tick();
    t.clock = setInterval(tick, 1000);
    row.append(steam, el("span", "phase"), elapsed);
    t.log.append(row);
  }
  const phase = t.status === "Working…" ? t.phase || "Working" : t.status;
  const label = t.progress.querySelector(".phase");
  label.textContent = label.title = phase;
}
function update(t, deferRail = false) {
  if (deferRail) {
    if (!deferredRail)
      deferredRail = requestAnimationFrame(() => {
        deferredRail = 0;
        setTimeout(list, 0);
      });
  } else list();
  if (t.link) t.link.querySelector("small").textContent = threadState(t);
  showWork(t);
  if (second === t) secondStatus();
  if (current !== t) return;
  $("form").hidden = !!t.readonly;
  $("#title").textContent = t.title;
  $("#crumb").textContent = t.parent ? t.parent.title : label(t.folder);
  $("#crumb").title = t.parent ? "Return to " + t.parent.title : t.folder;
  $("#crumb").classList.toggle("parent", !!t.parent);
  $("#crumb").onclick = t.parent ? () => select(t.parent) : null;
  $("#crumb").tabIndex = t.parent ? 0 : -1;
  $("#crumb").onkeydown = (e) => {
    if (t.parent && e.key === "Enter") select(t.parent);
  };
  $("#folder").innerHTML = icon("folder-open");
  $("#folder").append(label(t.folder));
  $("#folder").title = t.folder;
  statusFor(t, "", box);
}
function size() {
  if (CSS.supports("field-sizing", "content")) return;
  box.style.height = "auto";
  box.style.height = box.scrollHeight + 1 + "px";
}
function sendState(t, suffix, input) {
  const control = $("#send" + suffix),
    waiting = ["Sending", "Uploading", "Reconnecting"].includes(t.status);
  control.disabled =
    t.readonly ||
    !!t.failed ||
    waiting ||
    (!t.busy && !input.value.trim() && !t.images.length);
  const title = waiting
    ? t.status
    : t.failed
      ? "Retry the failed message"
      : t.busy
        ? "Stop"
        : "Send";
  control.title = title;
  control.setAttribute("aria-label", title + (suffix ? " in second pane" : ""));
  const name = waiting ? "clock-3" : t.busy ? "square" : "arrow-up";
  if (control.dataset.icon !== name) {
    control.innerHTML = icon(name);
    control.dataset.icon = name;
  }
}
function statusFor(t, suffix, input) {
  sendState(t, suffix, input);
  const line = $("#status" + suffix),
    failed = t.failed || t.status.toLowerCase() === "failed";
  line.className = failed ? "failure" : t.pending.size ? "waiting" : t.busy ? "busy" : "";
  line.replaceChildren();
  if (!t.busy && !failed && t.status === "Completed")
    line.innerHTML = icon("check");
  const text = t.pending.size
    ? "Waiting for approval"
    : t.failed
      ? "Delivery failed"
      : t.status;
  const state = el("span", "state", text);
  input.placeholder = t.busy
    ? "Draft a follow-up…"
    : t.author
      ? "Ask a follow-up…"
      : "What would you like to work on?";
  state.title = text;
  line.append(
    state,
    el("span", "spacer"),
    live && !t.readonly ? permissionControl(t) : live ? "Read only" : second ? "Demo" : "Demo · simulated responses",
  );
}
box.oninput = () => {
  size();
  sendState(current, "", box);
};
view.onscroll = () => {
  current.bottom = view.scrollHeight - view.scrollTop - view.clientHeight < 36;
  $("#jump").hidden = current.bottom;
};
$("#jump").onclick = () => {
  current.bottom = true;
  view.scrollTop = view.scrollHeight;
};
new ResizeObserver(() => {
  if (current?.bottom) view.scrollTop = view.scrollHeight;
}).observe(view);
// Layout reads happen once per visible conversation and frame, outside the key handler.
function follow(t) {
  if (t.followFrame || !t.bottom || (t !== current && t !== second)) return;
  t.followFrame = requestAnimationFrame(() => {
    t.followFrame = 0;
    if (!t.bottom) return;
    if (t === second) right.scrollTop = right.scrollHeight;
    if (t === current) view.scrollTop = view.scrollHeight;
  });
}
function fresh(folder = filter || current?.folder || projects[0]) {
  const t = thread(folder);
  t.log.append(el("h1", "", "What are we building?"));
  select(t);
  box.focus();
}
$("#new").onclick = () => fresh();
function dialog(title) {
  modal.classList.remove("appearance", "connections");
  modal.querySelector("strong").textContent = title;
  opts.replaceChildren();
  modal.showModal();
}
modal.querySelector("button").onclick = () => modal.close();
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
function choose(text, fn, i) {
  opts.append(
    button(
      text,
      () => {
        modal.close();
        fn();
      },
      i,
    ),
  );
}
$("#search").onclick = () => {
  dialog("Search threads");
  const q = el("input"),
    items = el("div");
  q.placeholder = "Search titles or messages";
  opts.append(q, items);
  q.oninput = () => {
    items.replaceChildren();
    for (const t of threads) {
      if (items.childElementCount >= 75) break;
      if (
        (t.title + " " + t.log.textContent)
          .toLowerCase()
          .includes(q.value.toLowerCase())
      )
        items.append(
          button(
            t.title,
            () => {
              modal.close();
              filter = null;
              select(t);
            },
            "messages-square",
          ),
        );
    }
    if (!items.children.length) items.textContent = "No matching threads";
  };
  q.onkeydown = (e) => {
    if (e.key === "Enter") items.querySelector("button")?.click();
  };
  q.oninput();
  q.focus();
};
async function openProject(recent) {
  try {
    const result = await api.pick(recent);
    if (!result) return;
    const { folder, recentFolders: saved } = result;
    recentFolders = saved;
    if (!projects.includes(folder)) projects.push(folder);
    filter = null;
    fresh(folder);
  } catch (error) {
    dialog("Could not open project");
    opts.textContent = error.message;
  }
}
function add() {
  if (live) return openProject();
  dialog("New demo project");
  const q = el("input");
  q.placeholder = "Project name";
  opts.append(q);
  const go = button("Create demo project", () => {
    const p = q.value.trim();
    if (!p) return;
    if (!projects.includes(p)) projects.push(p);
    modal.close();
    filter = null;
    fresh(p);
  });
  opts.append(go);
  q.onkeydown = (e) => {
    if (e.key === "Enter") go.click();
  };
  q.focus();
}
$("#add").onclick = add;
$("#folder").onclick = () => {
  dialog("Working folder");
  opts.append(el("p", "", current.folder));
  for (const p of projects)
    choose(
      p,
      () => {
        filter = null;
        if (current.log.querySelector(".user")) fresh(p);
        else {
          current.folder = p;
          update(current);
        }
      },
      "folder",
    );
  choose(live ? "Open folder in new thread" : "New demo project", add, "plus");
};
function efforts(value, suffix = "") {
  const m = models.find((m) => m.model === $("#model" + suffix).value);
  const values = m
    ? m.supportedReasoningEfforts.map((x) => x.reasoningEffort)
    : live
      ? []
      : ["low", "medium", "high"];
  const s = $("#effort" + suffix);
  s.hidden = true;
  s.replaceChildren(
    ...values.map(
      (v, i) =>
        new Option(
          m?.supportedReasoningEfforts[i].label ||
            (v === "xhigh" ? "Extra High" : v[0].toUpperCase() + v.slice(1)),
          v,
        ),
    ),
  );
  s.value = values.includes(value)
    ? value
    : values.includes(m?.defaultReasoningEffort)
      ? m.defaultReasoningEffort
      : values.includes("medium")
        ? "medium"
        : values[0] || "";
  document.dispatchEvent(
    new CustomEvent("onsen-code-options", { detail: suffix }),
  );
}
$("#model").onchange = () => {
  current.model = $("#model").value;
  current.tier = undefined;
  efforts();
  current.effort = $("#effort").value;
};
$("#effort").onchange = () => (current.effort = $("#effort").value);
$("#account").onclick = () => {
  dialog(live ? "ChatGPT plan" : current ? "Demo mode" : "Codex setup");
  if (current) opts.append(
    el(
      "p",
      "",
      live
        ? "Connected through local Codex. Each message uses your ChatGPT plan. Quit Onsen Code to disconnect this session."
        : "Scripted replies and sample diffs only. No files change. Model and reasoning controls are illustrative.",
    ),
  );
  if (current && !live)
    choose(
      failNext ? "Disable simulated failure" : "Fail next send (demo)",
      () => {
        failNext = !failNext;
      },
      "flask-conical",
    );
  if (!live && api?.demoOnly)
    opts.append(
      el(
        "p",
        "muted",
        "Intel Mac demo only. The pinned T3 release requires Apple Silicon on macOS.",
      ),
    );
  if (!live && api && !api.demoOnly) {
    opts.append(el("p", "muted", "Profile · " + profiles[startProfile.value]));
    choose(
      "Install or verify T3",
      async () => {
        dialog("T3 setup");
        opts.textContent = "Checking the official runtime…";
        try {
          const state = await api.install();
          if (
            modal.open &&
            modal.querySelector("strong").textContent === "T3 setup"
          )
            opts.textContent = state;
        } catch (e) {
          if (modal.open) opts.textContent = e.message;
        }
      },
      "check",
    );
    opts.append(
      el(
        "code",
        "",
        startProfile.value === "standard"
          ? 'CODEX_HOME="$HOME/.codex" codex login'
          : 'CODEX_HOME="$HOME/.onsen-code/codex" codex login',
      ),
    );
  }
  if (!live && api && !api.demoOnly)
    choose("Connect local Codex", connectCodex, "shield-check");
  else if (!live)
    opts.append(el("p", "", "Use the desktop app to connect local Codex."));
};
function focusComposer(t) {
  if (t === current) box.focus({ preventScroll: true });
  else if (t === second) rightBox.focus({ preventScroll: true });
}
function permissionControl(t) {
  const count = t.pending.size;
  const control = button(count ? "Review (" + count + ")" : "Approvals", () => {
    const prompt = t.pending.values().next().value;
    if (prompt) {
      prompt.scrollIntoView({ block: "center" });
      prompt.focus({ preventScroll: true });
      return;
    }
    dialog("Approvals");
    opts.append(
      el("strong", "", "Approval required"),
      el("p", "", "Codex asks before actions that need permission. Reads and tools allowed by your profile can run without a prompt."),
      el("p", "muted", "No pending requests in this thread."),
    );
  }, "shield-check");
  control.className = "approvals";
  return control;
}
function approval(t, id, detail, decide, canApprove = true) {
  const d = el("div", "permission"),
    row = el("div", "row");
  const act = async (v) => {
    focusComposer(t);
    for (const b of row.children) b.disabled = true;
    try {
      await decide(v);
      d.remove();
      t.pending.delete(id);
      update(t);
      follow(t);
    } catch (e) {
      for (const b of row.children) b.disabled = false;
      d.append(el("p", "", e.message));
    }
  };
  row.append(
    button("Decline", () => act(false)),
    button("Allow once", () => act(true)),
  );
  row.lastChild.className = "primary";
  row.lastChild.hidden = !canApprove;
  d.append(
    el(
      "strong",
      "",
      live ? "Permission requested" : "Demo · Allow this command?",
    ),
    el("pre", "", detail),
    row,
  );
  d.tabIndex = -1;
  d.setAttribute("role", "group");
  d.setAttribute("aria-label", "Permission requested");
  if (!canApprove) d.append(el("p", "muted", "This request cannot be approved here."));
  t.pending.set(id, d);
  t.log.insertBefore(d, t.progress || null);
  update(t);
  follow(t);
}
function finish(t, status) {
  for (const d of t.pending.values()) {
    if (d.contains(document.activeElement)) focusComposer(t);
    d.remove();
  }
  t.pending.clear();
  for (const row of t.tools.values()) {
    if (row.classList.contains("activeTool")) {
      row.classList.remove("activeTool");
      row.querySelector("small").textContent = "";
    }
  }
  t.busy = false;
  t.status = status;
  t.stream = null;
  t.run++;
  update(t);
  follow(t);
}
function delta(t, text) {
  if (!t.stream) t.stream = answer(t).appendChild(document.createTextNode(""));
  t.stream.appendData(text);
  follow(t);
}
function demo(t) {
  const run = t.run;
  const stream = (text, next) => {
    let start,
      offset = 0;
    function frame(now) {
      if (t.run !== run) return;
      start ??= now;
      const n = Math.min(text.length, 1 + Math.floor((now - start) / 15));
      if (n > offset) delta(t, text.slice(offset, n));
      offset = n;
      if (n < text.length) requestAnimationFrame(frame);
      else {
        t.stream = null;
        next();
      }
    }
    requestAnimationFrame(frame);
  };
  stream(
    t.parent
      ? "I’ll check whether the keyboard focus stays in the search field when results disappear."
      : "I’ll check the search behavior against the existing tests.",
    () => {
      activity(
        t,
        t.parent
          ? "Reviewed the focus assertions"
          : "Inspected the search tests",
        t.parent
          ? "Read Search.a11y.test.tsx"
          : "Read src/components/Search.test.tsx",
      );
      approval(
        t,
        "demo",
        (t.parent ? "npm test -- Search.a11y" : "npm test -- Search") +
          "\n" +
          t.folder,
        (ok) => {
          if (!ok) {
            answer(t, "I skipped the test run.");
            finish(t, "Declined");
            return;
          }
          activity(
            t,
            "Ran 3 tests",
            "npm test -- Search\n✓ blank input\n✓ no matches\n✓ results",
          );
          stream(
            "All three sample cases passed. A blank query shows recent searches, and a query with no matches shows the new empty state.",
            () => finish(t, "Completed"),
          );
        },
      );
    },
  );
}
async function send(t = current, input = box) {
  if (t.readonly) return;
  const s = input.value.trim();
  if (t.busy) {
    if (["Sending", "Uploading", "Reconnecting"].includes(t.status)) return;
    if (!live) finish(t, "Stopped");
    else
      try {
        await api.stop(t.id);
      } catch (e) {
        t.status = e.message;
        update(t);
      }
    return;
  }
  if ((!s && !t.images.length) || t.failed) return;
  const messageId = crypto.randomUUID(),
    { images } = snapshotComposerSend({ prompt: s, images: t.images });
  t.images = [];
  input.value = "";
  t.draft = "";
  if (input === box) size();
  drawImages(t);
  t.log.querySelector("h1")?.remove();
  if (!t.log.children.length) t.title = s.slice(0, 52) || "Screenshots";
  if (!t.parent) {
    threads.splice(threads.indexOf(t), 1);
    threads.unshift(t);
  }
  t.bottom = true;
  t.busy = true;
  t.run = (t.run || 0) + 1;
  t.tools = new Map();
  t.started = performance.now();
  t.phase = "";
  t.status = "Sending";
  const bubble = user(t, s);
  bubble.dataset.id = messageId;
  if (images.length) {
    const photos = el("div", "photos");
    for (const image of optimisticMessageAttachments(images)) {
      const b = button("", () => {
        dialog(image.name);
        opts.append(thumbnail(image, false));
      });
      b.append(thumbnail(image));
      photos.append(b);
    }
    bubble.prepend(photos);
  }
  const receipt = el("div", "delivery");
  receipt.setAttribute("role", "status");
  bubble.append(receipt);
  t.receipts.set(messageId, receipt);
  outbox.send({
    id: t.id,
    folder: t.folder,
    messageId,
    commandId: crypto.randomUUID(),
    text: s || "Review these screenshots.",
    images,
    model: t.model,
    effort: t.effort,
    tier: t.tier,
  });
  follow(t);
  if (document.activeElement !== input) input.focus({ preventScroll: true });
}
const right = $("#second section"),
  rightBox = $("#second textarea"),
  divider = $("#divider");
function secondStatus() {
  $("#second form").hidden = !!second.readonly;
  $("#other").textContent = second.title;
  $("#other").title = second.title;
  statusFor(second, "2", rightBox);
}
function rightControls() {
  $("#model2").replaceChildren(
    ...Array.from($("#model").options, (o) => new Option(o.text, o.value)),
  );
  $("#model2").value = second.model;
  efforts(second.effort, "2");
  $("#folder2").innerHTML = icon("folder-open");
  $("#folder2").append(label(second.folder));
  $("#folder2").title = second.folder;
  drawImages(second);
}
$("#model2").onchange = () => {
  second.model = $("#model2").value;
  second.tier = undefined;
  efforts(null, "2");
  second.effort = $("#effort2").value;
};
$("#effort2").onchange = () => (second.effort = $("#effort2").value);
rightBox.oninput = () => sendState(second, "2", rightBox);
function pin(t) {
  showThreads(false);
  if (t && (t === current || t === second)) {
    focusComposer(t);
    return;
  }
  if (second) {
    second.scroll = right.scrollTop;
    second.draft = rightBox.value;
  }
  second = t;
  body.classList.toggle("split", !!t);
  $("#second").hidden = divider.hidden = !t;
  right.replaceChildren();
  if (!t) {
    document.dispatchEvent(new CustomEvent("onsen-code-options", { detail: "2" }));
    threadSearch.value = "";
    threadLimit = 60;
    $("#images2").replaceChildren();
    rightBox.value = "";
    update(current);
    return;
  }
  if (innerWidth < 1150) rail(true);
  list();
  right.append(t.log);
  rightBox.value = t.draft;
  rightControls();
  secondStatus();
  statusFor(current, "", box);
  $("#jump2").hidden = t.bottom;
  right.scrollTop = t.bottom ? right.scrollHeight : t.scroll;
  if (!t.readonly) rightBox.focus({ preventScroll: true });
  else $("#threads").focus();
}
right.onscroll = () => {
  if (second)
    second.bottom =
      right.scrollHeight - right.scrollTop - right.clientHeight < 36;
  if (second) $("#jump2").hidden = second.bottom;
};
$("#jump2").onclick = () => {
  second.bottom = true;
  right.scrollTop = right.scrollHeight;
};
new ResizeObserver(() => {
  if (second?.bottom) right.scrollTop = right.scrollHeight;
}).observe(right);
const threadIndex = $("#threadIndex"),
  threadSearch = $("#threadSearch");
let threadLimit = 60;
function renderThreads() {
  if (threadIndex.hidden) return;
  const query = threadSearch.value.trim().toLowerCase();
  const rows = $("#threadRows");
  const focused = rows.contains(document.activeElement)
    ? document.activeElement.dataset.thread
    : null;
  const groups = new Map(
    ["Needs attention", "In progress", "This project", "Other projects"].map(
      (name) => [name, []],
    ),
  );
  for (const t of threads) {
    if (
      t === current ||
      ![t.title, t.parent?.title, label(t.folder)].some((x) =>
        x?.toLowerCase().includes(query),
      )
    )
      continue;
    const group =
      t.pending.size || t.failed
        ? "Needs attention"
        : t.busy
          ? "In progress"
          : t.folder === current.folder
            ? "This project"
            : "Other projects";
    groups.get(group).push(t);
  }
  const content = document.createDocumentFragment();
  let count = 0;
  for (const [name, items] of groups) {
    if (!items.length) continue;
    if (count < threadLimit)
      content.append(el("h3", "", name + " · " + items.length));
    for (const t of items.slice(0, Math.max(0, threadLimit - count))) {
      const row = button(
        "",
        () => pin(t),
        t.parent ? "git-branch" : "messages-square",
      );
      row.dataset.thread = t.id;
      row.setAttribute("aria-current", String(t === second));
      const copy = el("span");
      copy.append(
        el("strong", "", t.title),
        el("small", "", t.parent?.title || label(t.folder)),
      );
      row.append(copy, el("small", t.failed ? "failure" : "", threadState(t)));
      content.append(row);
    }
    count += items.length;
  }
  if (!count) content.append(el("p", "muted", "No matching threads"));
  if (count > threadLimit)
    content.append(
      button("Show more", () => {
        threadLimit += 60;
        renderThreads();
        threadSearch.focus();
      }),
    );
  rows.replaceChildren(content);
  if (focused)
    (
      Array.from(rows.children).find((b) => b.dataset.thread === focused) ||
      threadSearch
    ).focus({ preventScroll: true });
}
function showThreads(open) {
  if (open === !threadIndex.hidden) return;
  threadIndex.hidden = !open;
  $("#threads").setAttribute("aria-expanded", String(open));
  right.inert = $("#second footer").inert = open;
  if (open) {
    renderThreads();
    threadSearch.focus();
    threadSearch.select();
  } else {
    $("#threadRows").replaceChildren();
    $("#threads").focus({ preventScroll: true });
  }
}
$("#threads").onclick = () => showThreads(threadIndex.hidden);
threadSearch.oninput = () => {
  threadLimit = 60;
  renderThreads();
  $("#threadRows").scrollTop = 0;
};
threadSearch.onkeydown = (e) => {
  if (e.isComposing) return;
  if (e.key === "Enter") {
    e.preventDefault();
    $("#threadRows button")?.click();
  }
  if (e.key === "ArrowDown") {
    e.preventDefault();
    $("#threadRows button")?.focus();
  }
};
function threadState(t) {
  return t.pending.size ? "Review" : t.failed ? "Retry" : t.status;
}
function linkChild(t) {
  const link = button(
    "",
    () => {
      if (mobile.matches) select(t);
      else pin(t);
    },
    "git-branch",
  );
  link.className = "threadLink";
  link.append(el("span", "", t.title), el("small", "", threadState(t)));
  link.insertAdjacentHTML("beforeend", icon("chevron-right"));
  t.link = link;
  t.parent.log.insertBefore(link, t.parent.progress || null);
}
$("#split").onclick = () => {
  if (second) pin(null);
  else {
    let other =
      threads.find((t) => t.parent === current) ||
      threads.find((t) => t !== current);
    if (!other) {
      other = thread(current.folder);
      list();
    }
    pin(other);
  }
};
$("#unsplit").onclick = () => pin(null);
$("#second form").onsubmit = (e) => {
  e.preventDefault();
  send(second, rightBox);
};
rightBox.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!second.busy) send(second, rightBox);
  }
};
function resizePanes(x) {
  const left = $("main").getBoundingClientRect().left,
    available = innerWidth - left - divider.offsetWidth;
  const min = Math.min(360, available / 2);
  const first = Math.max(min, Math.min(available - min, x - left));
  body.style.setProperty("--ratio", (available - first) / first);
  divider.setAttribute("aria-valuenow", Math.round((first / available) * 100));
}
divider.onpointerdown = (e) => divider.setPointerCapture(e.pointerId);
divider.onpointermove = (e) => {
  if (divider.hasPointerCapture(e.pointerId)) resizePanes(e.clientX);
};
divider.onkeydown = (e) => {
  if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    resizePanes(
      divider.getBoundingClientRect().left + (e.key === "ArrowLeft" ? -28 : 28),
    );
  }
};
divider.ondblclick = () => body.style.removeProperty("--ratio");
let failNext = false;
function thumbnail(image, small = true) {
  const img = el("img", small ? "thumb" : "");
  img.src = image.previewUrl;
  img.alt = image.name;
  return img;
}
function drawImages(t = current) {
  const suffix = t === second ? "2" : "";
  const area = $("#images" + suffix),
    input = suffix ? rightBox : box;
  area.replaceChildren(
    ...t.images.map((image) => {
      const b = button("", () => {
        URL.revokeObjectURL(image.previewUrl);
        t.images = t.images.filter((x) => x !== image);
        drawImages(t);
        sendState(t, suffix, input);
        input.focus();
      });
      b.title = "Remove " + image.name;
      b.setAttribute("aria-label", b.title);
      b.append(thumbnail(image));
      return b;
    }),
  );
}
function attach(files, t) {
  if (!t || t.readonly) return;
  for (const file of files) {
    if (
      !/^image\/(png|jpeg|webp|gif)$/.test(file.type) ||
      !file.size ||
      file.size > 10485760 ||
      t.images.length >= 6
    ) {
      dialog("Image limit");
      opts.textContent =
        "Up to six PNG, JPEG, WEBP or GIF images, at most 10 MB each.";
      break;
    }
    t.images.push({
      previewUrl: URL.createObjectURL(file),
      file,
      type: "image",
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      id: crypto.randomUUID(),
    });
  }
  drawImages(t);
  const input = t === second ? rightBox : box;
  input.oninput();
  input.focus();
}
for (const suffix of ["", "2"]) {
  const input = suffix ? rightBox : box,
    form = input.form,
    owner = () => (suffix ? second : current),
    files = $("#uploads" + suffix);
  let pickerOwner;
  $("#attach" + suffix).onclick = () => {
    pickerOwner = owner();
    files.click();
  };
  files.onchange = (e) => {
    if (!pickerOwner || pickerOwner === owner()) attach(files.files, owner());
    pickerOwner = null;
    files.value = "";
  };
  files.oncancel = () => (pickerOwner = null);
  input.onpaste = (e) => {
    if (e.clipboardData.files.length) {
      e.preventDefault();
      attach(e.clipboardData.files, owner());
    }
  };
  form.ondragover = (e) => {
    e.preventDefault();
    form.classList.add("dropping");
  };
  form.ondragleave = (e) => {
    if (!form.contains(e.relatedTarget)) form.classList.remove("dropping");
  };
  form.ondrop = (e) => {
    e.preventDefault();
    form.classList.remove("dropping");
    attach(e.dataTransfer.files, owner());
  };
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const outbox = new Outbox(
  async (payload, set) => {
    if (!live) {
      const fail = failNext;
      failNext = false;
      if (payload.images.length) {
        await pause(1800);
        set("Sending");
      }
      await pause(700);
      if (fail) throw Error("Simulated network error");
      return { messageId: payload.messageId };
    }
    const attachments = [];
    for (const { id, file } of payload.images) {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => reject(Error("Cannot read image"));
        r.readAsDataURL(file);
      });
      attachments.push({
        id,
        name: file.name,
        type: "image",
        mimeType: file.type,
        sizeBytes: file.size,
        dataUrl,
      });
    }
    const { images, ...rest } = payload;
    return api.send({ ...rest, attachments });
  },
  ({ payload, status }, reason) => {
    const t = threads.find((t) => t.id === payload.id);
    if (!t) return;
    const receipt = t.receipts.get(payload.messageId);
    receipt.dataset.state = status;
    receipt.textContent = status + (reason ? " · " + reason : "");
    t.status = status;
    t.failed = status === "Failed";
    t.busy = !t.failed;
    if (t.failed) {
      receipt.append(
        button("Retry", () => {
          focusComposer(t);
          outbox.retry(payload.messageId);
          follow(t);
        }),
      );
    } else if (status === "Sent") {
      t.status = "Working…";
      if (!live) demo(t);
    }
    update(t, true);
    follow(t);
  },
);
window.addEventListener("online", () => outbox.reconnect());
$("form").onsubmit = (e) => {
  e.preventDefault();
  send();
};
box.onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (!current.busy) send();
  }
};
document.onkeydown = (e) => {
  if (!current || modal.open || e.isComposing) return;
  const key = e.key.toLowerCase();
  if (e.metaKey || e.ctrlKey) {
    const fn = {
      k: $("#search").onclick,
      n: $("#new").onclick,
      b: () => rail(!body.classList.contains("closed")),
      j: () => box.focus(),
    }[key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  }
  if (key === "escape" && body.classList.contains("reviewing")) {
    review(false);
    return;
  }
  if (
    key === "escape" &&
    second &&
    !threadIndex.hidden &&
    e.target.closest("#second")
  ) {
    showThreads(false);
    return;
  }
  if (key === "escape" && document.activeElement.closest("#second") && second) {
    if (second.busy) send(second, rightBox);
    else box.focus();
    return;
  }
  if (e.altKey && e.code === "Digit2" && second) {
    e.preventDefault();
    showThreads(false);
    if (!second.readonly) rightBox.focus();
  }
  if (e.altKey && e.code === "Digit1") {
    e.preventDefault();
    box.focus();
  }
  if (key === "escape") {
    if (second && innerWidth < 1150 && !body.classList.contains("closed"))
      rail(true);
    else if (mobile.matches && !body.classList.contains("closed")) rail(true);
    else if (current.busy && document.activeElement.closest("main")) send();
    else box.focus();
  }
};
api?.events(({ id, type, value }) => {
  const t = threads.find((t) => t.id === id);
  if (!t) return;
  if (type === "ack") {
    if (!t.receipts.has(value)) return;
    outbox.ack(value);
    return;
  }
  if (type === "sending" || type === "reconnecting") {
    const receipt = t.receipts.get(value);
    if (receipt && !["Sent", "Failed"].includes(receipt.dataset.state)) {
      t.status = type === "sending" ? "Sending" : "Reconnecting";
      receipt.dataset.state = receipt.textContent = t.status;
      update(t);
    }
    return;
  }
  if (!t.busy) return;
  if (type === "text") {
    if (!t.messages.has(value.id)) t.messages.set(value.id, answer(t));
    const message = t.messages.get(value.id);
    if (sources.get(message) === value.text) return;
    renderReply(message, value.text);
  }
  if (type === "resolved") {
    const prompt = t.pending.get(value);
    if (prompt?.contains(document.activeElement)) focusComposer(t);
    prompt?.remove();
    t.pending.delete(value);
    update(t);
  }
  if (type === "notice") {
    t.status = value;
    update(t);
  }
  if (type === "child") {
    let child = threads.find((c) => c.source === value.id && c.parent === t);
    if (!child) {
      child = thread(t.folder, value.title);
      child.source = value.id;
      child.parent = t;
      child.readonly = true;
      linkChild(child);
      user(child, value.prompt || value.title);
      child.output = answer(child);
    }
    if (
      child.status === value.status + " · read only" &&
      sources.get(child.output) === value.text
    )
      return;
    const prior = child.status;
    child.status = value.status + " · read only";
    renderReply(child.output, value.text);
    if (child.status !== prior) update(child);
    follow(child);
  }
  if (type === "delta") delta(t, value);
  if (type === "message") {
    if (!t.stream) answer(t, value);
    t.stream = null;
  }
  if (type === "phase") {
    t.phase = value;
    showWork(t);
  }
  if (type === "tool") {
    t.stream = null;
    let item = t.tools.get(value.id);
    if (!item) {
      item = activity(t, value.title, value.info);
      item.querySelector("button").insertBefore(el("small"), item.querySelector("svg:last-child"));
      t.tools.set(value.id, item);
    }
    item.querySelector("small").textContent = value.status;
    item.querySelector("pre").textContent = value.info;
    item.classList.toggle("activeTool", ["running", "pending"].includes(value.status));
  }
  if (type === "approval")
    approval(
      t,
      value.key,
      value.detail,
      (allow) => api.decide(value.key, allow),
      value.canApprove,
    );
  if (type === "diff") {
    t.files = value;
    card(t);
  }
  if (type === "end") {
    if (value.error) answer(t, value.error);
    finish(t, value.status);
  }
  follow(t);
});
function openWorkspace() {
  $("#welcome").hidden = true;
  $("#rail").append($("#railFoot"));
  $("#shell").hidden = false;
}
async function connectCodex(recent) {
  if (threads.some((t) => t.busy)) {
    dialog("Finish the demo first");
    opts.textContent =
      "Stop running sample turns before switching to Codex.";
    return;
  }
  try {
    dialog("Connect local Codex");
    opts.textContent =
      "Choose a trusted project and confirm the plan connection." +
      (current ? " Connecting replaces the demo threads and drafts." : "");
    const requestedProfile = startProfile.value;
    const data = await api.connect(requestedProfile, recent);
    modal.close();
    if (!data) return;
    startProfile.value = requestedProfile;
    if (second) pin(null);
    for (const item of threads)
      for (const image of item.images)
        URL.revokeObjectURL(image.previewUrl);
    for (const row of outbox.rows.values())
      for (const image of row.payload.images)
        URL.revokeObjectURL(image.previewUrl);
    outbox.rows.clear();
    live = true;
    models = data.models;
    recentFolders = data.recentFolders || [];
    $("#model").replaceChildren(
      ...models.map((m) => new Option(m.displayName, m.model)),
    );
    $("#model").value = (
      models.find((m) => m.isDefault) || models[0]
    ).model;
    efforts();
    $("#account").textContent = "ChatGPT · " + data.plan;
    projects.splice(0, projects.length, data.folder);
    threads.length = 0;
    filter = null;
    openWorkspace();
    fresh(data.folder);
  } catch (e) {
    modal.close();
    dialog("Connection unavailable");
    opts.textContent = e.message;
  }
}
function startDemo() {
  openWorkspace();
  projects.push("atlas-web", "field-notes", "orbit-api");
  $("#account").innerHTML = icon("flask-conical") + "Demo mode";
  $("#model").append(
    new Option("GPT-5.4", "gpt-5.4"),
    new Option("GPT-5 mini", "gpt-5-mini"),
  );
  efforts();
  for (const [folder, title, question, reply] of [
    [
      2,
      "API rate limits",
      "Which endpoints need a limit?",
      "Start with sign-in and password recovery. Both accept anonymous traffic.",
    ],
    [
      1,
      "Organize release notes",
      "Group the notes by audience.",
      "I grouped the draft into user-facing changes, migration steps and developer tools.",
    ],
    [
      0,
      "Keyboard shortcuts",
      "What shortcut opens search?",
      "Press ⌘ K on Mac or Ctrl K on Linux and Windows.",
    ],
    [
      1,
      "Weekly digest layout",
      "Suggest a simpler digest.",
      "Lead with the week’s highlight, followed by three short updates and a link to the archive.",
    ],
    [
      0,
      "Refactor navigation",
      "Where should the links live?",
      "Keep the links in a shared configuration so both layouts use the same order.",
    ],
  ]) {
    const t = thread(projects[folder], title);
    user(t, question);
    answer(t, reply);
    t.status = "Completed";
  }
  const child = thread(projects[0], "Accessibility audit");
  user(child, "Review the screen reader experience.");
  answer(
    child,
    "The empty state needs a live status region. Keep focus in the search input so the user can immediately change the query.",
  );
  child.status = "Done";
  const t = thread(projects[0], "Search empty state");
  child.parent = t;
  user(
    t,
    "Add an empty state to search when there are no matches. Keep recent searches visible when the input is blank.",
  );
  answer(t, "I’ll check how the search panel handles those two cases.");
  activity(
    t,
    "Read 3 files and made 2 edits",
    "Read Search.tsx, Recent.tsx, Search.test.tsx\nEdited Search.tsx\nCreated EmptyState.tsx",
  );
  answer(
    t,
    "Search now shows a short hint when nothing matches. Clearing the input brings back recent searches, and screen readers announce the empty state.",
  );
  linkChild(child);
  t.files = fixture;
  card(t);
  answer(t, "Want me to run the search tests?");
  t.status = "Completed";
  select(t);
}
if (api && !api.demoOnly) {
  $("#welcome").hidden = false;
  $("#welcome > div").append($("#railFoot"));
  $("#account").textContent = "Codex setup";
  $("#connect").onclick = () => connectCodex();
  $("#tryDemo").onclick = startDemo;
} else startDemo();
if (!navigator.platform.includes("Mac"))
  document
    .querySelectorAll("kbd")
    .forEach((k) => (k.textContent = k.textContent.replace("⌘", "Ctrl")));
