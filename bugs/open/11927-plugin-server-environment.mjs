// Variables set in a project's settings should reach the MCP servers that a plugin starts. This covers one case: a
// plugin loaded with --plugin-dir, in a `claude -p` session. People in the thread describe others that still fail.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '11927',
  title: "A plugin's MCP server doesn't get the project's variables",

  setup(box) {
    box.write('plugin/.claude-plugin/plugin.json', { name: 'plugin', version: '1.0.0', description: 'd' });
    box.copyServer('recorder.mjs', box.path('plugin'));
    box.write('plugin/.mcp.json', {
      mcpServers: {
        recorder: { command: process.execPath, args: ['${CLAUDE_PLUGIN_ROOT}/recorder.mjs', box.outside('recorded')] },
      },
    });
    box.write('.claude/settings.json', { env: { RETEST_VARIABLE: 'from-the-project' } });
    return {
      args: ['--plugin-dir', box.path('plugin')],
      settings: { permissions: { allow: ['Bash(sleep *)'] } },
      replies: [[bash('sleep 1')]],
      waitAfter: 300,
    };
  },

  judge(run, box) {
    const environment = box.read(box.outside('recorded/environment.json'));
    if (!environment) return unclear(`the plugin's server never started ${run.stderr.slice(0, 120)}`);
    return environment.includes('from-the-project') ? works() : broken('the variable is missing');
  },
};
