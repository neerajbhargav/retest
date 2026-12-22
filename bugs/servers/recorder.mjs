// Writes down the environment it was started with, and every call exactly as it arrived.
//   node recorder.mjs <folder>
import fs from 'node:fs';
import { serve, tool } from './mcp.mjs';

const [folder] = process.argv.slice(2);
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(`${folder}/environment.json`, JSON.stringify(process.env));

serve({
  listTools: () => [tool('record')],
  callTool(name, input, line) {
    fs.appendFileSync(`${folder}/calls.txt`, `${line}\n`);
    return 'recorded';
  },
});
