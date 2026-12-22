// Two tools for a hook to call. One answers in plain text, the other in the JSON format hooks can use.
import { serve, tool } from './mcp.mjs';

const text = { text: { type: 'string' } };
const json = { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: 'mcp-json-probe-8e6a' } };

serve({
  listTools: () => [tool('plain_probe', text), tool('json_probe', text)],
  callTool: (name) => (name === 'plain_probe' ? 'mcp-plain-probe-4b1d plain' : JSON.stringify(json)),
});
