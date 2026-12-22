// The same loss as #103055, with `claude plugin test --file` and 2,000 tests.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

const TESTS = 2000;
const countRows = (report) => (report.match(/row \d+: /g) ?? []).length;

export default {
  id: '109252',
  title: 'plugin test --file loses the end of its report',
  namedFix: '2.1.349',

  setup(box) {
    box.writeFolder('plugin', {
      '.claude-plugin/plugin.json': { name: 'big', version: '0.1.0', description: 'd' },
      'hooks/hooks.json': { modules: ['./register.ts'] },
      'hooks/register.ts': 'export function register() {}\n',
      'tests/big.test.ts': `
        import { test, expect } from 'claude-code/testing'
        const count = ${TESTS}
        for (let index = 0; index < count; index++) {
          test(\`row \${index}: \${'report transport '.repeat(6)}\`, () => {
            expect(index).toBeLessThan(count)
          })
        }`,
    });
    const command = 'claude plugin test --file $PWD/plugin/tests/big.test.ts $PWD/plugin';
    return {
      replies: [],
      script: `
        ${command} > to-file.txt 2> errors.txt
        ${command} 2> /dev/null | (sleep 2; cat) > to-pipe.txt`,
    };
  },

  judge(run, box) {
    const toFile = box.read('to-file.txt');
    const toPipe = box.read('to-pipe.txt');
    if (countRows(toFile) < TESTS)
      return unclear(`even the file is short: ${countRows(toFile)} rows ${box.read('errors.txt').slice(0, 100)}`);
    const note = `the pipe got ${toPipe.length} of ${toFile.length} bytes`;
    return countRows(toPipe) >= TESTS ? works(note) : broken(note);
  },
};
