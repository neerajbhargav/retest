# Retest

Does this Claude Code bug still happen? Retest replays a bug report against any released version of Claude Code, with a script standing in for Claude. It tells you which release broke it, which release fixed it, and whether the model or Claude Code was at fault. Nothing leaves your machine and no tokens are spent.

<picture>
  <source media="(max-width: 600px)" srcset="results/chart-phone.png">
  <source media="(prefers-color-scheme: dark)" srcset="results/chart-dark.png">
  <img src="results/chart-light.png" width="800" alt="19 bug fixes checked on 34 Claude Code releases, 2.1.316 to 2.1.354. Sixteen go from broken to working in the release Anthropic named. #117229, #104161 and #114451 are still broken on 2.1.354.">
</picture>

```
node retest.mjs list                                 # every bug that has a test
node retest.mjs check 117229 2.1.354                 # does it still happen on this release?
node retest.mjs find 107466 2.1.316 2.1.354          # which release changed it?
node retest.mjs grid 2.1.345 2.1.354 116688 114454   # releases side by side
```

Needs a Mac and Node 22 or newer. Each release is downloaded from npm the first time it's used (about 300 MB).

## Results, December 21, 2026

On 112 issues that are still open, a Claude Code engineer says the bug should be fixed in a named release, and usually asks the reporter to check. I could run 19 such requests on a Mac, one of which has since closed.

- **16 fixes work**, starting in the release the engineer named.
- **1 covers half the report.** [#114451](https://github.com/anthropics/claude-code/issues/114451): a tool added while an MCP server starts is now picked up, but a removed tool is still offered to Claude in 2.1.354.
- **2 don't fix what was reported.** [#117229](https://github.com/anthropics/claude-code/issues/117229): `claude -p` still returns an empty result. [#104161](https://github.com/anthropics/claude-code/issues/104161): an Agent SDK run still promises a wakeup and exits.

Thirteen of the 19 had no answer from any user. Five reporters had given a clear answer, and all five agree with these results.

**Can the search be trusted?** On 29 bugs where Anthropic names the release with the fix, the first release that passes here is the named one 29 times out of 29. The tests never read the named release.

**Model or client?** Because the reply is scripted, anything that differs from it was changed by Claude Code.

| Issue | Put down to | What the test shows |
|---|---|---|
| [#72957](https://github.com/anthropics/claude-code/issues/72957) `\u` escapes turn into characters | the model | Claude Code. Fixed in 2.1.349 |
| [#74389](https://github.com/anthropics/claude-code/issues/74389) icon-font characters go missing | the model | Claude Code passes them through unchanged, so the call was right |
| [#82652](https://github.com/anthropics/claude-code/issues/82652) MCP values arrive as text | both, in two comments | the model. Claude Code corrects it since 2.1.246 |

Raw results are in `results/`.

## How a test works

Each bug in `bugs/` has two parts. `setup` writes the files, settings and the replies "Claude" will give. `judge` looks at what Claude Code did with them. A run is `unclear` when its control step didn't happen. A verdict counts only if the same test fails on one release and passes on another, or if a separate control run passes.

Every run gets a throwaway home folder and is sealed with `sandbox-exec`: it can reach only localhost, and it can't read or write your real home folder or Keychain.

## Limits

- Headless Claude Code on macOS only: `claude -p`, the Agent SDK, plugin commands and MCP. It doesn't test the terminal screen, Desktop, VS Code, Windows or Linux.
- It shows what Claude Code does with a given reply. It can't show how often the real model gives that reply.
- One run per release can miss a flaky bug. #114408 passed by luck on 2 of 26 broken releases, and its reporter also saw it come and go.
- #88172 tests the case the engineer described over a local server. The reporter's own setup, the desktop app over HTTP, isn't covered.
- Tests are written by hand from the report, so a wrong test gives a wrong verdict. For #101420 and #109779 my dates disagree with the reporter's, so neither is counted above.

## Credit

The bugs and many of the reproduction steps come from the people who reported them in the linked issues. #117229 and #104161 run the reporters' own scripts. This is an independent project, not affiliated with Anthropic.

MIT license.
