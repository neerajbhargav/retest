// Glob finds nothing inside a folder that is a symbolic link. An ordinary folder is the control.
import fs from 'node:fs';
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '16507',
  title: "Glob doesn't look inside a linked folder",

  setup(box) {
    box.write('ordinary/one.txt', 'x');
    box.write(box.outside('elsewhere/two.txt'), 'x');
    fs.symlinkSync(box.outside('elsewhere'), box.path('linked'));
    return {
      skipPermissions: true,
      args: ['--tools=Glob'],
      replies: [[useTool('Glob', { pattern: 'ordinary/*' })], [useTool('Glob', { pattern: 'linked/*' })]],
    };
  },

  judge(run) {
    if (!run.toolResult(0).includes('one.txt')) return unclear(`the ordinary folder failed too: ${run.toolResult(0)}`);
    return run.toolResult(1).includes('two.txt') ? works() : broken(run.toolResult(1));
  },
};
