// This blocking head script applies only validated preferences before styles paint.
const appearance = (() => {
  const key = "onsen-code.appearance.1";
  const fonts = {
    ui: {
      System: '-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif',
      Humanist: '"Trebuchet MS","Gill Sans",Verdana,sans-serif',
      Classic: 'Georgia,"Times New Roman",serif',
    },
    chat: {
      Book: 'Georgia,"Times New Roman",serif',
      Sans: '-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif',
      Literary:
        '"Iowan Old Style","Palatino Linotype",Palatino,"Liberation Serif",serif',
      Humanist: '"Trebuchet MS",Verdana,sans-serif',
    },
    code: {
      System: "ui-monospace,SFMono-Regular,Consolas,monospace",
      Menlo: 'Menlo,"DejaVu Sans Mono",monospace',
      Courier: '"Courier New",Courier,monospace',
    },
  };
  const presets = {
    linen: "Linen",
    graphite: "Charcoal",
    slate: "Slate",
    orchid: "Orchid",
  };
  const sizes = { ui: [12, 17], chat: [15, 24], code: [11, 19] };
  const defaults = {
    mode: "system",
    theme: "linen",
    ui: "System",
    chat: "Book",
    code: "System",
    uiSize: 14,
    chatSize: 18,
    codeSize: 13,
  };
  let values = { ...defaults },
    persisted = true;
  function apply(input, save = true) {
    const style = document.documentElement.style;
    const next = { ...values, ...input };
    values.mode = ["system", "light", "dark"].includes(next.mode)
      ? next.mode
      : "system";
    values.theme = Object.hasOwn(presets, next.theme) ? next.theme : "linen";
    document.documentElement.dataset.theme = values.theme;
    document.documentElement.dataset.mode = values.mode;
    style.colorScheme = values.mode === "system" ? "light dark" : values.mode;
    for (const k of Object.keys(fonts)) {
      const value = next[k],
        n = next[k + "Size"],
        [min, max] = sizes[k];
      values[k] = Object.hasOwn(fonts[k], value) ? value : defaults[k];
      values[k + "Size"] =
        Number.isInteger(n) && n >= min && n <= max ? n : defaults[k + "Size"];
      style.setProperty("--" + k + "-font", fonts[k][values[k]]);
      style.setProperty("--" + k + "-size", values[k + "Size"] + "px");
    }
    if (save)
      try {
        localStorage.setItem(key, JSON.stringify(values));
        persisted = true;
      } catch {
        persisted = false;
      }
  }
  try {
    apply(JSON.parse(localStorage.getItem(key) || "{}"), false);
  } catch {
    apply(defaults, false);
    persisted = false;
  }
  window.addEventListener("storage", (e) => {
    if (e.key === key)
      try {
        apply(e.newValue ? JSON.parse(e.newValue) : defaults, false);
      } catch {}
  });
  return {
    apply,
    values,
    fonts,
    presets,
    sizes,
    defaults,
    get persisted() {
      return persisted;
    },
  };
})();
