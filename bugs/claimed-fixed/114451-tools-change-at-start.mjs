// An MCP server changes its tools while Claude Code is still loading them. The fix covers half of the report: a
// tool that was added is now noticed, but a tool that was removed is still offered to Claude.
import { bash, broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export const testChangingTools = ({ when, expected, ...bug }) => ({
  ...bug,

  setup: (box) => ({
    skipPermissions: true,
    args: box.addMcpServer('server', 'changing-tools.mjs', when, box.outside('server.log')),
    env: { ENABLE_TOOL_SEARCH: 'false' }, // offer every tool up front, so the request shows them all
    replies: [[useTool('mcp__server__alpha', {})], [bash('sleep 4')], [bash('sleep 1')]],
  }),

  judge(run, box) {
    const log = box.read(box.outside('server.log')).trim().replaceAll('\n', ', ');
    const offered = (run.requests.at(-1)?.tools ?? [])
      .filter((tool) => tool.name.startsWith('mcp__server__'))
      .map((tool) => tool.name.replace('mcp__server__', ''))
      .sort()
      .join(' ');
    if (!log.includes('call alpha')) return unclear(`the server was never used: ${log}`);
    const note = `Claude is offered: ${offered}`;
    return offered === expected ? works(note) : broken(note);
  },
});

export default [
  testChangingTools({
    id: '114451-added',
    title: 'An MCP tool added at startup is never offered',
    namedFix: '2.1.347',
    when: 'added-while-starting',
    expected: 'alpha beta gamma',
  }),
  testChangingTools({
    id: '114451-removed',
    title: 'A removed MCP tool is still offered to Claude',
    when: 'removed',
    expected: 'alpha',
  }),
];
