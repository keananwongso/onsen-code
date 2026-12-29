# Onsen Code 0.2.1-preview.2 · Apple Silicon

The current source includes recent project shortcuts and a combined model picker. The published 0.2.1-preview.2 DMG predates both features.

## Run on a Mac

Clone the repository, open Terminal in its root and run the following with native Node 24, npm and Git on macOS 13 or later. Install Apple Command Line Tools if Git is missing. Network access is needed to install dependencies. The demo needs no account.

```sh
node -p 'process.platform + " " + process.arch'
npm ci
npm test
npm start
```

Quit the app before packaging. Run `npm run mac:arm64` on Apple Silicon or `npm run mac:intel` for the Intel demo. `npm run mac` selects the Node architecture. Output is in dist/ as an `Onsen Code.app` directory under `Onsen Code-darwin-ARCH` and an unsigned ZIP. On Intel the pinned T3 0.1.18 npm launcher lists no darwin-x64 runtime, so the Intel package disables backend controls. Use a native arm64 shell and Node on Apple Silicon. No universal binary is included.

On Apple Silicon, run `python3 verify-mac.py arm64` after packaging. With [uv](https://docs.astral.sh/uv/) and ImageMagick installed, run `npm run dmg` to wrap that build in a Finder disk image. The app and Applications shortcut appear side by side. Open the DMG, drag Onsen Code into Applications and eject the disk image.

On macOS the packager applies an ad-hoc signature after copying every resource. The `-unsigned` suffix means no Developer ID. The DMG build requires a valid bundle signature. This preview passed `codesign --verify --deep --strict` but failed Gatekeeper assessment because it lacks Developer ID signing and notarization. Keep protections enabled and use the source instructions above if blocked. The app has launched on a development Mac. A clean Mac install remains unverified.

## Checking for updates

Choose **Onsen Code → Check for Updates…** or the sidebar arrow. Preview builds default to **Preview**, which checks the 100 most recent GitHub releases for newer previews and stable versions. **Stable** checks GitHub’s latest stable release. A push to main alone never triggers an update. Enable **Check on launch** to check each time the app opens. Checks send no prompts, project files or credentials.

When a newer unsigned preview is available, choose **Download DMG** and save it under a new filename. Onsen verifies its size and SHA-256 against GitHub release metadata and reveals the file in Finder. Save work, quit Onsen Code and install manually. A matching digest verifies file integrity. It cannot authenticate the publisher independently of GitHub.

Only Developer ID signed Mac builds can stage updates through Electron and Squirrel.Mac. This requires a matching signed ZIP named `onsen-code-VERSION-mac-arm64.zip` or `onsen-code-VERSION-mac-x64.zip` on tag `vVERSION`. The packaging scripts currently produce development files only. Sign, notarize and test with two signed builds before distributing automatic updates. Never rename an unsigned ZIP to enable installation.

On supported builds, **Download update** stages a verified update for installation on next quit. **Restart to update** asks for confirmation. Background download on launch requires separate opt-in. Codex CLI checks compare the local version with npm. Update Codex through its original package manager. The T3 row compares the version pinned by Onsen with the latest official `t3` npm release. New releases link to upstream notes. After updating Onsen, use **Codex setup → Install or verify T3** to fetch the compatible server.

## Local Codex and MCP

Use the official Codex CLI on PATH. Finder launches also check /opt/homebrew/bin and /usr/local/bin. If using a shell-managed Node installation, launch with npm start from Terminal. In the source build choose **Codex setup → Install or verify T3** or run `npm run setup` from source. The pinned launcher downloads and checks T3 on first installation. Subsequent UI checks test file presence. T3 and Codex are external dependencies for live use.

Onsen Code defaults to a dedicated profile. Run `npm run login` from source or follow the command displayed under Codex setup. Choose **Sign in with ChatGPT** locally. The plug icon opens **MCP connections**. Before connecting you can instead select your trusted standard ~/.codex profile for this session. The same selection applies to subsequent T3 startup. Onsen Code filters the inherited environment and shares ~/.onsen-code/t3 state between profiles. Use only trusted configurations with the official ChatGPT provider. Login, profile settings and OAuth belong to the local CLI. No key fallback or cloud plugin import is offered.

Choose **Check servers** and confirm the native prompt only if you trust the configuration. Discovery can launch stdio programs and contact remote servers. It uses a separate short-lived Codex app-server and paginates mcpServerStatus/list. Only names, tool names, auth and status indicators are passed to the UI. A catalog does not guarantee reachability in a later agent session. Project-scoped settings and environment-dependent servers can differ. Unknown status is left unknown. Discovery does not call tools.

For the dedicated profile use the following commands locally, replacing SERVER with the actual configured name. Use ~/.codex instead for the standard profile.

```sh
CODEX_HOME="$HOME/.onsen-code/codex" codex mcp list
CODEX_HOME="$HOME/.onsen-code/codex" codex mcp add --help
CODEX_HOME="$HOME/.onsen-code/codex" codex mcp login SERVER
```

Login applies to servers supporting OAuth. Authorize in your own browser and recheck. Restart Onsen Code after configuration changes. See [Codex MCP](https://developers.openai.com/codex/mcp/). To start working, select **Connect local Codex** on the welcome screen, choose a trusted project and read the consent prompt. Only sends submit turns. Check account limits and permitted tools before sending.
