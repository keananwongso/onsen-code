// Shared controls, scoped to the composer and the thread that opened the menu.
function showAppearance() {
  dialog("Appearance");
  modal.classList.add("appearance");
  const render = () => {
    opts.replaceChildren();
    const heading = (name) => opts.append(el("h3", "", name));
    const active = (e, on) => e.setAttribute("aria-pressed", String(on));
    heading("Mode");
    const modes = el("div", "modes");
    for (const [mode, name, glyph] of [
      ["light", "Light", "sun"],
      ["dark", "Dark", "moon"],
      ["system", "System", "monitor"],
    ]) {
      const b = button(name, () => change({ mode }), glyph);
      b.dataset.mode = mode;
      modes.append(b);
    }
    opts.append(modes);
    heading("Palette");
    const palettes = el("div", "palettes");
    for (const [key, name] of Object.entries(appearance.presets)) {
      const b = button("", () => change({ theme: key }));
      b.dataset.preset = key;
      const mini = el("span", "mini");
      mini.append(el("i"), el("i"), el("i"));
      b.append(mini, el("span", "", name));
      palettes.append(b);
    }
    opts.append(palettes);
    heading("Typography");
    for (const [k, name] of [
      ["ui", "Interface"],
      ["chat", "Conversation"],
      ["code", "Code"],
    ]) {
      const line = el("div", "typeRow"),
        label = el("label", "", name),
        select = el("select");
      select.id = "type-" + k;
      label.htmlFor = select.id;
      for (const font of Object.keys(appearance.fonts[k]))
        select.add(new Option(font, font));
      select.onchange = () => change({ [k]: select.value });
      const step = el("div", "stepper"),
        out = el("output");
      out.id = k + "Size";
      for (const delta of [-1, 1]) {
        const b = button(delta === 1 ? "+" : "−", () =>
          change({ [k + "Size"]: appearance.values[k + "Size"] + delta }),
        );
        b.setAttribute(
          "aria-label",
          (delta === 1 ? "Increase " : "Decrease ") +
            name.toLowerCase() +
            " size",
        );
        if (delta === 1) step.append(out);
        step.append(b);
      }
      line.append(label, select, step);
      opts.append(line);
    }
    const sample = el("div", "sample");
    sample.append(
      el("span", "", "Search the archive"),
      el("code", "", "const results = find(query)"),
    );
    const bottom = el("div", "settingsEnd");
    bottom.append(
      button("Restore defaults", () => change(appearance.defaults)),
      el("span", "saveLabel"),
    );
    opts.append(sample, bottom);
    function change(patch) {
      if (patch) appearance.apply(patch);
      for (const b of modes.children)
        active(b, b.dataset.mode === appearance.values.mode);
      for (const b of palettes.children)
        active(b, b.dataset.preset === appearance.values.theme);
      for (const [k, [min, max]] of Object.entries(appearance.sizes)) {
        const size = appearance.values[k + "Size"],
          out = $("#" + k + "Size");
        $("#type-" + k).value = appearance.values[k];
        out.textContent = size + " px";
        out.previousSibling.disabled = size <= min;
        out.nextSibling.disabled = size >= max;
      }
      $(".saveLabel").textContent = appearance.persisted
        ? "Saved on this device"
        : "This session only";
    }
    change();
  };
  render();
}
$("#settings").onclick = showAppearance;
modal.addEventListener("close", () => {
  if (!modal.open) modal.classList.remove("appearance", "connections");
});
const pickerMenu = el("div", "popover");
pickerMenu.hidden = true;
pickerMenu.setAttribute("role", "menu");
pickerMenu.id = "choices";
body.append(pickerMenu);
let picker = null;
const descriptions = {
  none: "No extra reasoning",
  minimal: "Very short reasoning",
  low: "Quick, focused tasks",
  medium: "Balanced for everyday coding",
  high: "More time for complex changes",
  xhigh: "Deep reasoning for hard problems",
  max: "Highest available reasoning",
};
function meter(value, options) {
  const glyph = el("span", "meter"),
    n = options.indexOf(value);
  const active =
    value === "none"
      ? 0
      : Math.round(1 + (3 * n) / Math.max(options.length - 1, 1));
  for (let i = 0; i < 4; i++) glyph.append(el("i", i < active ? "filled" : ""));
  glyph.setAttribute("aria-hidden", "true");
  return glyph;
}
function updatePickers(suffix) {
  for (const k of ["model", "effort"]) {
    const selector = $("#" + k + suffix),
      b = $("#" + k + suffix + "Button");
    b.hidden = selector.options.length === 0;
    const display = selector.selectedOptions[0]?.text || "Default";
    b.setAttribute(
      "aria-label",
      (k === "model" ? "Model" : "Effort") +
        " · " +
        display +
        (suffix ? " · right pane" : ""),
    );
    b.title = display;
    b.replaceChildren();
    if (k === "effort")
      b.append(
        meter(
          selector.value,
          Array.from(selector.options, (x) => x.value),
        ),
      );
    b.append(el("span", "pickLabel", display));
    b.insertAdjacentHTML("beforeend", icon("chevron-down"));
  }
}
function dismissPicker(restore = false) {
  if (!picker) return;
  const b = picker.button;
  picker = null;
  b.setAttribute("aria-expanded", "false");
  pickerMenu.hidden = true;
  pickerMenu.replaceChildren();
  if (restore) b.focus({ preventScroll: true });
}
function positionPicker() {
  if (!picker) return;
  const rect = picker.button.getBoundingClientRect();
  if (!rect.width) {
    dismissPicker();
    return;
  }
  pickerMenu.style.maxHeight = Math.max(90, rect.top - 22) + "px";
  pickerMenu.style.left =
    Math.max(
      8,
      Math.min(
        innerWidth - pickerMenu.offsetWidth - 8,
        rect.right - pickerMenu.offsetWidth,
      ),
    ) + "px";
  pickerMenu.style.bottom = innerHeight - rect.top + 8 + "px";
}
function openPicker(k, suffix) {
  const t = suffix ? second : current,
    b = $("#" + k + suffix + "Button"),
    s = $("#" + k + suffix);
  if (!t || t.readonly || !s.options.length || modal.open) return;
  if (picker?.button === b) {
    dismissPicker(true);
    return;
  }
  dismissPicker();
  picker = { owner: t, button: b, suffix };
  const label = k === "model" ? "Model" : "Reasoning effort";
  pickerMenu.setAttribute("aria-label", label);
  b.setAttribute("aria-expanded", "true");
  const head = el("div", "menuHeader", label);
  head.append(el("span", "", live ? "Codex" : "Demo"));
  pickerMenu.append(head);
  const values = Array.from(s.options, (o) => o.value);
  for (const option of s.options) {
    const row = button("", () => {
      if (picker?.owner !== (suffix ? second : current)) return dismissPicker();
      s.value = option.value;
      s.dispatchEvent(new Event("change"));
      updatePickers(suffix);
      dismissPicker(true);
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        b.animate([{ transform: "scale(.96)" }, { transform: "scale(1)" }], {
          duration: 160,
        });
    });
    row.setAttribute("role", "menuitemradio");
    row.setAttribute("aria-checked", String(option.selected));
    row.tabIndex = -1;
    if (k === "effort") row.append(meter(option.value, values));
    const copy = el("span", "menuCopy");
    copy.append(el("strong", "", option.text));
    if (k === "effort" && descriptions[option.value])
      copy.append(el("small", "", descriptions[option.value]));
    row.append(copy);
    if (option.selected) row.insertAdjacentHTML("beforeend", icon("check"));
    pickerMenu.append(row);
  }
  pickerMenu.hidden = false;
  positionPicker();
  pickerMenu
    .querySelector("[aria-checked=true]")
    ?.focus({ preventScroll: true });
  pickerMenu
    .querySelector("[aria-checked=true]")
    ?.scrollIntoView({ block: "nearest" });
}
for (const suffix of ["", "2"]) {
  for (const k of ["model", "effort"]) {
    const b = $("#" + k + suffix + "Button");
    b.setAttribute("aria-controls", "choices");
    b.onclick = () => openPicker(k, suffix);
    b.onkeydown = (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openPicker(k, suffix);
      }
    };
  }
  updatePickers(suffix);
}
window.addEventListener("resize", positionPicker);
document.addEventListener("onsen-code-options", (e) => {
  if (picker && picker.owner !== (picker.suffix ? second : current))
    dismissPicker();
  updatePickers(e.detail);
});
document.addEventListener(
  "pointerdown",
  (e) => {
    if (
      picker &&
      !pickerMenu.contains(e.target) &&
      !picker.button.contains(e.target)
    )
      dismissPicker();
  },
  true,
);
document.addEventListener(
  "keydown",
  (e) => {
    if (e.isComposing || modal.open) return;
    const key = e.key.toLowerCase();
    const use = (fn) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      fn();
    };
    if ((e.metaKey || e.ctrlKey) && key === ",")
      return use(() => {
        dismissPicker();
        showAppearance();
      });
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && ["i", "e"].includes(key))
      return use(() =>
        openPicker(
          key === "i" ? "model" : "effort",
          picker?.suffix ?? (e.target.closest("#second") ? "2" : ""),
        ),
      );
    if (!picker) return;
    if (key === "escape" || key === "tab")
      return use(() => dismissPicker(true));
    const rows = [...pickerMenu.querySelectorAll("button")],
      i = rows.indexOf(document.activeElement);
    if (["home", "end", "arrowdown", "arrowup"].includes(key))
      use(() =>
        rows[
          key === "home"
            ? 0
            : key === "end"
              ? rows.length - 1
              : (i + (key === "arrowdown" ? 1 : -1) + rows.length) % rows.length
        ].focus(),
      );
  },
  true,
);

