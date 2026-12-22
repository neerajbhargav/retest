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
