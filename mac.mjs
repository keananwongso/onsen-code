import { packager } from "@electron/packager";
import { mkdtemp, cp, readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
const arch = process.argv[2] || process.arch;
if (!["arm64", "x64"].includes(arch)) throw Error("Choose arm64 or x64");
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const dir = await mkdtemp(join(tmpdir(), "onsen-code-build-"));
const out = join(process.cwd(), "dist");
await mkdir(out, { recursive: true });
for (const file of [
  "ui",
  "desktop.cjs",
  "updates.cjs",
  "mac-updater.cjs",
  "preload.cjs",
  "runtime.cjs",
  "mcp.cjs",
  "harness.cjs",
  "t3.cjs",
  "LICENSE",
  "T3-LICENSE",
  "node_modules/markdown-it/dist/browser/markdown-it.umd.min.js",
  "node_modules/markdown-it/LICENSE",
  "node_modules/t3/bin",
  "node_modules/t3/package.json",
])
  await cp(file, join(dir, file), { recursive: true });
await writeFile(
  join(dir, "package.json"),
  JSON.stringify({
    name: pkg.name,
    productName: pkg.productName,
    version: pkg.version,
    main: pkg.main,
    license: pkg.license,
    dependencies: pkg.dependencies,
  }),
);
const [build] = await packager({
  dir,
  out,
  name: "Onsen Code",
  platform: "darwin",
  arch,
  appBundleId: "dev.onsencode.desktop",
  appVersion: pkg.version,
  electronVersion: pkg.devDependencies.electron,
  icon: join(process.cwd(), "Onsen Code.icns"),
  // Seal the complete bundle, including Electron's licenses, before archiving.
  extraResource: [],
  afterCopyExtraResources: [
    async ({ buildPath }) => {
      for (const file of ["LICENSE", "LICENSES.chromium.html"])
        await cp(
          join(buildPath, file),
          join(buildPath, "Onsen Code.app", "Contents", "Resources", "Electron-" + file),
        );
    },
  ],
  osxSign: process.platform === "darwin" && {
    identity: "-",
    identityValidation: false,
    continueOnError: false,
    preAutoEntitlements: false,
    preEmbedProvisioningProfile: false,
    // Ad-hoc builds have no Team ID to bind Electron's nested frameworks to.
    optionsForFile: () => ({
      timestamp: "none",
      hardenedRuntime: false,
      entitlements: [],
    }),
  },
  overwrite: true,
  prune: false,
  asar: false,
  download: process.env.ONSEN_CODE_CACHE
    ? { cacheRoot: process.env.ONSEN_CODE_CACHE }
    : {},
});
const zip = join(
  out,
  "onsen-code-" +
    pkg.version +
    "-mac-" +
    arch +
    (arch === "x64" ? "-demo" : "") +
    "-unsigned.zip",
);
if (process.platform === "darwin")
  execFileSync(
    "/usr/bin/ditto",
    ["-c", "-k", "--sequesterRsrc", "--keepParent", "Onsen Code.app", zip],
    { cwd: build },
  );
else execFileSync("zip", ["-qry", "-FS", zip, "Onsen Code.app"], { cwd: build });
console.log(zip);
