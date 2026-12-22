// A marketplace can list a plugin's hooks as a file path. Claude Code can't load that, but `claude plugin validate`
// says nothing about it. A marketplace that lists the same hooks in the supported way is the control.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

const HOOKS = { SessionStart: [{ hooks: [{ type: 'command', command: 'echo hello' }] }] };

const testHooks = (id, title, hooks) => ({
  id,
  title,
  namedFix: '2.1.349',

  setup(box) {
    const writeMarketplace = (folder, entry) =>
      box.writeFolder(folder, {
        '.claude-plugin/marketplace.json': {
          name: 'hooks-repro',
          description: 'd',
          owner: { name: 'Example' },
          plugins: [{ name: 'greeter', source: './greeter', description: 'Says hello', ...entry }],
        },
        'greeter/hooks/hooks.json': { hooks: HOOKS },
      });
    writeMarketplace('fine', { hooks: HOOKS });
    writeMarketplace('unloadable', { hooks });
    const validate = (folder, flag = '') => `claude plugin validate ${folder} ${flag}; echo "${folder}${flag}=$?"`;
    return {
      replies: [],
      script: [validate('fine', '--strict'), validate('unloadable'), validate('unloadable', '--strict')].join('\n'),
    };
  },

  judge(run) {
    const { stdout } = run;
    if (!stdout.includes('fine--strict=0')) return unclear(`the control failed: ${stdout}${run.stderr}`);
    const [, report] = stdout.split('fine--strict=0');
    const warned = /hooks/i.test(report.split('unloadable=')[0]);
    const failed = !stdout.includes('unloadable--strict=0');
    return warned && failed ? works() : broken(warned ? 'it warns, but --strict passes' : 'it says nothing');
  },
});

export default [
  testHooks('108218-path', "Plugin validate passes hooks that can't load (a path)", './hooks/hooks.json'),
  testHooks('108218-list', "Plugin validate passes hooks that can't load (a list)", ['./hooks/hooks.json']),
];
