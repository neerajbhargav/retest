// A file uses curly quotes. After an edit they've become straight quotes.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '26141',
  title: 'Edit turns curly quotes into straight ones',
  namedFix: '2.1.47',

  setup(box) {
    box.write('quotes.md', 'She said, \u201cHello.\u201d\n');
    const file_path = box.path('quotes.md');
    return {
      skipPermissions: true,
      replies: [
        [useTool('Read', { file_path })],
        [useTool('Edit', { file_path, old_string: 'She said, "Hello."', new_string: 'She said, "Hi there."' })],
      ],
    };
  },

  judge(run, box) {
    const text = box.read('quotes.md').trim();
    if (!text.includes('Hi there.')) return unclear(`the edit failed: ${run.toolResult(1)}`);
    return text.includes('\u201cHi there.\u201d') ? works() : broken(text);
  },
};
