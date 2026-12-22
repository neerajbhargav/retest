// Starts with two tools, alpha and beta, and changes them at an awkward moment.
//   node changing-tools.mjs <when> <log file>
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { announceToolChange, serve, tool } from './mcp.mjs';

const [when, logFile] = process.argv.slice(2);
const log = (line) => fs.appendFileSync(logFile, `${line}\n`);
let names = ['alpha', 'beta'];
let timesListed = 0;

function changeTo(...newNames) {
  names = newNames;
  announceToolChange();
}

serve({
  declaresChanges: when !== 'added-undeclared',
  async listTools() {
    const answer = names.map((name) => tool(name));
    log(`list ${++timesListed}: ${names}`);
    if (when === 'added-while-starting' && timesListed === 1) {
      // The list changes while Claude Code is still waiting for the first one, so that one is already out of date.
      changeTo('alpha', 'beta', 'gamma');
      await sleep(300);
    }
    return answer;
  },
  callTool(name) {
    log(`call ${name}`);
    return `ok ${name}`;
  },
  afterCall() {
    if (when === 'removed') changeTo('alpha');
    if (when === 'added-undeclared') changeTo('alpha', 'beta', 'gamma');
  },
});
