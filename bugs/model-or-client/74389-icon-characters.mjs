// Characters from icon fonts go missing from files. Written and edited files both keep every one of them here, so
// putting this down to the model was right.
import { broken, spellOut, unclear, useTool, works } from '../../lib/test-kit.mjs';

const ICONS = 'A=\uE0A0 B=\uF0E7 C=\u{F0241} END';

const compare = (text, expected) => {
  if (!text.includes('END')) return unclear("the file wasn't written");
  return text === expected ? works(spellOut(text)) : broken(spellOut(text));
};

export default [
  {
    id: '74389-write',
    title: 'Icon-font characters go missing in Write',
    setup: (box) => ({
      skipPermissions: true,
      replies: [[useTool('Write', { file_path: box.path('icons.txt'), content: ICONS })]],
    }),
    judge: (run, box) => compare(box.read('icons.txt'), ICONS),
  },
  {
    id: '74389-edit',
    title: 'Icon-font characters go missing in Edit',
    setup(box) {
      box.write('icons.txt', 'one PLACE two');
      const file_path = box.path('icons.txt');
      return {
        skipPermissions: true,
        replies: [
          [useTool('Read', { file_path })],
          [useTool('Edit', { file_path, old_string: 'PLACE', new_string: ICONS })],
        ],
      };
    },
    judge: (run, box) => compare(box.read('icons.txt'), `one ${ICONS} two`),
  },
];
