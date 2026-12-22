// The smallest MCP server Claude Code will talk to. The other files in this folder use it to act out a bug.
// MCP is JSON-RPC over stdin and stdout, one message per line.

import { createInterface } from 'node:readline';

const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');

export const tool = (name, properties = {}) => ({
  name,
  description: name,
  inputSchema: { type: 'object', properties },
});

export const announceToolChange = () => send({ method: 'notifications/tools/list_changed' });

/**
 *   listTools()                   the tools to offer
 *   callTool(name, input, line)   the text to answer a call with. `line` is the message exactly as it arrived
 *   afterCall(name)               runs once that answer has been sent
 *   onMessage(method)             sees every message
 *   declaresChanges               says up front that the list of tools can change
 */
export function serve({ listTools, callTool, afterCall, onMessage, declaresChanges = false }) {
  createInterface({ input: process.stdin }).on('line', async (line) => {
    if (!line.trim()) return;
    const { id, method, params } = JSON.parse(line);
    onMessage?.(method);
    if (id === undefined) return; // a notification, which gets no answer

    let result = {};
    if (method === 'initialize') {
      const capabilities = { tools: declaresChanges ? { listChanged: true } : {} };
      result = { protocolVersion: params.protocolVersion, capabilities, serverInfo: { name: 'retest', version: '1' } };
    }
    if (method === 'tools/list') result = { tools: await listTools() };
    if (method === 'tools/call')
      result = { content: [{ type: 'text', text: await callTool(params.name, params.arguments, line) }] };
    send({ id, result });
    if (method === 'tools/call') afterCall?.(params.name);
  });
}
