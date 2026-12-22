// Shell functions whose name starts with two underscores aren't available to Claude. An ordinary one is the control.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '25824',
  title: 'Shell functions starting with __ are lost',
  namedFix: '2.1.47',

  setup(box) {
    box.write('~/.zshrc', '__underscored() { echo UNDERSCORED-RAN; }\nordinary() { echo ORDINARY-RAN; }\n');
    return { skipPermissions: true, replies: [[bash('ordinary')], [bash('__underscored')]] };
  },

  judge(run) {
    if (!run.toolResult(0).includes('ORDINARY-RAN')) return unclear("shell functions didn't load");
    return run.toolResult(1).includes('UNDERSCORED-RAN') ? works() : broken(run.toolResult(1));
  },
};
