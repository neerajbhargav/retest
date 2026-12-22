// Claude runs a command that contains the six characters \u2060. Claude Code turns them into the one invisible
// character they stand for before the command runs.
import { bash, broken, spellOut, unclear, works } from '../../lib/test-kit.mjs';

const SENT = 'x\\u2060y';

export default {
  id: '116688',
  title: '\\u escapes in a command are turned into characters',
  namedFix: '2.1.349',

  setup: (box) => ({
    skipPermissions: true,
    replies: [[bash(`printf '%s' '${SENT}' > ${box.path('out.txt')}`)]],
  }),

  judge(run, box) {
    const text = box.read('out.txt');
    if (!text) return unclear(run.toolResult(0).slice(0, 120));
    return text === SENT ? works() : broken(`the file has ${spellOut(text)}`);
  },
};
