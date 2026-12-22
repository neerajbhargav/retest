// Quits after its first call. When it's started again it has one more tool.
//   node restarts.mjs <log file> <file that counts the starts>
import fs from 'node:fs';
import { serve, tool } from './mcp.mjs';

const [logFile, countFile] = process.argv.slice(2);
const start = Number(fs.existsSync(countFile) ? fs.readFileSync(countFile, 'utf8') : 0) + 1;
fs.writeFileSync(countFile, String(start));

serve({
  declaresChanges: true,
  onMessage: (method) => fs.appendFileSync(logFile, `${start} ${method}\n`),
  listTools: () => [tool('echo'), ...(start > 1 ? [tool('added_later')] : [])],
  callTool: () => `pong${start}`,
  afterCall() {
    if (start === 1) setTimeout(() => process.exit(0), 150);
  },
});
