// A tool with one parameter that has a type and two that don't. Writes down the values it receives.
//   node type-probe.mjs <output file>
import fs from 'node:fs';
import { serve, tool } from './mcp.mjs';

const [outputFile] = process.argv.slice(2);

serve({
  listTools: () => [tool('type_probe', { typed: { type: 'integer' }, untyped: {}, object: {} })],
  callTool(name, input) {
    fs.appendFileSync(outputFile, `${JSON.stringify(input)}\n`);
    return 'ok';
  },
});
