// An MCP server gets the number 8 as the text "8" when the parameter has no type. Blamed first on the model, then
// on Claude Code. Sent as a number it arrives as a number, so the model is the one sending text. Since 2.1.246
// Claude Code turns such text back into the number.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const testValues = ({ id, title, sent }) => ({
  id,
  title,

  setup: (box) => ({
    skipPermissions: true,
    args: box.addMcpServer('server', 'type-probe.mjs', box.path('received.txt')),
    env: { ENABLE_TOOL_SEARCH: 'false' },
    replies: [[useTool('mcp__server__type_probe', sent)]],
  }),

  judge(run, box) {
    const received = box.read('received.txt').trim();
    if (!received) return unclear('the server was never called');
    const { untyped, object } = JSON.parse(received);
    const correct = untyped === 8 && object?.database_id === 'abc123';
    return correct ? works(`received ${received}`) : broken(`received ${received}`);
  },
});

export default [
  testValues({
    id: '82652-sent-as-values',
    title: 'MCP values arrive as text (the model sends real values)',
    sent: { typed: 8, untyped: 8, object: { database_id: 'abc123' } },
  }),
  testValues({
    id: '82652-sent-as-text',
    title: 'MCP values arrive as text (the model sends text)',
    sent: { typed: 8, untyped: '8', object: '{"database_id":"abc123"}' },
  }),
];
