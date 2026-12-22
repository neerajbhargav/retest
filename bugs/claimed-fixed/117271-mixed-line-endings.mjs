// A file can mix Windows line endings (\r\n) with Unix ones (\n). Editing one line of it used to rewrite the endings of
// lines nobody touched. That is fixed, but Claude Code still picks one ending for the text it writes, and it seems to
// look at only the first 4,096 characters to choose. Two cases still go wrong because of that.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const testEdit = ({ control, before, ...bug }) => ({
  ...bug,

  setup(box) {
    const read = (file) => useTool('Read', { file_path: box.path(file), offset: 2, limit: 2 });
    const edit = (file) => useTool('Edit', { file_path: box.path(file), old_string: 'v1', new_string: 'v2' });
    box.write('control.txt', control);
    box.write('file.txt', before);
    return {
      skipPermissions: true,
      replies: [
        [read('control.txt'), read('file.txt')],
        [edit('control.txt'), edit('file.txt')],
      ],
    };
  },

  judge(run, box) {
    const edited = (text) => text.replace('v1', 'v2');
    if (box.read('control.txt') !== edited(control)) return unclear(`the control: ${run.toolResult(2)}`);
    const after = box.read('file.txt');
    if (!after.includes('v2')) return unclear(`the edit was refused: ${run.toolResult(3)}`);
    return after === edited(before) ? works() : broken(JSON.stringify(after).replace(/x{99,}/, 'x...'));
  },
});

export default [
  testEdit({
    id: '117271',
    title: 'Editing one line changes the line endings of others',
    namedFix: '2.1.339',
    control: 'header a\ntarget v1\nunix line b\n',
    before: 'header a\r\ntarget v1\r\nunix line b\nfooter c\r\ninline x\ry\n',
  }),
  testEdit({
    id: '117271-own-ending',
    title: 'An edited Windows line gets a Unix ending',
    control: 'one\r\ntarget v1\r\nthree\r\nfour\r\n',
    before: 'one\ntarget v1\r\nthree\nfour\n',
  }),
  testEdit({
    id: '117271-long-first-line',
    title: 'A long first line turns a whole Windows file into a Unix one',
    control: `${'x'.repeat(4094)}\r\ntarget v1\r\nthree\r\n`,
    before: `${'x'.repeat(4095)}\r\ntarget v1\r\nthree\r\n`,
  }),
];
