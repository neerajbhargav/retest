// Claude writes a file containing the six characters \uE010, and the file ends up with the one character they
// stand for. This was put down to the model, but the scripted reply has all six: Claude Code changes them.
import { broken, spellOut, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '72957',
  title: '\\u escapes in a file are turned into characters',

  setup: (box) => ({
    skipPermissions: true,
    replies: [[useTool('Write', { file_path: box.path('out.txt'), content: 't: "\\uE010" plain é\n' })]],
  }),

  judge(run, box) {
    const text = box.read('out.txt');
    if (!text.includes('plain é')) return unclear("the file wasn't written");
    return text.includes('\\uE010') ? works() : broken(`the file has ${spellOut(text.trim())}`);
  },
};
