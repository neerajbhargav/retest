# Retest

Does this Claude Code bug still happen? Retest replays a bug report against any released version of Claude Code, with a script standing in for Claude. It tells you which release broke it, which release fixed it, and whether the model or Claude Code was at fault. Nothing leaves your machine and no tokens are spent.

<picture>
  <source media="(max-width: 600px)" srcset="results/chart-phone.png">
  <source media="(prefers-color-scheme: dark)" srcset="results/chart-dark.png">
  <img src="results/chart-light.png" width="800" alt="19 bug fixes checked on 34 Claude Code releases, 2.1.316 to 2.1.354. Sixteen go from broken to working in the release Anthropic named. #117229, #104161 and #114451 are still broken on 2.1.354.">
</picture>

```
node retest.mjs list                            # every bug that has a test
node retest.mjs check 117229                    # does it still happen on the newest release?
node retest.mjs find 107466 2.1.316 2.1.354     # which release changed it?
node retest.mjs grid 2.1.345 2.1.354 116688     # several releases side by side
node retest.mjs selftest                        # can this tool be trusted?
```

Needs a Mac and Node 22 or newer. Each release is downloaded from npm the first time it's used (about 300 MB).

## Results, December 22, 2026

### Fixes Anthropic asked people to check

On many open issues, a Claude Code engineer says the bug should be fixed in a named release and asks the reporter to check. I could run 32 of those requests on a Mac: 19 on December 21, shown in the chart, and 13 more on December 22. One of the 32 has since closed.

