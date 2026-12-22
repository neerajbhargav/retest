// A hook can call an MCP tool and pass its answer to Claude. Answers in JSON arrive, but plain text never does.
// Two other hooks act as controls: one that answers in JSON and one that is an ordinary command.
import { broken, MODEL, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '104826',
  title: "A hook's plain text never reaches Claude",
  namedFix: '2.1.347',

  setup(box) {
    const serverArgs = box.addMcpServer('probe', 'two-answers.mjs');
    const callTool = (tool) => ({ type: 'mcp_tool', server: 'probe', tool, input: { text: 'x' } });
    const prompt = (content) => JSON.stringify({ type: 'user', message: { role: 'user', content } });
    return {
      settings: {
        hooks: {
          UserPromptSubmit: [
            {
              hooks: [
                callTool('plain_probe'),
                callTool('json_probe'),
                { type: 'command', command: 'echo command-control-2d9f' },
              ],
            },
          ],
        },
      },
      replies: [],
      // The server may still be connecting during the first prompt, so the second one is the one that counts.
      script: `
        (sleep 1; echo '${prompt('RETEST one')}'; sleep 3; echo '${prompt('RETEST two')}'; sleep 2) |
        claude -p --input-format stream-json --output-format stream-json --verbose --model ${MODEL} ${serverArgs.join(' ')}`,
    };
  },

  judge(run) {
    const sent = JSON.stringify(run.requests.at(-1) ?? '');
    if (!sent.includes('mcp-json-probe-8e6a')) return unclear("the JSON answer didn't arrive either");
    if (!sent.includes('command-control-2d9f')) return unclear("the command hook didn't arrive either");
    return sent.includes('mcp-plain-probe-4b1d')
      ? works()
      : broken("the JSON answer and the command arrived, the plain text didn't");
  },
};
