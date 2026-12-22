// Everything after -- is meant to be plain text, but --tmux and --worktree are still read as flags.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '111498',
  title: 'Words after -- are read as flags',
  namedFix: '2.1.334',

  setup: () => ({
    replies: [],
    script: 'claude --bare --safe-mode --restricted --strict-mcp-config --help --desktop -- --tmux --worktree',
  }),

  judge(run) {
    if (run.exitCode === 0 && /Usage/i.test(run.stdout)) return works();
    return /can.t be combined/.test(run.stderr) ? broken(run.stderr) : unclear(`exit ${run.exitCode} ${run.stderr}`);
  },
};