- **29 fixes work**, starting in the release the engineer named.
- **1 covers half the report.** [#114451](https://github.com/anthropics/claude-code/issues/114451): a tool added while an MCP server starts is now picked up, but a removed tool is still offered to Claude in 2.1.355.
- **2 don't fix what was reported.** [#117229](https://github.com/anthropics/claude-code/issues/117229): `claude -p` still returns an empty result when Claude answers, runs a tool, and then has nothing more to say. [#104161](https://github.com/anthropics/claude-code/issues/104161): an Agent SDK run still promises a wakeup and exits.

Two of the 29 leave a smaller bug next to the one they fix, still there in 2.1.355:

- [#117271](https://github.com/anthropics/claude-code/issues/117271): editing a file with mixed line endings no longer touches the other lines. But an edited `\r\n` line in a file that mostly uses `\n` still becomes `\n`. And if a file uses only `\r\n` and its first line is 4,095 characters or longer, one edit still turns every line into `\n`. The engineer had named long first lines as a case that was left; the test adds where it starts.
- [#98200](https://github.com/anthropics/claude-code/issues/98200): `claude plugin eval --judge-model haiku[1m]` works now. `--judge-model default` still asks for a model called `default`.

Twenty-six of the 32 had no answer from any user. Five reporters had given a clear answer, and all five agree with these results.

### Open reports, and what the tests add

| Report | What the tests show |
|---|---|
| [#16507](https://github.com/anthropics/claude-code/issues/16507) Glob finds nothing in a linked folder | Worked up to 2.0.46, which could search in two ways. 2.0.47 kept only ripgrep, which skips links unless it's given `--follow`. |
| [#106461](https://github.com/anthropics/claude-code/issues/106461) Glob returns gitignored files | Not a regression. With the documented switch, `**/*.txt` skips an ignored folder and `**/*` doesn't, the same on 2.1.283 and 2.1.354. ripgrep's `--glob` overrides ignore files. |
| [#116148](https://github.com/anthropics/claude-code/issues/116148) False "rate limit" warning | Three wordings, three histories. PR titles were fixed in 2.1.119. That release started the same false alarm for code containing `rate_limited`, which stopped in 2.1.349. Pages that mention the error still set it off. |
| [#97299](https://github.com/anthropics/claude-code/issues/97299) `headersHelper` gets empty SECRET variables | Deliberate since 2.1.238, per the changelog. A server added for the user instead of the project still gets them. |
| [#104677](https://github.com/anthropics/claude-code/issues/104677) An allowed program named `read` is refused | Broke in 2.1.309, as its reporter says. |

### Model or client?

Because the reply is scripted, anything that differs from it was changed by Claude Code.

| Issue | Put down to | What the test shows |
|---|---|---|
| [#72957](https://github.com/anthropics/claude-code/issues/72957) `\u` escapes turn into characters | the model | Claude Code. Fixed in 2.1.349 |
| [#74389](https://github.com/anthropics/claude-code/issues/74389) icon-font characters go missing | the model | Claude Code passes them through unchanged, so the call was right |
| [#82652](https://github.com/anthropics/claude-code/issues/82652) MCP values arrive as text | both, in two comments | the model. Claude Code corrects it since 2.1.246 |

### Can the tool be trusted?

`selftest` runs the 48 tests where Anthropic names the release, and asks whether the bug is there one release earlier and gone on that one. The answer is yes for 47. The exception is #117229, which still happens.

Raw results are in `results/`.

## How a test works

One bug, one file. This is all of [#117290](https://github.com/anthropics/claude-code/issues/117290):

```js
// One reply arrives as three pieces of text. `claude -p` should print all three, but prints only the last.
import { broken, say, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '117290',
  title: 'claude -p keeps only the last piece of an answer',
  namedFix: '2.1.352',

  setup: () => ({ replies: [[say('Mean: '), say('42'), say(' (verified).')]] }),

  judge(run) {
    const printed = JSON.stringify(run.stdout.trim());
    if (!run.stdout.includes('(verified).')) return unclear(`printed ${printed}`);
    return /Mean:\s*42\s*\(verified\)/.test(run.stdout) ? works() : broken(`printed ${printed}`);
  },
};
```

`setup` writes the replies "Claude" will give, plus any files and settings the bug needs. `judge` looks at what Claude Code did with them. A run is `unclear` when its control step didn't happen.

A verdict counts only if the same test gives the other answer on another release, or if a control shows that it can pass. Tests that could do neither were removed. So were tests for behavior the documentation describes as intended, except #97299, which is kept because its second test shows a way around it.

Every run gets a throwaway home folder and is sealed with `sandbox-exec`: it can reach only localhost, and it can't read or write your real home folder or Keychain.

## Where things are

| File | What it does |
|---|---|
| `lib/run.mjs` | One run from start to finish. Read this first |
| `lib/fake-claude.mjs` | The scripted Claude: a small server that speaks Anthropic's Messages API |
| `lib/box.mjs`, `lib/seal.mjs` | The throwaway home folder, and the sandbox around it |
| `lib/releases.mjs` | Finds and downloads any published release |
| `bugs/claimed-fixed/` | Anthropic said on the issue that it should be fixed |
| `bugs/answer-key/` | The changelog names the fix, so the right answer is known |
| `bugs/open/` | Still open, with no fix named |
| `bugs/model-or-client/` | Was it Claude or Claude Code? |

## Limits

- Headless Claude Code on macOS only: `claude -p`, the Agent SDK, plugin commands and MCP. It doesn't test the terminal screen, Desktop, VS Code, Windows or Linux.
- It shows what Claude Code does with a given reply. It can't show how often the real model gives that reply. #117229 needs Claude to stay silent twice, because Claude Code asks once more before it gives up.
- One run per release can miss a bug that comes and goes. #114408 passed by luck on 2 of 26 broken releases in the chart, and on 16 of 26 when the machine was busy. Its test now runs five times, and one failure counts as broken. On fixed releases it passed 288 of 288 runs.
- The #98984 tests read the request Claude Code sends. They can't show what Bedrock, Vertex or Mantle do with it.
- #88172 tests the case the engineer described over a local server. The reporter's own setup, the desktop app over HTTP, isn't covered. #11927 covers one of several cases in its thread.
- Tests are written by hand from the report, so a wrong test gives a wrong verdict. While tidying this code I gave a folder too long a name and #114454 went from fixed to broken on every release. Comparing against the earlier results caught it.

## Credit

The bugs and many of the reproduction steps come from the people who reported them in the linked issues. #117229 and #104161 run the reporters' own scripts. On #16507 @sophia-ai-dev had already found the missing `--follow`, and on #116148 @nathaniel-may had already found the `rate_limited` case. The releases where each one started and stopped are what these tests add. This is an independent project, not affiliated with Anthropic.

MIT license.
