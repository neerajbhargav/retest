// A file has é on one line and the escape \u00e9 on the next. Claude sees the same letter twice and asks to edit both
// lines, but the edit is refused. The same edit on a file with two real é characters is the control.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '64479',
  title: 'Edit fails when a file mixes a character and its \\u escape',

  setup(box) {
    box.write('plain.txt', 'a = "é"\nb = "é"\n');
    box.write('mixed.txt', 'a = "é"\nb = "\\u00e9"\n');
    const read = (file) => useTool('Read', { file_path: box.path(file) });
    const edit = (file) =>
      useTool('Edit', { file_path: box.path(file), old_string: 'a = "é"\nb = "é"', new_string: 'a = "é"\nb = "x"' });
    return {
      skipPermissions: true,
      replies: [[read('plain.txt'), read('mixed.txt')], [edit('plain.txt')], [edit('mixed.txt')]],
    };
  },

  judge(run, box) {
    if (!box.read('plain.txt').includes('b = "x"')) return unclear('the control edit failed');
    return box.read('mixed.txt').includes('b = "x"') ? works() : broken(run.toolResult(3));
  },
};
