// Some API providers send a tool's input in one piece instead of streaming it. Claude Code loses it, and the tool
// runs with no input at all.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '117301',
  title: 'Tool input sent all at once is lost',
  namedFix: '2.1.352',

  setup(box) {
    box.write('note.txt', 'NOTE-7\n');
    return {
      skipPermissions: true,
      sendInputWhole: true,
      replies: [[useTool('Read', { file_path: box.path('note.txt') })]],
    };
  },

  judge(run) {
    if (!run.toolResults.length) return unclear('no tool ran');
    return run.toolResult(0).includes('NOTE-7') ? works() : broken(run.toolResult(0).slice(0, 140));
  },
};
