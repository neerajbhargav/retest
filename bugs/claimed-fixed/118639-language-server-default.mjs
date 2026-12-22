// A plugin can bring a language server that needs a setting, and declare a default for it. If you never set it
// yourself, the server isn't started at all. A second server that needs no setting is the control.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '118639',
  title: "A plugin's language server ignores the default setting",
  namedFix: '2.1.288',

  setup(box) {
    // Not a real language server. It only writes down that it was started, and with which value.
    const server = (name) =>
      `require('fs').appendFileSync(${JSON.stringify(box.outside('started.txt'))}, '${name} ' + process.env.KNOB + '\\n');` +
      'setInterval(() => {}, 1000)';
    const writePlugin = (name, value, extra) =>
      box.write(`plugins/${name}/.claude-plugin/plugin.json`, {
        name,
        version: '0.0.1',
        description: 'd',
        ...extra,
        lspServers: {
          [name]: {
            command: 'node',
            args: ['-e', server(name)],
            extensionToLanguage: { [`.${name}`]: 'plaintext' },
            env: { KNOB: value },
          },
        },
      });
    writePlugin('fixed', 'written-out', {});
    writePlugin('knob', '${user_config.knob}', {
      userConfig: { knob: { type: 'string', title: 'Knob', description: 'Test knob', default: 'the-default' } },
    });
    const writeFile = (file) => useTool('Write', { file_path: box.path(file), content: 'hello\n' });
    return {
      skipPermissions: true,
      args: ['--plugin-dir', box.path('plugins/fixed'), '--plugin-dir', box.path('plugins/knob')],
      replies: [[writeFile('a.fixed'), writeFile('a.knob')], [useTool('Bash', { command: 'sleep 1' })]],
    };
  },

  judge(run, box) {
    const started = box.read(box.outside('started.txt'));
    if (!started.includes('fixed written-out')) return unclear(`the other server didn't start: ${started}`);
    return started.includes('knob the-default') ? works() : broken(started);
  },
};
