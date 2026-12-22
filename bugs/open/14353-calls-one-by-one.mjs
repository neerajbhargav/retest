// Claude asks for two slow MCP calls in one reply. Claude Code waits for the first before starting the second.
// The control is the same server saying its tools only read: then both calls run at once.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const testTwoCalls = ({ serverArgs = [], ...bug }) => ({
  ...bug,

  setup: (box) => ({
    args: box.addMcpServer('server', 'ping-and-slow.mjs', box.outside('calls.txt'), ...serverArgs),
    settings: { permissions: { allow: ['mcp__server__slow'] } },
    replies: [[useTool('mcp__server__slow', { n: 1 }), useTool('mcp__server__slow', { n: 2 })]],
  }),

  judge(run, box) {
    const calls = box
      .read(box.outside('calls.txt'))
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const times = (event) => calls.filter((call) => call.event === event).map((call) => call.at);
    if (times('end').length < 2) return unclear(`only ${times('end').length} calls finished`);
    const secondStart = Math.max(...times('start'));
    const firstEnd = Math.min(...times('end'));
    return secondStart < firstEnd
      ? works('both ran at once')
      : broken(`the second started ${secondStart - firstEnd} ms after the first ended`);
  },
});

export default [
  testTwoCalls({ id: '14353', title: 'MCP calls in one reply run one after another' }),
  testTwoCalls({
    id: '14353-read-only',
    title: 'Control for #14353: the same calls to tools that only read',
    serverArgs: ['read-only'],
  }),
];
