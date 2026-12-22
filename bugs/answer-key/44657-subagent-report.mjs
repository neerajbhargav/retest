// A subagent can write plain.md but isn't allowed to write a file called report.md.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '44657',
  title: "Subagents can't write report.md",
  namedFix: '2.1.347',

  setup(box) {
    const write = (file) => useTool('Write', { file_path: box.path(file), content: 'a' });
    return {
      skipPermissions: true,
      replies: [
        [
          useTool('Agent', {
            description: 't',
            prompt: 'SUBTASK go',
            subagent_type: 'general-purpose',
            run_in_background: false,
          }),
        ],
      ],
      subagent: { marker: 'SUBTASK', replies: [[write('plain.md')], [write('report.md')]] },
    };
  },

  judge(run, box) {
    if (!box.exists('plain.md')) return unclear("the subagent didn't write anything");
    return box.exists('report.md') ? works() : broken('plain.md was written, report.md was refused');
  },
};
