// Claude gives its answer and runs a command in the same reply. After the command its next reply is only thinking.
// Claude Code asks once more for something visible and gets only thinking again. `claude -p` should then print the
// answer it already has. It prints an empty line and exits 0, so a script sees success.
//
// If Claude does answer that second request, its new answer is printed. So this needs Claude to be silent twice.
import { bash, broken, say, think, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '117229',
  title: 'claude -p returns an empty answer',
  namedFix: '2.1.352',

  setup: () => ({
    skipPermissions: true,
    replies: [
      [say('ANSWER-ONE'), bash('echo hi')], //
      [think('nothing more')], // sent both times, because no other tool has run
    ],
  }),

  judge(run) {
    if (!run.toolResult(0).includes('hi')) return unclear("the command didn't run");
    return run.stdout.includes('ANSWER-ONE') ? works() : broken(`printed ${JSON.stringify(run.stdout.slice(0, 80))}`);
  },
};
