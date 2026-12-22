// `claude plugin test` prints a long report. Sent to a file it's complete, but sent to a slow pipe the end is
// missing, and the command still exits 0.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

const TESTS = 700;
const countRows = (report) => (report.match(/row \d+ /g) ?? []).length;

export default {
  id: '103055',
  title: 'Plugin test report loses its end',
  namedFix: '2.1.349',

  setup(box) {
    box.writeFolder('plugin', {
      '.claude-plugin/plugin.json': { name: 'big', version: '0.1.0', description: 'd' },
      'hooks/hooks.json': { modules: ['./register.ts'] },
      'hooks/register.ts': `
        import type { Register } from 'claude-code'
        export const register: Register = on => { on('session.start', async ($, e, next) => next(e)) }`,
      'tests/a.test.ts': `
        import { expect, test } from 'claude-code/testing'
        for (let i = 0; i < ${TESTS}; i++) test('row ' + i + ' ' + 'x'.repeat(200), async () => { expect(1).toEqual(1) })`,
    });
    return {
      replies: [],
      script: `
        claude plugin test plugin > to-file.txt 2>&1
        claude plugin test plugin 2>&1 | (sleep 2; cat) > to-pipe.txt`,
    };
  },

  judge(run, box) {
    const toFile = box.read('to-file.txt');
    const toPipe = box.read('to-pipe.txt');
    if (countRows(toFile) < TESTS) return unclear(`even the file is short: ${countRows(toFile)} rows`);
    const complete = countRows(toPipe) >= TESTS && /pass/.test(toPipe.slice(-200));
    const note = `the pipe got ${toPipe.length} of ${toFile.length} bytes`;
    return complete ? works(note) : broken(note);
  },
};
