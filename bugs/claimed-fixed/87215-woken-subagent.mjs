// Anthropic keeps the start of a conversation in a cache, so a request that begins like the last one is cheaper. A
// subagent is told when its background command ends. When Claude sends the finished subagent another message, that
// note is reworded in its history. The request then begins differently, and most of it is paid for again.
import { bash, broken, say, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '87215',
  title: "A subagent's history changes when it is woken",
  namedFix: '2.1.284',

  setup() {
    const background = useTool('Bash', { command: 'sleep 1; echo hi', description: 't', run_in_background: true });
    const agent = { description: 't', prompt: 'SUBTASK go', subagent_type: 'general-purpose' };
    return {
      skipPermissions: true,
      args: ['--tools=Agent,SendMessage,Bash'],
      replies: [
        [useTool('Agent', { ...agent, run_in_background: false })],
        [bash('sleep 2')], // Claude Code needs a moment to save what the subagent did
        (request) => [useTool('SendMessage', { to: agentId(request), summary: 'more', message: 'SUBTASK go on' })],
        [bash('sleep 3')],
      ],
      subagent: { marker: 'SUBTASK', replies: [[background], [bash('sleep 2')], [say('report')]] },
    };
  },

  judge(run) {
    const histories = run.subagentRequests.map(history);
    const woken = histories.findIndex((messages) => messages.join().includes('SUBTASK go on'));
    if (woken < 0) return unclear(`the subagent wasn't woken: ${run.toolResult(2)}`);
    const before = histories[woken - 1];
    if (!before.join().includes('task-notification')) return unclear('the subagent never heard that its command ended');
    if (firstChange(histories[0], before) >= 0) return unclear('its history changed before it was woken');
    const changed = firstChange(before, histories[woken]);
    return changed < 0 ? works() : broken(`message ${changed + 1} of ${before.length} is no longer the same`);
  },
};

const agentId = (request) => JSON.stringify(request.messages).match(/agentId: ([\w-]+)/)?.[1] ?? 'unknown';

/**
 * The messages, written so that two that mean the same look the same. Text can be sent as it is or as a list with one
 * item, and the marks that say where the cached part ends are meant to move.
 */
const history = (request) =>
  request.messages.map(({ role, content }) =>
    JSON.stringify(
      { role, content: typeof content === 'string' ? [{ type: 'text', text: content }] : content },
      (key, value) => (key === 'cache_control' ? undefined : value),
    ),
  );

const firstChange = (before, after) => before.findIndex((message, index) => message !== after[index]);
