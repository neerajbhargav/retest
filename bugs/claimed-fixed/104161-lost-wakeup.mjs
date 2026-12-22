// Claude schedules a wakeup and is told it's set. With the Agent SDK and a plain text prompt, the program then
// ends, so the wakeup never comes. This runs the reporter's own script.
//
// Two controls show what does work: the same script with its input kept open, and plain `claude -p`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { releasesFolder } from '../../lib/releases.mjs';
import { broken, say, unclear, useTool, works } from '../../lib/test-kit.mjs';

const scheduleWakeup = () =>
  useTool('ScheduleWakeup', { delaySeconds: 60, reason: 'repro', prompt: 'Say WOKE UP.', noop: false });
const PROMPT = `RETEST Call ScheduleWakeup with delaySeconds 60, reason 'repro', prompt 'Say WOKE UP.'. Then end your turn with the single word: scheduled.`;

const SENT_AS_TEXT = JSON.stringify(PROMPT);
const SENT_AS_STREAM = `(async function* () {
  yield { type: 'user', message: { role: 'user', content: ${JSON.stringify(PROMPT)} }, parent_tool_use_id: null, session_id: '' };
  await new Promise((resolve) => setTimeout(resolve, 135_000)); // stay open until after the wakeup
})()`;

const testSdk = ({ prompt, ...bug }) => ({
  ...bug,
  namedFix: '2.1.299',
  slow: true,

  setup(box) {
    box.write(
      'repro.mjs',
      `import { query } from ${JSON.stringify(installSdk(box.release.version))};

      const options = {
        cwd: ${JSON.stringify(box.project)},
        model: 'sonnet',
        settingSources: [],
        allowedTools: ['ScheduleWakeup'],
        pathToClaudeCodeExecutable: ${JSON.stringify(box.outside('bin/claude'))},
      };
      for await (const { type, message } of query({ prompt: ${prompt}, options })) {
        if (type === 'assistant') for (const block of message.content) console.log(block.type === 'text' ? 'said ' + block.text : 'called ' + block.name);
        if (type === 'user') for (const block of message.content ?? []) if (block.type === 'tool_result') console.log('answer: ' + JSON.stringify(block.content));
      }
      console.log('the program ended');`,
    );
    fs.mkdirSync(box.outside('bin'));
    fs.symlinkSync(box.release.program, box.outside('bin/claude'));
    const wokeUp = (request) =>
      request.messages.length > 3 && JSON.stringify(request.messages.at(-1)).includes('Say WOKE UP.');
    return {
      script: 'node repro.mjs',
      replies: [[scheduleWakeup()], (request) => [say(wokeUp(request) ? 'WOKE UP' : 'scheduled')]],
    };
  },

  judge(run) {
    if (!run.stdout.includes('called ScheduleWakeup'))
      return unclear(`the wakeup was never requested ${run.stderr.slice(0, 200)}`);
    if (run.stdout.includes('said WOKE UP')) return works('the wakeup came');
    if (run.stdout.includes('Next wakeup scheduled'))
      return broken('Claude was told a wakeup was set, then the program ended');
    return works('the wakeup was refused, so Claude knows');
  },
});

/** Each release has a matching SDK: Claude Code 2.1.354 goes with SDK 0.3.354. */
function installSdk(version) {
  const sdkVersion = `0.3.${version.split('.')[2]}`;
  const folder = path.join(releasesFolder, '_sdk', sdkVersion);
  if (!fs.existsSync(path.join(folder, '.ok'))) {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'package.json'), '{ "private": true }');
    const flags = ['--ignore-scripts', '--omit=optional', '--no-audit', '--no-fund', '--loglevel=error'];
    execFileSync('npm', ['install', `@anthropic-ai/claude-agent-sdk@${sdkVersion}`, ...flags], {
      cwd: folder,
      stdio: 'ignore',
    });
    fs.writeFileSync(path.join(folder, '.ok'), '');
  }
  return path.join(folder, 'node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs');
}

export default [
  testSdk({ id: '104161', title: 'An Agent SDK run drops a scheduled wakeup', prompt: SENT_AS_TEXT, timeout: 115_000 }),
  testSdk({
    id: '104161-input-open',
    title: 'Control for #104161: the same script with its input kept open',
    prompt: SENT_AS_STREAM,
    timeout: 170_000,
  }),
  {
    id: '104161-claude-p',
    title: 'Control for #104161: the same wakeup under claude -p',
    namedFix: '2.1.299',
    slow: true,
    timeout: 240_000,

    setup: () => ({ skipPermissions: true, replies: [[scheduleWakeup()], [say('scheduled')]] }),

    judge(run) {
      if (run.timedOut) return unclear('still running at the time limit');
      if (!/wakeup scheduled/i.test(run.toolResult(0))) return unclear(run.toolResult(0).slice(0, 160));
      const cameBack = run.requests.some((request) => JSON.stringify(request.messages.at(-1)).includes('WOKE UP'));
      return cameBack ? works('the wakeup came') : broken('Claude was told a wakeup was set, then the program ended');
    },
  },
];
