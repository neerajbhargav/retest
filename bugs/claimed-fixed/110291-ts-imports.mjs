// `claude plugin validate` rejects a hook that imports './greeting.ts', although it loads fine. A second plugin
// with a real type error is the control: it shows the type check runs at all.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '110291',
  title: '.ts imports fail plugin validate',
  namedFix: '2.1.347',

  setup(box) {
    const writePlugin = (folder, { importPath, extra = '' }) =>
      box.writeFolder(folder, {
        '.claude-plugin/plugin.json': { name: 'ts-import-repro', version: '0.1.0', description: 'd' },
        'hooks/hooks.json': { modules: ['./register.ts'] },
        'hooks/greeting.ts': 'export const greeting = (name: string): string => `hello, ${name}`\n' + extra,
        'hooks/register.ts': `
          import type { Register } from 'claude-code'
          import { greeting } from '${importPath}'

          export const register: Register = on => {
            on('session.start', async ($, e, next) => {
              await $.command.register({ name: 'greet', description: 'Say hello' })
              return next(e)
            })
            on('command.run', { command: 'greet' }, async (_$, e) => ({ text: greeting(e.args || 'world') }))
          }`,
      });
    writePlugin('ts-import', { importPath: './greeting.ts' });
    writePlugin('type-error', { importPath: './greeting', extra: 'export const n: number = "text"\n' });
    return { replies: [], script: 'claude plugin validate ts-import; echo ----; claude plugin validate type-error' };
  },

  judge(run) {
    const [tsImport, typeError] = run.stdout.split('----');
    if (!typeError?.includes('TS2322')) return unclear("the type check didn't run");
    return tsImport.includes('TS5097') ? broken('error TS5097 on a .ts import') : works();
  },
};
