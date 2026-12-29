# Onsen Code 0.2.0 · personal preview

## Run on a Mac

Clone the repository, open Terminal in its root and run the following with native Node 24, npm and Git on macOS 13 or later. Install Apple Command Line Tools if Git is missing. Network access is needed to install dependencies. The demo needs no account.

```sh
node -p 'process.platform + " " + process.arch'
npm ci
npm test
npm start
```

Quit the app before packaging. Run `npm run mac:arm64` on Apple Silicon or `npm run mac:intel` for the Intel demo. `npm run mac` selects the Node architecture. Output is in dist/ as an `Onsen Code.app` directory under `Onsen Code-darwin-ARCH` and an unsigned ZIP. On Intel the pinned T3 0.1.18 npm launcher lists no darwin-x64 runtime, so the Intel package disables backend controls. Use a native arm64 shell and Node on Apple Silicon. No universal binary is included.

The packaging scripts produce unsigned development builds. The arm64 app executable launched on a development Mac. Run `python3 verify-mac.py arm64` after packaging to check the archive, icon, product name and embedded source. Finder launch on a clean computer, Developer ID signing and notarization remain unverified. Gatekeeper may block them. If blocked, use the source instructions above. Keep macOS protections enabled. A distributable release still needs a Mac build, Developer ID, hardened runtime, notarization and testing. [Electron signing guide](https://www.electronjs.org/docs/latest/tutorial/code-signing).

## Checking for updates

Use **Onsen Code → Check for Updates…** on macOS or the circled arrow at the bottom of the desktop sidebar. The amber dot indicates a newer stable version. Select a row to open the official GitHub releases page. Quit the app after saving your work before replacing it manually. Onsen does not download or run installers.

Checks read the latest public GitHub release for this repository. A commit on main does not count as a release. Use stable tags such as `v0.2.1`. Until a release exists, the app shows “No public release found”. On supported builds, Onsen also runs `codex --version` on its own PATH and compares it locally with the public npm version of `@openai/codex`. Update the matching installation using its original package manager. Terminal and desktop launches can resolve different installations. T3 stays pinned to the app.

**Check on launch** is off by default and saved on this device. Checks do not include prompts, project data or credentials. Signing, notarization and a trusted distribution workflow are still needed before automatic installation.

## Local Codex and MCP

Use the official Codex CLI on PATH. Finder launches also check /opt/homebrew/bin and /usr/local/bin. If using a shell-managed Node installation, launch with npm start from Terminal. Choose **Demo mode → Install or verify T3** or run `npm run setup` from source. The pinned launcher downloads and checks T3 on first installation. Subsequent UI checks test file presence. T3 and Codex are external dependencies for live use.

Onsen Code defaults to a dedicated profile. Run `npm run login` from source or follow the command displayed under Demo mode. Choose **Sign in with ChatGPT** locally. The plug icon opens **MCP connections**. Before connecting you can instead select your trusted standard ~/.codex profile for this session. The same selection applies to subsequent T3 startup. Onsen Code filters the inherited environment and shares ~/.onsen-code/t3 state between profiles. Use only trusted configurations with the official ChatGPT provider. Login, profile settings and OAuth belong to the local CLI. No key fallback or cloud plugin import is offered.

Choose **Check servers** and confirm the native prompt only if you trust the configuration. Discovery can launch stdio programs and contact remote servers. It uses a separate short-lived Codex app-server and paginates mcpServerStatus/list. Only names, tool names, auth and status indicators are passed to the UI. A catalog does not guarantee reachability in a later agent session. Project-scoped settings and environment-dependent servers can differ. Unknown status is left unknown. Discovery does not call tools.

For the dedicated profile use the following commands locally, replacing SERVER with the actual configured name. Use ~/.codex instead for the standard profile.

```sh
CODEX_HOME="$HOME/.onsen-code/codex" codex mcp list
CODEX_HOME="$HOME/.onsen-code/codex" codex mcp add --help
CODEX_HOME="$HOME/.onsen-code/codex" codex mcp login SERVER
```

Login applies to servers supporting OAuth. Authorize in your own browser and recheck. Restart Onsen Code after configuration changes. See [Codex MCP](https://developers.openai.com/codex/mcp/). To start working, select **Demo mode → Connect local Codex**, choose a trusted project and read the consent prompt. Only sends submit turns. Check account limits and permitted tools before sending.
