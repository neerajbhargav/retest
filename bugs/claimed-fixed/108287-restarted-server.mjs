// An MCP server quits and starts again with one more tool. Claude Code reconnects but never asks for the list of
// tools again, so the new one can't be used.
import { bash, broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '108287',
  title: "A restarted MCP server isn't asked for its tools",
  namedFix: '2.1.347',

  setup(box) {
    const serverArgs = box.addMcpServer('restarts', 'restarts.mjs', box.outside('server.log'), box.outside('starts'));
    const callServer = useTool('mcp__restarts__echo', {});
    return {
      skipPermissions: true,
      args: serverArgs,
      replies: [[callServer], [bash('sleep 2')], [useTool('mcp__restarts__echo', {})], [bash('sleep 2')]],
    };
  },

  judge(run, box) {
    const log = box.read(box.outside('server.log')).trim().split('\n');
    if (!run.toolResult(0).includes('pong1') || !log.includes('2 tools/call')) return unclear(`no reconnect: ${log}`);
    return log.includes('2 tools/list')
      ? works()
      : broken('the second process got a call but was never asked for its tools');
  },
};