const profiles = {
  dedicated: "Onsen Code · ~/.onsen-code/codex",
  standard: "Local Codex · ~/.codex",
};
const startProfile = $("#startProfile");
for (const [id, name] of Object.entries(profiles))
  startProfile.add(new Option(name, id));
function showRecentProjects(items) {
  const list = $("#recents");
  list.replaceChildren(el("small", "", "Recent projects"));
  list.hidden = !items.length;
  $("#connect").lastChild.textContent = items.length ? "Open another folder" : "Connect local Codex";
  for (const {folder} of items) {
    const open = button("", () => connectCodex(folder), "folder");
    const name = el("span");
    name.append(el("strong", "", label(folder)), el("small", "", folder));
    open.title = folder;
    open.append(name);
    const forget = button("", async () => {
      showRecentProjects(await api.forgetProject(folder));
    }, "x");
    forget.title = "Forget " + label(folder);
    forget.setAttribute("aria-label", forget.title);
    const row = el("div", "row");
    row.append(open, forget);
    list.append(row);
  }
}
if (api?.recentProjects && !api.demoOnly) {
  api.recentProjects().then((items) => {
    if (items.length && !live && !startProfile.matches(":focus"))
      startProfile.value = items[0].profile;
    showRecentProjects(items);
  });
}
$("#connections").onclick = () => {
  dialog("MCP connections");
  modal.classList.add("connections");
  const info = (text) => opts.append(el("p", "muted", text));
  const results = el("div");
  const show = (rows) => {
    results.replaceChildren();
    if (!rows.length)
      results.append(el("p", "", "No servers returned for this profile."));
    for (const row of rows) {
      const detail = el("details"),
        summary = el("summary", "", row.name);
      const status = row.failed
        ? "Discovery failed"
        : row.state ||
          (row.tools.length ? "Catalog returned" : "No runtime status");
      summary.append(el("small", "muted", status));
      detail.append(summary);
      const auth =
        {
          notLoggedIn: "Sign-in required",
          oAuth: "OAuth",
          bearerToken: "Bearer authentication",
          unsupported: "OAuth unsupported",
          unknown: "Unknown",
        }[row.auth] || "Unknown";
      detail.append(
        el("p", "muted", auth + " · " + row.tools.length + " tools"),
      );
      if (row.tools.length) detail.append(el("code", "", row.tools.join("\n")));
      if (
        row.auth === "notLoggedIn" &&
        /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(row.name)
      )
        detail.append(el("code", "", prefix() + "codex mcp login " + row.name));
      results.append(detail);
    }
  };
  const prefix = () =>
    startProfile.value === "standard"
      ? 'CODEX_HOME="$HOME/.codex" '
      : 'CODEX_HOME="$HOME/.onsen-code/codex" ';
  if (!api || api.demoOnly) {
    info(
      "Demo · sample servers only. Discovery requires a supported desktop build.",
    );
    show([
      {
        name: "local-notes",
        auth: "unsupported",
        tools: ["search_notes", "list_tags"],
        state: "Sample catalog",
      },
      {
        name: "team-tracker",
        auth: "notLoggedIn",
        tools: [],
        state: "Sample OAuth",
      },
    ]);
    opts.append(results);
    info(
      "In the desktop app, choose a local Codex profile and check its servers. ChatGPT cloud connectors are separate.",
    );
    return;
  }
  const profile = el("select");
  profile.setAttribute("aria-label", "Codex profile");
  for (const [id, name] of Object.entries(profiles))
    profile.add(new Option(name, id));
  profile.value = startProfile.value;
  profile.disabled = live;
  opts.append(el("strong", "", "Codex profile"), profile);
  info(
    live
      ? "This session is using the selected profile. Restart to change it."
      : "Applies to discovery and the next Codex connection. The local Codex profile uses its existing configuration, including trusted servers. No credentials are copied.",
  );
  const examples = el("code");
  function refreshExamples() {
    examples.textContent =
      prefix() + "codex mcp list\n" + prefix() + "codex mcp login SERVER";
  }
  profile.onchange = () => {
    startProfile.value = profile.value;
    results.replaceChildren();
    refreshExamples();
  };
  const scan = button(
    "Check servers",
    async () => {
      const requested = startProfile.value;
      scan.disabled = true;
      profile.disabled = true;
      scan.textContent = "Checking…";
      try {
        const rows = await api.discover(requested);
        if (rows && requested === startProfile.value && results.isConnected)
          show(rows);
      } catch (e) {
        results.textContent = e.message;
      } finally {
        scan.disabled = false;
        profile.disabled = live;
        scan.textContent = "Check servers";
      }
    },
    "refresh-cw",
  );
  scan.classList.add("primary");
  opts.append(scan, results);
  info(
    "Checking can launch configured stdio processes or contact HTTP servers. Only check trusted profiles. Tool names are listed without executing tools.",
  );
  opts.append(el("h3", "", "Configure in Terminal"));
  refreshExamples();
  opts.append(examples);
  info(
    "Use codex mcp add to register a server. For OAuth, replace SERVER with its name, complete authorization in the browser, then recheck. Restart Onsen Code after configuration changes.",
  );
};

