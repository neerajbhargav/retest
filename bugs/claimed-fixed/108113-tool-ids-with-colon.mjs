// Some API providers number tool calls with a colon, like Bash:0. When a mod with a turn.step hook is on, Claude
// Code skips those calls. Two calls with ordinary ids act as the control.
import { bash, broken, say, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '108113',
  title: 'Tool calls are skipped with a mod on',
  namedFix: '2.1.347',

  setup(box) {
    box.writeFolder('mod', {
      '.claude-plugin/plugin.json': {
        name: 'hookmod',
        version: '1.0.0',
        description: 'Registers one passthrough turn.step hook.',
      },
      'hooks/hooks.json': { modules: ['./passthrough.ts'] },
      'hooks/passthrough.ts': `
        import type { Register } from 'claude-code'

        export const register: Register = (on) => {
          on('turn.step', async function* ($, e, next) {
            const stream = next(e)
            for (;;) {
              const piece = await stream.next()
              if (piece.done) return piece.value
              yield piece.value
            }
          })
        }`,
    });
    const call = (id, word) => ({ ...bash(`echo ${word} >> ran.txt`), id });
    return {
      skipPermissions: true,
      args: ['--plugin-dir', box.path('mod'), '--debug-file', box.outside('debug.txt')],
      replies: [
        [call('Bash0', 'plain-0'), call('Bash1', 'plain-1')],
        [call('Bash:0', 'colon-0'), call('Bash:1', 'colon-1'), call('Bash:2', 'colon-2')],
        [say('done')],
      ],
    };
  },

  judge(run, box) {
    const ran = box.read('ran.txt');
    if (!ran.includes('plain-0') || !ran.includes('plain-1')) return unclear("the ordinary calls didn't run");
    if (!/turn\.step|hookmod/.test(box.read(box.outside('debug.txt')))) return unclear("the mod didn't load");
    const count = (ran.match(/colon-/g) ?? []).length;
    return count === 3 ? works() : broken(`${count} of 3 ran`);
  },
};
