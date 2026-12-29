# Onsen Code interaction audit

## What changed

- **Screenshots across split panes.** The first walkthrough moved a pending image from left to right by selecting the other conversation. The right editor hid the preview but would send the file. Only synthetic data was used. Both editors now show previews, support removal and keep image ownership with the thread. The regression test attaches different images to the two panes, sends from the right and checks the exact filename, model, effort, destination and untouched left draft.
- **Layout.** At 970 px the original sidebar and fixed split left the first pane too narrow. The file card broke words across lines. The sidebar now overlays at intermediate widths, and the split is relative to available space. A keyboard-accessible divider resets on double-click. At 360 px two preview images and the controls fit without horizontal overflow. The selected subagent has its own conversation with a parent link.
- **Motion and focus.** Outgoing messages start nearly opaque, with a four-pixel rise. Reduced motion disables the transition. Activity disclosures expand locally. Sidebar, review and pane changes preserve conversation state. Focus is indicated by the composer and a fine line above the selected pane. Both panes have their own jump control. Escape targets the focused pane.
- **Delivery.** Upload and send have a waiting indicator, a failure has a visible retry action and the same client ID survives retries. A received acknowledgement supersedes an older transport error. A later T3 projection that closes an approval removes its action and invalidates the decision.
- **Large histories.** The initial 800-thread test rendered 808 sidebar buttons, repeatedly scanned for children and took 35.7 ms in one send handler. Grouping child rows and paging recents reduced the count to 63–64. An intermediate run still took 124 ms under variable VM load. The final version defers rebuilding the rail on send and coalesces scrolling to the next frame. Composer clearing and the message bubble remain synchronous.

## Reproduction

Run `npm run visual` and `npm run audit` with the local demo running. The tests use synthetic messages and locally generated screenshots. See [the split view](audit/final-swap.png) and [phone layout](audit/final-phone.png).
