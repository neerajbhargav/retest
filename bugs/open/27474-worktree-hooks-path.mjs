// A repository keeps its git hooks in its own folder. Starting Claude Code with --worktree changes that setting for
// the whole repository, and it stays changed.
import { execFileSync } from 'node:child_process';
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '27474',
  title: "--worktree changes the repository's hooks folder",

  setup(box) {
    box.write('my-hooks/pre-commit', '#!/bin/sh\nexit 0\n', { executable: true });
    box.commitAll();
    execFileSync('git', ['config', 'core.hooksPath', 'my-hooks'], { cwd: box.project });
    return { skipPermissions: true, args: ['--worktree', 'retest-tree'], replies: [[bash('pwd')]] };
  },

  judge(run, box) {
    if (!run.toolResult(0).includes('retest-tree')) return unclear(`no worktree: ${run.toolResult(0)}${run.stderr}`);
    const hooksPath = box.read('.git/config').match(/hooksPath = (.*)/i)?.[1];
    return hooksPath === 'my-hooks'
      ? works()
      : broken(`core.hooksPath is now ${hooksPath?.replace(box.project, '<project>')}`);
  },
};
