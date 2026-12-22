// One quick tool and one that takes 1.5 seconds. Writes down when each call starts and ends.
//   node ping-and-slow.mjs <log file> [read-only]
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { serve, tool } from './mcp.mjs';

const [logFile, readOnly] = process.argv.slice(2);
const log = (event, name) => fs.appendFileSync(logFile, `${JSON.stringify({ event, name, at: Date.now() })}\n`);
const annotations = readOnly ? { annotations: { readOnlyHint: true } } : {};

serve({
  listTools: () => ['ping', 'slow'].map((name) => ({ ...tool(name, { n: { type: 'number' } }), ...annotations })),
  async callTool(name) {
    log('start', name);
    await sleep(name === 'slow' ? 1500 : 5);
    log('end', name);
    return 'pong';
  },
});