if (api?.checkUpdates) {
  const trigger = $("#updates"),
    preference = "onsen-code.check-updates",
    channelKey = "onsen-code.update-channel";
  const names = { app: "Onsen Code", codex: "Codex CLI", t3: "T3 Code server" };
  const panel = el("div", "updatePanel");
  const channel = el("select");
  channel.add(new Option("Stable", "stable"));
  channel.add(new Option("Preview", "preview"));
  const channelLabel = el("label", "", "Release channel");
  channelLabel.append(channel);
  const results = el("div");
  results.setAttribute("role", "status");
  const refresh = button("Check again", () => check(), "refresh-cw");
  const automatic = el("input"),
    background = el("input");
  automatic.type = background.type = "checkbox";
  const label = el("label");
  label.append(automatic, "Check on launch");
  const downloadLabel = el("label");
  downloadLabel.append(background, "Download on launch and install on quit");
  downloadLabel.hidden = true;
  const action = button("", applyUpdate);
  action.className = "primary";
  const status = el("div", "updateStatus");
  status.setAttribute("role", "status");
  const progress = el("progress");
  progress.setAttribute("aria-label", "Downloading app update");
  action.hidden = progress.hidden = true;
  const note = el(
    "p",
    "muted",
    api.demoOnly
      ? "Checks GitHub for app releases. This Intel build is demo only."
      : "Checks GitHub for Onsen and npm for Codex and T3. Onsen pins a compatible T3 version. Update Codex with your package manager.",
  );
  panel.append(
    channelLabel,
    results,
    status,
    progress,
    action,
    refresh,
    label,
    downloadLabel,
    note,
  );
  let checked = false,
    checking = false,
    state = "idle",
    appRow,
    badge = "Check for updates";
  try {
    const stored = localStorage.getItem(preference);
    automatic.checked = stored === "yes" || stored === "download";
    background.checked = stored === "download";
    if ((localStorage.getItem(channelKey) ?? (api.previewBuild ? "preview" : "stable")) === "preview")
      channel.value = "preview";
  } catch {}
  channel.onchange = () => {
    try {
      localStorage.setItem(channelKey, channel.value);
    } catch {
      note.textContent = "Channel changed for this session only.";
    }
    check();
  };
  automatic.onchange = background.onchange = () => {
    background.disabled = !automatic.checked;
    if (!automatic.checked) background.checked = false;
    try {
      localStorage.setItem(
        preference,
        background.checked ? "download" : automatic.checked ? "yes" : "no",
      );
    } catch {
      note.textContent = "Could not save this preference.";
    }
  };
  function showState(next) {
    state = next;
    const downloading = state === "downloading" || state === "saving",
      ready = state === "ready";
    channel.disabled = refresh.disabled = checking || downloading || ready;
    progress.hidden = !downloading;
    action.hidden =
      checking ||
      downloading ||
      !(ready || appRow?.canDownload || appRow?.canSaveDmg);
    action.textContent = ready
      ? "Restart to update"
      : appRow?.canDownload
        ? "Download update"
        : "Download DMG";
    downloadLabel.hidden = !appRow?.supportsDownload;
    background.disabled = !automatic.checked;
    const messages = {
      downloading:
        "Downloading in the background. The update will install when you quit.",
      ready:
        "Update ready. Save your work and restart now, or install on next quit.",
      saving: "Saving the disk image…",
      saved: "Download complete. Open the DMG in Finder to install manually.",
      error:
        "Download failed. Try again or select Onsen Code to view releases on GitHub.",
    };
    status.textContent =
      messages[state] ||
      (appRow?.available &&
        (appRow.canDownload
          ? "The downloaded update will install when you quit."
          : appRow.canSaveDmg
            ? "Download the unsigned disk image and install manually."
            : "Manual update required. Select Onsen Code to view releases on GitHub.")) ||
      "";
    const title = downloading
      ? "Downloading update"
      : ready
        ? action.textContent
        : badge;
    trigger.title = title;
    trigger.setAttribute("aria-label", title);
    trigger.classList.toggle(
      "available",
      downloading || ready || badge !== "Check for updates",
    );
  }
  api.onUpdateState?.(showState);
  async function applyUpdate() {
    if (state === "ready") {
      action.disabled = true;
      try {
        await api.restartUpdate();
      } catch {
        status.textContent = "Could not restart. Save your work and try again.";
      } finally {
        action.disabled = false;
      }
    } else if (appRow?.canDownload || appRow?.canSaveDmg) {
      showState(appRow.canDownload ? "downloading" : "saving");
      try {
        if (appRow.canDownload) await api.downloadUpdate(channel.value);
        else showState((await api.saveDmg(channel.value)) ? "saved" : "idle");
      } catch {
        showState("error");
      }
    }
  }
  async function check(launch = false) {
    if (refresh.disabled) return;
    checking = true;
    appRow = null;
    badge = "Check for updates";
    showState("idle");
    results.textContent = "Checking for updates…";
    try {
      const rows = await api.checkUpdates(channel.value);
      appRow = rows.find((row) => row.id === "app");
      results.replaceChildren();
      for (const row of rows) {
        const item = button("", async () => {
          try {
            await api.openRelease(row.id);
          } catch {
            note.textContent = "Could not open the release page.";
          }
        });
        const copy = el("span");
        copy.append(
          el("strong", "", names[row.id]),
          el(
            "small",
            "",
            [
              row.id === "t3" ? "Pinned " + row.installed : row.installed || "Unknown",
              row.latest && row.latest !== row.installed
                ? "Latest " + row.latest
                : "",
              row.status,
            ]
              .filter(Boolean)
              .join(" · "),
          ),
        );
        item.append(copy, el("span", "spacer"), iconLink());
        item.title = "View " + names[row.id] + " releases on GitHub";
        item.classList.toggle("available", !!row.available);
        results.append(item);
      }
      const available = rows.filter((r) => r.available);
      badge = available.length
        ? "New releases · " + available.map((row) => names[row.id]).join(", ")
        : "Check for updates";
      checked = true;
    } catch {
      results.textContent = "Updates unavailable. Try again.";
    } finally {
      checking = false;
      showState(state === "idle" ? appRow?.updateState || "idle" : state);
    }
    if (launch && background.checked && appRow?.canDownload && state === "idle")
      applyUpdate();
  }
  function iconLink() {
    const arrow = el("span", "", "↗");
    arrow.setAttribute("aria-hidden", "true");
    return arrow;
  }
  function showUpdates(force = false) {
    if (modal.open && !panel.isConnected) return;
    dismissPicker();
    if (!modal.open) dialog("Updates");
    opts.append(panel);
    if (force || !checked) check();
  }
  trigger.hidden = false;
  trigger.onclick = () => showUpdates();
  api.onUpdates(() => showUpdates(true));
  if (automatic.checked) check(true);
}

