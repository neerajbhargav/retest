// Editing a UTF-16 file that ends in half a character drops that last byte. An ordinary file is the control.
import fs from 'node:fs';
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const BYTE_ORDER_MARK = Buffer.from([0xff, 0xfe]);
const LAST_BYTE = 0x41;

export default {
  id: '105747',
  title: 'Edit drops the last byte of an odd-length UTF-16 file',
  namedFix: '2.1.333',

  setup(box) {
    box.write(
      'odd.txt',
      Buffer.concat([
        BYTE_ORDER_MARK,
        Buffer.from('note = "dummy"\nfruit = "APPLE"\n', 'utf16le'),
        Buffer.from([LAST_BYTE]),
      ]),
    );
    box.write('ordinary.txt', 'fruit = "APPLE"\n');
    const read = (file) => useTool('Read', { file_path: box.path(file) });
    const edit = (file) => useTool('Edit', { file_path: box.path(file), old_string: 'APPLE', new_string: 'ORANGE' });
    return {
      skipPermissions: true,
      replies: [[read('odd.txt'), read('ordinary.txt')], [edit('ordinary.txt')], [edit('odd.txt')]],
    };
  },

  judge(run, box) {
    if (!box.read('ordinary.txt').includes('ORANGE')) return unclear('the control edit failed');
    const bytes = fs.readFileSync(box.path('odd.txt'));
    return bytes.at(-1) === LAST_BYTE && bytes.length % 2 === 1
      ? works()
      : broken(`the last byte is gone, ${bytes.length} left`);
  },
};
