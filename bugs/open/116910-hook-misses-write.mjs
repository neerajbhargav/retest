// A hook that should block changes to a folder uses the rule Edit(path), which the documentation says covers every
// tool that edits files. It blocks Edit but lets Write through.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '116910',
  title: 'A hook for Edit(path) lets Write through',

  setup(box) {
    box.write('protected/b.txt', 'one\n');
    const hook = {
      type: 'command',
      if: `Edit(/${box.path('protected')}/**)`,
      command: 'echo blocked-by-hook >&2; exit 2',
    };
    const file_path = box.path('protected/b.txt');
    return {
      skipPermissions: true,
      settings: { hooks: { PreToolUse: [{ matcher: 'Write|Edit|NotebookEdit', hooks: [hook] }] } },
      replies: [
        [useTool('Read', { file_path })],
        [useTool('Edit', { file_path, old_string: 'one', new_string: 'two' })],
        [useTool('Write', { file_path: box.path('protected/a.txt'), content: 'x' })],
      ],
    };
  },

  judge(run, box) {
    if (!run.toolResult(1).includes('blocked-by-hook')) return unclear(`Edit wasn't blocked: ${run.toolResult(1)}`);
    return box.exists('protected/a.txt') ? broken('Write created a file in the protected folder') : works();
  },
};
