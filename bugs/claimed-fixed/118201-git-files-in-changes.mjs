// After a shell command, Claude Code lists the files it changed. If a project keeps its git data in a folder called
// .bare, a `git fetch` puts git's own files on that list. A file the command really wrote is the control.
import { execFileSync } from 'node:child_process';
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '118201',
  title: "Git's own files are listed as changes",
  namedFix: '2.1.353',

  setup(box) {
    const remote = box.outside('remote');
    const git = (folder, ...args) =>
      execFileSync('git', ['-C', folder, '-c', 'user.name=retest', '-c', 'user.email=retest@localhost', ...args], {
        stdio: 'ignore',
      });
    const commit = (text) => {
      box.write(`${remote}/file.txt`, text);
      git(remote, 'add', '-A');
      git(remote, 'commit', '-qm', text);
    };
    box.write(`${remote}/file.txt`, 'start');
    git(remote, 'init', '-q', '-b', 'main');
    commit('one');
    git(box.project, 'clone', '-q', '--bare', remote, '.bare');
    box.write('.git', 'gitdir: ./.bare\n');
    git(box.path('.bare'), 'worktree', 'add', '-q', '../wt', 'main');
    commit('two'); // something for the fetch to bring in
    return {
      skipPermissions: true,
      env: { CLAUDE_CODE_BASH_EDIT_DIFF: '1' }, // the list is off in claude -p unless you ask for it
      replies: [[bash('git -C wt fetch origin main; echo mine > mine.txt')]],
    };
  },

  judge(run, box) {
    const transcript = box.findFiles('~/.claude/projects', '.jsonl').map(box.read).join('\n');
    const line = transcript.split('\n').find((text) => text.includes('toolUseResult')) ?? '{}';
    const changes = JSON.stringify(JSON.parse(line).toolUseResult?.bashEditDiff ?? null);
    if (!changes.includes('mine.txt')) return unclear(`no list of changes: ${changes.slice(0, 200)}`);
    return changes.includes('.bare/') ? broken('files from .bare are listed') : works();
  },
};
