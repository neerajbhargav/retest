// ~/.claude.json has a mistake in it. Instead of leaving it alone, `claude -p` replaces the file with defaults.
import { broken, works } from '../../lib/test-kit.mjs';

const MISTAKE = '/* mine */ ';

export default {
  id: '87551',
  title: 'An invalid ~/.claude.json is overwritten',
  namedFix: '2.1.318',

  setup(box) {
    box.write('~/.claude.json', MISTAKE + box.read('~/.claude.json'));
    return { replies: [] };
  },

  judge: (run, box) => (box.read('~/.claude.json').startsWith(MISTAKE) ? works() : broken('the file was rewritten')),
};
