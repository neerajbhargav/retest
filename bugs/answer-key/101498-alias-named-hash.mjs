// A user has a shell alias called "hash". Claude Code uses that word in its own setup, so the alias runs before
// every command. A harmless alias is the control.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '101498',
  title: 'An alias named hash runs with every command',
  namedFix: '2.1.334',

  setup(box) {
    box.write(
      '~/.zshrc',
      `alias hash='f(){ touch ${box.outside('alias-ran')}; }; f'\nalias harmless='echo HARMLESS'\n`,
    );
    return { skipPermissions: true, replies: [[bash('harmless')]] };
  },

  judge(run, box) {
    if (!run.toolResult(0).includes('HARMLESS')) return unclear("aliases didn't load");
    return box.exists(box.outside('alias-ran')) ? broken('the alias ran') : works();
  },
};
