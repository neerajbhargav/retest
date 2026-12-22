// A headersHelper is a script that makes the login headers for an MCP server. In a project's .mcp.json, variables with
// SECRET in the name reach it empty. A variable with an ordinary name is the control.
//
// This looks like a bug from the outside, but 2.1.238 did it on purpose: "MCP headersHelper from a project .mcp.json,
// plugin, or agent file runs without inherited credential env vars". The second test shows the way around it.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

const testHelper = ({ configure, ...bug }) => ({
  ...bug,

  setup(box) {
    box.write(
      'headers.sh',
      `#!/bin/bash\necho "{\\"Authorization\\": \\"[$CLIENT_SECRET]\\", \\"X-Id\\": \\"[$CLIENT_IDX]\\"}"\n`,
      { executable: true },
    );
    return {
      env: { CLIENT_SECRET: 's3cr3t', CLIENT_IDX: 'id7' },
      settings: { enableAllProjectMcpServers: true },
      replies: [],
      waitAfter: 300,

      // The MCP server lives on the same port as the fake Claude, and writes down the headers it's sent.
      handleHttp(request, response, body) {
        if (!request.url.startsWith('/mcp')) return false;
        const log = box.outside('headers.txt');
        box.write(log, `${box.read(log)}${request.headers.authorization} ${request.headers['x-id']}\n`);
        const { id = 1, method, params } = body ? JSON.parse(body) : {};
        const hello = {
          protocolVersion: params?.protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: 'x', version: '1' },
        };
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ jsonrpc: '2.0', id, result: method === 'initialize' ? hello : { tools: [] } }));
        return true;
      },
      afterStart(port) {
        const headersHelper = `CLIENT_IDX=\${CLIENT_IDX} CLIENT_SECRET=\${CLIENT_SECRET} bash ${box.path('headers.sh')}`;
        configure(box, { server: { type: 'http', url: `http://127.0.0.1:${port}/mcp`, headersHelper } });
      },
    };
  },

  judge(run, box) {
    const [authorization, id] = box.read(box.outside('headers.txt')).split('\n')[0].split(' ');
    if (id !== '[id7]') return unclear(`the server saw ${authorization} ${id}`);
    return authorization === '[s3cr3t]' ? works() : broken(`Authorization arrived as ${authorization}`);
  },
});

export default [
  testHelper({
    id: '97299',
    title: 'headersHelper gets empty SECRET variables',
    configure: (box, mcpServers) => box.write('.mcp.json', { mcpServers }),
  }),
  testHelper({
    id: '97299-user-server',
    title: 'Control for #97299: the same server added for the user, not the project',
    configure: (box, mcpServers) =>
      box.write('~/.claude.json', { ...JSON.parse(box.read('~/.claude.json')), mcpServers }),
  }),
];