// Keep typing focus in the composer. A late project lookup cannot replace a newer menu.
for (const input of [box, rightBox]) {
  const suffix = input === box ? "" : "2";
  const owner = () => suffix ? second : current;
  const menu = el("div", "popover suggestions");
  menu.id = "suggestions" + suffix;
  menu.hidden = true;
  menu.setAttribute("role", "listbox");
  input.setAttribute("aria-controls", menu.id);
  input.setAttribute("aria-autocomplete", "list");
  input.closest("footer").append(menu);
  let revision = 0, selected = 0, timer, rows = [];
  function close() {
    revision++;
    clearTimeout(timer);
    input.removeAttribute("aria-activedescendant");
    menu.hidden = true;
    rows = [];
  }
  function highlight(index) {
    selected = index;
    rows.forEach((row, i) => row.setAttribute("aria-selected", String(i === index)));
    input.setAttribute("aria-activedescendant", rows[index].id);
    rows[index].scrollIntoView({ block: "nearest" });
  }
  function suggest() {
    close();
    const t = owner(), end = input.selectionStart;
    if (!t || input.selectionEnd !== end || document.activeElement !== input) return;
    const text = input.value;
    const match = /(?:^|\s)(@[^\s@]*$)|^(\/[a-z-]*)$/i.exec(text.slice(0, end));
    if (!match) return;
    const token = match[1] || match[2], query = token.slice(1);
    const start = end - token.length, request = revision;
    function valid() {
      return request === revision && owner() === t && text === input.value && input.selectionStart === end;
    }
    function render(items, empty) {
      if (!valid()) return;
      menu.hidden = false;
      menu.replaceChildren(el("div", "menuHeader", match[1] ? "Project files" : "Commands"));
      rows = items.map(([label, action], i) => {
        const row = button(label, () => {
          if (!valid()) return;
          close();
          const path = /\s/.test(label) ? JSON.stringify(label) : label;
          input.setRangeText(action ? "" : "@" + path + " ", start, end, "end");
          input.dispatchEvent(new Event("input"));
          action?.();
        }, match[1] ? "file-code" : "chevron-right");
        row.id = menu.id + "-" + i;
        row.setAttribute("role", "option");
        row.tabIndex = -1;
        row.onmousedown = (e) => e.preventDefault();
        return row;
      });
      if (!rows.length) menu.append(el("div", "menuHeader muted", empty));
      else {
        menu.append(...rows);
        highlight(0);
      }
    }
    if (match[2]) {
      const commands = [
        ["/new", () => suffix ? pin(thread(t.folder)) : fresh(t.folder)],
        ["/search", () => $("#search").click()],
        ["/model", () => openPicker("model", suffix)],
        ["/effort", () => openPicker("effort", suffix)],
        ["/split", () => $("#split").click()],
        ["/settings", showAppearance],
        ["/mcp", () => $("#connections").click()],
      ];
      if (live) commands.push(["/approvals", () => $("#status" + suffix + " .approvals").click()]);
      if (t.busy) commands.unshift(["/stop", () => send(t, input)]);
      const found = commands.filter(([name]) => name.startsWith(token.toLowerCase()));
      if (found.length) render(found);
      return;
    }
    render([], "Searching…");
    timer = setTimeout(async () => {
      try {
        const files = live ? await api.files(t.folder, query)
          : fixture.map(([path]) => path).filter((path) => path.toLowerCase().includes(query.toLowerCase()));
        render(files.map((path) => [path]), "No matching files");
      } catch {
        render([], "File search unavailable");
      }
    }, 65);
  }
  input.addEventListener("input", (e) => e.isComposing ? close() : suggest());
  input.addEventListener("blur", close);
  input.addEventListener("click", suggest);
  input.addEventListener("keydown", (e) => {
    if (menu.hidden || e.isComposing) return;
    if (e.key === "Escape") close();
    else if (rows.length && ["ArrowUp", "ArrowDown"].includes(e.key))
      highlight((selected + (e.key === "ArrowUp" ? -1 : 1) + rows.length) % rows.length);
    else if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
      if (rows.length) rows[selected].click();
      else if (e.key === "Tab") { close(); return; }
    } else {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) close();
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
}
