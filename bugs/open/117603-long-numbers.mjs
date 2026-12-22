// Claude gives an MCP tool a 19-digit id, the size Discord and many databases use. The last digits change on the way.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const LONG = '1234567890123456789';
const SHORT = '123456789012345';

export default {
  id: '117603',
  title: 'Long numbers change on the way to an MCP server',

  setup: (box) => ({
    skipPermissions: true,
    args: box.addMcpServer('server', 'recorder.mjs', box.outside('recorded')),
    // Written out by hand, because JavaScript itself can't hold the long number.
    replies: [[{ ...useTool('mcp__server__record', {}), rawInput: `{"channel_id": ${LONG}, "short": ${SHORT}}` }]],
  }),

  judge(run, box) {
    const call = box.read(box.outside('recorded/calls.txt'));
    if (!call.includes(SHORT)) return unclear(`the server was never called: ${run.toolResult(0)}`);
    return call.includes(LONG) ? works() : broken(`${LONG} arrived as ${call.match(/"channel_id":(\d+)/)?.[1]}`);
  },
};
