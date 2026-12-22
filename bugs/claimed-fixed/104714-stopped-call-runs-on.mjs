// A slow call to an MCP server moves to the background, and Claude can stop it. The server is asked to stop too, but
// it doesn't have to: this one carries on. Claude is told "Successfully stopped", and tells you the same.
import { bash, broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '104714',
  title: 'Claude is told an MCP call has stopped when it may not have',
  namedFix: '2.1.319',

  setup(box) {
    const serverArgs = box.addMcpServer('database', 'slow-query.mjs', box.outside('messages.txt'));
    return {
      skipPermissions: true,
      env: { CLAUDE_AUTO_BACKGROUND_TASKS: '1', CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS: '1000' },
      args: [...serverArgs, '--tools=TaskStop,Bash'],
      replies: [
        [useTool('mcp__database__query', {})],
        (request) => [useTool('TaskStop', { task_id: taskId(request) })],
        [bash('sleep 1')],
      ],
    };
  },

  judge(run, box) {
    const messages = box.read(box.outside('messages.txt'));
    if (!messages.includes('tools/call')) return unclear(`the call never reached the server: ${run.toolResult(0)}`);
    if (!messages.includes('notifications/cancelled')) return broken('the server was never asked to stop');
    const [answer] = run.toolResult(1).split('\n');
    if (!/stopped/i.test(answer)) return unclear(`it wasn't stopped: ${answer}`);
    return /server/i.test(answer) ? works() : broken(answer);
  },
};

const taskId = (request) => JSON.stringify(request.messages).match(/background as task ([\w-]+)/)?.[1] ?? 'unknown';
