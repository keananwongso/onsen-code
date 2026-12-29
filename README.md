<p align="center">
  <img src="onsen-code-icon.svg" width="112" alt="">
</p>

<h1 align="center">Onsen Code</h1>

<p align="center">Work with Codex in one pane and follow a subagent in the other.</p>

<p align="center">
  <strong><a href="https://github.com/keananwongso/onsen-code/releases/download/v0.2.1-preview.2/onsen-code-0.2.1-preview.2-mac-arm64-unsigned.dmg">↓ Download for Mac</a></strong>
  · <a href="https://github.com/keananwongso/onsen-code/releases/tag/v0.2.1-preview.2">Release notes</a>
  · <a href="#quick-start">Run from source</a>
</p>

<p align="center"><sub>Apple Silicon · macOS 13+ · Ad-hoc signed preview · Gatekeeper rejects this build. <a href="#quick-start">Run from source</a></sub></p>

![Onsen Code showing a synthetic search task and its diff summary](appearance/light.png)

## Quick start

**Mac preview** — Open the DMG, drag Onsen Code into Applications and eject the disk image. Launch Onsen Code from Applications. If macOS blocks it, keep protections enabled and run from source below. The demo needs no account. [Connect local Codex](https://github.com/keananwongso/onsen-code/blob/v0.2.1-preview.2/RELEASE.md#local-codex-and-mcp) for live sessions.

**From source** — Install Node.js 24 and Git. From a terminal run

```sh
git clone https://github.com/keananwongso/onsen-code.git
cd onsen-code
npm ci
npm test
npm start
```

The desktop source build opens a Codex profile picker. Choose **Local Codex · ~/.codex** to use an existing login, or **Explore demo** for sample projects. The browser preview and Intel demo only support simulated sessions. Screenshots throughout this repository show synthetic data. Connect an eligible ChatGPT account locally only when you want to use Codex. [Mac packaging and profile setup](RELEASE.md) covers Apple Silicon and the Intel demo.

| Two independent approvals | Appearance settings |
| --- | --- |
| ![Split view with separate approval prompts](shots/approvals.png) | ![Slate palette and font settings](appearance/settings.png) |

## Explore the demo

Run `npm run demo` and open http://127.0.0.1:4385 in a browser. This loopback preview serves only the static renderer. Run `node pack.cjs` to generate a standalone onsen-code-demo.html. Neither preview exposes the Electron bridge.

- Use the sliders in the sidebar or Cmd+, for Light, Dark or System mode, four palettes and interface, conversation and code fonts. Use Cmd+Shift+I to search models or Cmd+Shift+E to focus reasoning. In the picker, star favorites or use Cmd+1 through Cmd+9 to select a visible model. Use the arrow keys to navigate, Enter to choose and Escape to dismiss. Ctrl equivalents work where the OS and browser permit.
- Paste, drop or select up to six screenshots in either composer. Remove a preview with its × button. Enter sends, Shift+Enter adds a newline. Demo mode → Fail next send simulates a network failure. Watch both thumbnails move into a single outgoing message, type another draft, then retry. The demo delays image confirmation by 2.5 seconds. Its replies always demonstrate the search test workflow.
- Click the inline Accessibility audit link or the split icon next to Changes at desktop width. In the right header, click **Threads** to search by title, parent or project. Type and press Enter to open the first match, or Escape to return. Pending approvals and delivery failures appear first when they match. The sample parent and accessibility agent have separate transcripts. Drag the divider, pick a different right-hand thread or select the pinned thread in the sidebar to swap them. Alt+1 and Alt+2 focus the two editors. Each pane has its own draft, attachment previews, model, reasoning level, approval status and jump-to-latest control. Focus the divider and press Left or Right to resize with the keyboard, or double-click it to reset. Click the parent name in the subagent header to go back. Send in both panes and approve one command while declining the other.
- Ctrl or Cmd with K opens search, B toggles the sidebar, J focuses the left composer and N creates a thread where the OS allows it. Escape dismisses the top panel or stops a running response. Reduced motion follows the system setting. Scroll away from the end to read without following the stream. Click the down arrow to return.
- Click a changed file for a patch. Click a terminal row to reveal its activity. The project picker starts a new thread when switching folders after a send.

## Working in a thread

The model button combines model, reasoning and speed for each thread. Live options come from the connected Codex provider. Search includes older models, which also appear under **Show more**. When offered, **Fast** may consume your plan faster. The picker shows the provider’s current speed until you choose a speed for that model. **Approvals** opens the thread’s permission status.

- Type `@` and part of a filename to search the connected project. Arrow keys select a result. Enter or Tab inserts its path into the draft. Mentioning a file does not upload its contents. The demo offers example paths only.
- Type `/` at the start of either composer for local actions such as `/model`, `/effort`, `/split`, `/mcp` and `/approvals`. Escape dismisses suggestions.
- During a turn, look below the latest reply for elapsed time and activity reported by T3. Expand a command to inspect it. Choose **Approvals** for the current policy or **Review** to jump to a pending request. The provider decides which actions require approval.
- Replies use Markdown with raw HTML disabled. Remote images and links are shown as labels only.

## Desktop and optional live mode

Use the circled arrow in the desktop sidebar to [check for Onsen, Codex CLI and T3 releases](RELEASE.md#checking-for-updates). Preview builds check for both stable and preview releases. Enable **Check on launch** for notifications. Choose **Download DMG** to save a verified disk image, then quit and replace the app manually.

Use a trusted personal machine with Node 24, npm, Git and the official Codex CLI on PATH. The source distribution includes no signed installer. Use this client locally for personal work.

1. Run `npm ci` then `npm start` for the desktop app. Electron may download its runtime on first launch.
2. For live mode run `npm run setup`. The pinned official t3 package fetches its matching release executable and checks its release checksum. No build of the monorepo is needed.
3. Run `npm run login` on your own machine. Choose **Sign in with ChatGPT** in the official Codex flow using your eligible account. The helper launches `codex login` with a dedicated CODEX_HOME under ~/.onsen-code/codex. Never paste a token or API key into Onsen Code. To sign out, quit Onsen Code and use `CODEX_HOME="$HOME/.onsen-code/codex" codex logout` in a POSIX shell.
4. Start Onsen Code, choose your profile and click **Connect local Codex**, choose a trusted directory and review the native consent prompt. Connection discards the in-memory sample workspace. Confirm the selected model and send only when ready. App startup and connection never submit a turn.

After connecting, Onsen remembers up to six project paths on this Mac. Click a **Recent projects** entry to skip Finder and confirm the connection. The last profile is preselected. After connecting, click **Open** beside another saved project in the sidebar to confirm access with the same profile. The × forgets a shortcut without deleting files. Reopening starts a fresh thread.

Onsen Code requires an authenticated T3 Codex provider of type chatgpt. The account determines model availability, limits and any applicable credits. No key entry, API-key fallback or credential copying is implemented. Login and credentials remain under Codex control. This project uses T3's Codex integration, not an independent third-party OAuth registration or token transfer. Never host the desktop backend or expose its data directories.

On live sends, project context, messages and screenshots may reach OpenAI. T3 starts under your OS user with its own local state in ~/.onsen-code/t3 and can run developer tools. Use a disposable checkout initially. Approval-required mode allows some operations without prompts. Review each prompt. Decline requests lacking enough context. Stop a run if a provider asks a question the client cannot display. Keep ~/.onsen-code private. A folder choice sets working context, not a security boundary.

## How it works

Onsen Code reuses the complete [T3 Code server](https://github.com/pingdotgg/t3code) through its local API. Dependabot checks the official `t3` npm package each weekday and proposes version and lockfile changes for review. After a compatible update lands, run `npm ci` and `npm run setup` to fetch the matching server. A thin custom client keeps streaming and composer state independent in each pane. The server owns provider sessions, the Codex app-server protocol, tool execution, receipts, storage, checkpoints and approvals. The optional source checkout used for analysis is pinned to 128d78c17b4f1de84840153d6060acbb12ff6e4c. There is no dependency on a modified T3 checkout.

- **desktop.cjs, preload.cjs, runtime.cjs** provide sandboxed Electron, a native folder picker, a narrow IPC bridge, consent and environment filtering. The browser demo has no bridge.
- **t3.cjs** spawns the T3 binary on a random loopback port. It supplies a temporary bootstrap envelope on fd 3, verifies the desktop readiness proof, exchanges a local session cookie in the main process and obtains a ticket for the protocol-v2 Effect RPC socket. No cookie or model credential is given to the renderer.
- **harness.cjs** reads server.getConfig, subscribes to the project shell and creates approval-required threads. It persists image bytes with assets.persistChatAttachments before message.dispatch. Thread subscriptions trigger coalesced getThreadProjection reads. The client reconciles assistant messages by ID and surfaces commands, approval requests, child summaries and checkpoint diffs. Decisions use runtime-request.respond, interrupts use run.interrupt. Reconnection is bounded and restores subscriptions. Repeated dispatches reuse the command ID. A closed T3 process requires restarting the desktop session.
- **ui/outbox.js, ui/app.js** snapshot the draft and display local object URLs before file reads or transport. Attempt numbers suppress stale failures. A matching server echo or RPC receipt settles the same row once. Retry retains the image objects and IDs. A failed row must be retried or left in that thread before starting another send there. Removing draft images releases previews. Sent thumbnails remain available for the in-memory transcript until the workspace closes.
- **Scope** is two panes and one visible level of child threads. Demo delegated children accept input. Live children display available parent-projection messages, progress or results read-only, even for delegated children. No separate child-session resume, full lineage history, remote environments, persistent UI outbox, restoration of earlier sessions after restart, or arbitrary tool forms. The host can retain threads and attachments after the UI closes. Recent threads display in batches of 60. Search returns the first 75 matches, so refine the query for older results. This client does not surface all upstream functionality.

## Verification

The Chromium entry point passed the appearance, split view, delayed screenshot, retry and approval simulations. The signed-out T3 smoke test exercised an empty thread and two image uploads. A separate Codex test discovered a synthetic stdio tool without calling it. Those automated checks do not require authenticated inference. A separate Apple Silicon packaged-app test verified a real ChatGPT-authenticated text reply, model discovery and draft retention. That run used a disposable workspace, test automation for folder selection and confirmation, and process-local Codex settings selecting OpenAI with MCP servers, apps, plugins and hooks disabled. Two additional live Electron turns verified a file mention, declining a request, allowing a test file read once, formatted responses and draft retention. Ordinary launches use the selected profile configuration.

- With the demo running, `npm run appearance` covers palette, font and system mode changes, reload, keyboard focus and phone layout. `node bridge-test.cjs` supplies synthetic desktop IPC responses to test profile choice and model-specific effort filtering. `npm run mcp-test` uses an installed Codex CLI and a disposable configuration.

- `npm test` covers out-of-order and duplicate receipts, reconnect, failure and retry, authentication rejection, projection handling, approvals, interruption dispatch replay and expired approvals.
- With the demo running in a separate terminal, `npm run visual` drives Chromium and writes the screenshots in shots/. Set CHROME to your browser executable if it is not /usr/bin/chromium. Two live fixture streams are asserted while typing, resizing, scrolling and swapping drafts. Tests also check mobile navigation, disclosure, simulated failure and exactly one row after retry.
- `npm run desktop-test` exercises the actual sandboxed Electron entry with a temporary profile. `node pack.cjs && node packed-test.cjs` builds and checks the standalone HTML over loopback.
- With the local demo running, `npm run audit` verifies attachment visibility across pane swaps, exact message routing, independent model settings, mobile layout and reduced motion. It then measures five keyboard sends with 800 additional threads and 350 previous exchanges. See [the audit notes](AUDIT.md) for results.
- After setup, `npm run smoke` checks local T3 in a temporary signed-out profile with a separate project, creates an empty thread, replays its command and persists two sample images. No message is dispatched. It leaves a disposable onsen-code-smoke directory in the OS temporary directory.
- Optional parity check with the upstream checkout beside the source under upstream/. Clone the official repo there, fetch the pinned commit and run `node parity.cjs`. This compares the image-only snapshot and thumbnail mapping with the original functions. Tests supply a simple text trimmer for the plain prompt.
- The macOS arm64 development shell and packaged executable launched in local testing. The standalone browser demo passed over loopback. Finder launch on a clean Mac, Developer ID signing and notarization remain unverified.
- **Other unverified paths** include sustained authenticated streaming, native subagent transcripts, recovery during an authenticated run, live diffs, MCP OAuth and remote MCP tool use.

## Licensing and integration references

Onsen Code is an independent MIT-licensed client. It is unaffiliated with OpenAI, Anthropic and T3 Tools. The image send helpers adapt T3 Code's ChatView.logic.ts under the included T3-LICENSE. The T3 executable is acquired separately. Selected Lucide icon paths retain ui/LUCIDE-LICENSE. No Anthropic or T3 brand assets are included.

[Upstream commands](https://github.com/pingdotgg/t3code/blob/128d78c17b4f1de84840153d6060acbb12ff6e4c/packages/client-runtime/src/operations/commands.ts) · [Optimistic reconciliation](https://github.com/pingdotgg/t3code/blob/128d78c17b4f1de84840153d6060acbb12ff6e4c/apps/web/src/components/chat/optimisticUserMessages.ts) · [Subagents](https://github.com/pingdotgg/t3code/blob/128d78c17b4f1de84840153d6060acbb12ff6e4c/docs/user/subagents.md) · [Codex app-server](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md) · [ChatGPT sign-in and consent](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt) · [Separate OAuth app-server option](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server)
