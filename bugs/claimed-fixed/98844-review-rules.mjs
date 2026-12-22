// A team can keep its review rules in REVIEW.md, but /code-review ignored the file. Now it gives Claude commands that
// print the copies on the repository's default branch. The fake Claude runs them, as the real one would.
import { execFileSync } from 'node:child_process';
import { bash, broken, MODEL, unclear, works } from '../../lib/test-kit.mjs';

const testRules = ({ file, ...bug }) => ({
  ...bug,

  setup(box) {
    const [remote, clone] = [box.outside('remote'), box.path('clone')];
    box.write(`${remote}/${file}`, 'Rule RULE-77: flag every swallowed exception.\n');
    box.write(`${remote}/billing/app.js`, 'console.log(1)\n');
    box.commitAll(remote);
    execFileSync('git', ['clone', '-q', remote, clone]);
    execFileSync('git', ['checkout', '-q', '-b', 'RETEST'], { cwd: clone });
    box.write('clone/billing/app.js', 'try { console.log(1) } catch {}\n');
    box.commitAll(clone);
    return {
      replies: [(request) => [bash(commandFor(request) ?? 'echo no command')]],
      script: `cd clone && claude -p '/code-review origin/HEAD..RETEST' --model ${MODEL} --dangerously-skip-permissions </dev/null`,
    };
  },

  judge(run) {
    if (!run.requests.length || !textOf(run.requests[0]).includes('review'))
      return unclear(`no review was started: ${run.stdout}${run.stderr}`);
    if (!commandFor(run.requests[0])) return broken("the review doesn't mention the repository's rules");
    return run.toolResult(0).includes('RULE-77') ? works() : broken(`the command printed: ${run.toolResult(0)}`);
  },
});

const textOf = (request) =>
  request.messages
    .flatMap(({ content }) => (Array.isArray(content) ? content.map((block) => block.text) : content))
    .join('\n');

const commandFor = (request) => textOf(request).match(/^git show \S+REVIEW\.md$/m)?.[0];

export default [
  testRules({ id: '98844', title: "/code-review doesn't read REVIEW.md", namedFix: '2.1.333', file: 'REVIEW.md' }),
  testRules({
    id: '98844-folder',
    title: "/code-review doesn't read a folder's REVIEW.md",
    namedFix: '2.1.334',
    file: 'billing/REVIEW.md',
  }),
];
