// An agent file with Windows line endings and a colon in its description is skipped without a word. The same file
// with ordinary line endings is the control.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '80890',
  title: 'An agent file with Windows line endings is skipped',
  namedFix: '2.1.333',

  setup(box) {
    const agent = (name) => `---\nname: ${name}\ndescription: My agent [ref: ABC-1]\n---\nBody\n`;
    box.write('.claude/agents/ordinary.md', agent('ordinary-agent'));
    box.write('.claude/agents/windows.md', agent('windows-agent').replaceAll('\n', '\r\n'));
    return { replies: [] };
  },

  judge(run) {
    const sent = JSON.stringify(run.requests[0] ?? '');
    if (!sent.includes('ordinary-agent')) return unclear("the control agent isn't listed");
    return sent.includes('windows-agent') ? works() : broken('the agent is missing from the list');
  },
};
