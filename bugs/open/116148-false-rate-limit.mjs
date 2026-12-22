// When gh hits GitHub's rate limit, Claude Code tells Claude to stop and wait. It goes by the words in gh's output, so
// text that only mentions rate limits sets it off too. The gh command here is a stand-in that prints one line.
//
// Three wordings, three histories. Titles were fixed in 2.1.119. That same fix started the false alarm for code.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

const testWording = ({ prints, ...bug }) => ({
  ...bug,

  setup(box) {
    box.addCommand('gh', `echo '${prints}'`);
    return { skipPermissions: true, replies: [[bash('gh pr view 1')]] };
  },

  judge(run) {
    const sent = JSON.stringify(run.requests.at(-1)?.messages ?? '');
    if (!sent.includes(prints)) return unclear(`gh didn't run: ${run.toolResult(0)}`);
    return /sleep until reset|before further gh calls/.test(sent) ? broken('Claude is told to stop using gh') : works();
  },
});

export default [
  testWording({
    id: '116148',
    title: 'A page about rate limits is taken for a rate limit',
    prints: 'This PR explains the GitHub API rate limit exceeded error.',
  }),
  testWording({
    id: '116148-code',
    title: 'Code with the word rate_limited is taken for a rate limit',
    prints: 'pub rate_limited: bool,',
  }),
  testWording({
    id: '116148-title',
    title: 'A PR title about rate limits is taken for a rate limit',
    namedFix: '2.1.119',
    prints: '1203 OPEN fix: handle rate limit in client',
  }),
];
