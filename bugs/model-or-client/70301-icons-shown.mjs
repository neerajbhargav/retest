// The other direction of #74389: icon characters that Claude reads, and ones it prints. Both pass through intact.
import { broken, say, spellOut, unclear, useTool, works } from '../../lib/test-kit.mjs';

const ICONS = 'A=\uE0A0 B=\uF0E7 C=\u{F0241} END';

const compare = (text) => {
  if (!text.includes('END')) return unclear(text);
  return text.includes(ICONS) ? works() : broken(spellOut(text));
};

export default [
  {
    id: '70301-read',
    title: 'Icon-font characters are lost when Claude reads them',
    setup(box) {
      box.write('icons.txt', ICONS);
      return { skipPermissions: true, replies: [[useTool('Read', { file_path: box.path('icons.txt') })]] };
    },
    judge: (run) => compare(run.toolResult(0)),
  },
  {
    id: '70301-print',
    title: 'Icon-font characters are lost in a printed answer',
    setup: () => ({ replies: [[say(ICONS)]] }),
    judge: (run) => compare(run.stdout),
  },
];
