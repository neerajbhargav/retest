// TaskOutput was a tool for reading a background task's result, but it rejected the ids Claude had been given. The
// fix was to remove the tool: Claude is told which file the output is in and reads that instead.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '102787',
  title: "TaskOutput can't find a task Claude just started",
  namedFix: '2.1.277',

  setup() {
    return {
      skipPermissions: true,
      replies: [
        [useTool('Bash', { command: 'sleep 1; echo OUTPUT-41', description: 't', run_in_background: true })],
        [useTool('Bash', { command: 'sleep 2', description: 't' })],
        (request) => [useTool('Bash', { command: `cat ${outputFile(request)}`, description: 't' })],
      ],
    };
  },

  judge(run) {
    const offered = JSON.stringify(run.requests[0]?.tools ?? []).includes('"TaskOutput"');
    if (!run.toolResults.length) return unclear('no tool ran');
    if (offered) return broken('Claude is still offered TaskOutput');
    return run.toolResult(2).includes('OUTPUT-41') ? works() : broken(`the output file: ${run.toolResult(2)}`);
  },
};

const outputFile = (request) => JSON.stringify(request.messages).match(/\/[^\s"\\]+\.output/)?.[0] ?? '/nowhere';
