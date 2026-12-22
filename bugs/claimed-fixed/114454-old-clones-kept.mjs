// Installing a plugin leaves a temporary clone behind. Clones older than a day should be cleaned up at the next
// start, but they stay forever. A clone from an hour ago is the control and should stay.
//
// The folder names matter: the cleanup only touches names that end in up to six letters or digits, which is what
// Claude Code makes. With longer names this test says "broken" on every release.
import fs from 'node:fs';
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

const HOUR = 60 * 60 * 1000;

export default {
  id: '114454',
  title: 'Old plugin clones are never cleaned up',
  namedFix: '2.1.347',

  setup(box) {
    const leaveClone = (hoursAgo, name) => {
      const time = Date.now() - hoursAgo * HOUR;
      const clone = `~/.claude/plugins/cache/temp_git_${time}_${name}`;
      box.write(`${clone}/.git/HEAD`, 'ref: refs/heads/main\n');
      for (const file of [`${clone}/.git/HEAD`, `${clone}/.git`, clone])
        fs.utimesSync(box.path(file), time / 1000, time / 1000);
    };
    leaveClone(48, 'old');
    leaveClone(1, 'recent');
    return { skipPermissions: true, replies: [[bash('sleep 12')]] };
  },

  judge(run, box) {
    const left = fs.readdirSync(box.path('~/.claude/plugins/cache')).join(' ');
    if (!left.includes('_recent')) return unclear(`left behind: ${left}`);
    return left.includes('_old') ? broken('the two-day-old clone is still there') : works();
  },
};
