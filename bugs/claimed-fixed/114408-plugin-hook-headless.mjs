// A plugin has two hooks. Under `claude -p`, SessionStart runs but InstructionsLoaded usually doesn't. Now and then it
// does, so this one is tried five times.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '114408',
  title: "A plugin hook doesn't run under claude -p",
  namedFix: '2.1.347',
  tries: 5,

  setup(box) {
    const log = box.outside('hooks.log');
    const hook = [{ hooks: [{ type: 'command', command: '"${CLAUDE_PLUGIN_ROOT}"/log.sh' }] }];
    box.write('CLAUDE.md', '# notes\n');
    box.write('plugin/.claude-plugin/plugin.json', { name: 'instructions-repro' });
    box.write('plugin/hooks/hooks.json', { hooks: { SessionStart: hook, InstructionsLoaded: hook } });
    box.write('plugin/log.sh', `#!/bin/sh\ncat >> "${log}"\necho >> "${log}"\n`, { executable: true });
    return { skipPermissions: true, args: ['--plugin-dir', box.path('plugin')], replies: [[bash('sleep 1')]] };
  },

  judge(run, box) {
    const log = box.read(box.outside('hooks.log'));
    if (!log.includes('SessionStart')) return unclear("the control hook didn't run");
    return log.includes('InstructionsLoaded') ? works() : broken("SessionStart ran, InstructionsLoaded didn't");
  },
};
