// Runs one bug on one release of Claude Code.
//
//   1. Make a throwaway folder with its own home, project and settings.
//   2. Let the bug's setup() write its files there and script what "Claude" will reply.
//   3. Start the fake Claude and run the real release against it, sealed off from everything else.
//   4. Let the bug's judge() look at what happened, then delete the folder.

import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { createBox, FAKE_API_KEY } from './box.mjs';
import { MARKER, startFakeClaude } from './fake-claude.mjs';
import { getRelease, releasesFolder } from './releases.mjs';
import { sealed } from './seal.mjs';
import { MODEL, unclear } from './test-kit.mjs';

export async function runBug(bug, version) {
  const release = await getRelease(version);
  const box = createBox(release);
  let claude, program;

  try {
    const scenario = await bug.setup(box);
    box.write('~/.claude/settings.json', settingsFor(scenario));
    claude = await startFakeClaude(scenario);
    scenario.afterStart?.(claude.port);

    program = start(commandFor(scenario, release), {
      folder: box.project,
      env: { ...environmentFor(box, claude.port), ...scenario.env },
    });
    const outcome = await program.finish(bug.timeout ?? 60_000);
    if (scenario.waitAfter) await sleep(scenario.waitAfter);

    const run = describe(outcome, claude);
    return { ...judge(bug, run, box), milliseconds: run.milliseconds };
  } finally {
    program?.killLeftovers();
    claude?.close();
    box.remove();
  }
}

function judge(bug, run, box) {
  try {
    return bug.judge(run, box);
  } catch (error) {
    return unclear(`the judge crashed: ${error.message}`);
  }
}

/** A scenario is either a shell script that calls `claude` itself, or replies to a plain `claude -p`. */
function commandFor(scenario, release) {
  if (scenario.script) return ['/bin/sh', '-c', scenario.script];
  const permissions = scenario.skipPermissions ? ['--dangerously-skip-permissions'] : [];
  return [...release.command, '-p', `${MARKER} go`, '--model', MODEL, ...permissions, ...(scenario.args ?? [])];
}

function settingsFor({ settings = {}, skipPermissions }) {
  if (!skipPermissions) return settings;
  return {
    ...settings,
    skipDangerousModePermissionPrompt: true,
    permissions: { defaultMode: 'bypassPermissions', ...settings.permissions },
  };
}

function environmentFor(box, port) {
  return {
    PATH: `${box.commands}:/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin`,
    HOME: box.home,
    TMPDIR: box.outside('tmp'),
    SHELL: '/bin/zsh',
    USER: 'retest',
    LANG: 'en_US.UTF-8',
    TERM: 'xterm-256color',
    // The two lines that swap the real Claude for the scripted one.
    ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}`,
    ANTHROPIC_API_KEY: FAKE_API_KEY,
    DISABLE_AUTOUPDATER: '1',
    DISABLE_TELEMETRY: '1',
    DISABLE_ERROR_REPORTING: '1',
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
  };
}

function start(command, { folder, env }) {
  const nodeFolder = path.dirname(path.dirname(process.execPath));
  const [program, ...args] = sealed(command, { readable: [releasesFolder, nodeFolder] });
  const startedAt = Date.now();
  const child = spawn(program, args, { cwd: folder, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (data) => (stdout += data));
  child.stderr.on('data', (data) => (stderr += data));

  // The program runs in its own process group, so this also stops anything it started and left behind.
  const killLeftovers = () => {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      // Nothing left to stop.
    }
  };

  const finish = (timeout) =>
    new Promise((resolve) => {
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        killLeftovers();
      }, timeout);
      child.on('close', (exitCode) => {
        clearTimeout(timer);
        resolve({ exitCode, timedOut, stdout, stderr, milliseconds: Date.now() - startedAt });
      });
    });

  return { finish, killLeftovers };
}

/** Everything a judge can look at. */
function describe(outcome, claude) {
  const messages = claude.requests.at(-1)?.messages ?? [];
  const toolResults = messages
    .flatMap((message) => (Array.isArray(message.content) ? message.content : []))
    .filter((block) => block.type === 'tool_result')
    .map((block) => ({ text: textOf(block.content), isError: Boolean(block.is_error) }));

  return {
    ...outcome, // exitCode, timedOut, stdout, stderr, milliseconds
    requests: claude.requests, // what Claude Code sent to Claude, in order
    subagentRequests: claude.subagentRequests,
    toolResults,
    toolResult: (index) => toolResults[index]?.text ?? '',
  };
}

const textOf = (content) =>
  typeof content === 'string' ? content : (content ?? []).map((part) => part.text ?? '').join('\n');
