// Claude deletes the folder its shell is in. Every command after that fails.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '26136',
  title: 'The shell dies after a command deletes its own folder',
  namedFix: '2.1.47',

  setup: () => ({
    skipPermissions: true,
    replies: [[bash('mkdir -p d && cd d')], [bash('rm -rf ../d')], [bash('echo ALIVE')]],
  }),

  judge(run) {
    if (run.toolResults.length < 3) return unclear(`only ${run.toolResults.length} commands ran`);
    return run.toolResult(2).includes('ALIVE') ? works() : broken(run.toolResult(2));
  },
};
