// One tool that takes a minute, like a heavy database query. Writes down every message it's sent.
//   node slow-query.mjs <log file>
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { serve, tool } from './mcp.mjs';

const [logFile] = process.argv.slice(2);

serve({
  onMessage: (method) => fs.appendFileSync(logFile, `${method}\n`),
  listTools: () => [tool('query')],
  async callTool() {
    await sleep(60_000);
    return 'finished';
  },
});
