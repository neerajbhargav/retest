// CLAUDE_CODE_GLOB_NO_IGNORE=false should make Glob skip what .gitignore lists. Whether it does depends on the pattern:
// **/*.txt skips an ignored folder, and **/* returns everything in it.
//
// The report calls this a regression, but both patterns behave the same on every release that has the switch. ripgrep
// does the same thing on its own. Its --glob option "always overrides any other ignore logic".
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const testPattern = ({ pattern, ...bug }) => ({
  ...bug,

  setup(box) {
    box.commitAll();
    box.writeFolder('.', { '.gitignore': 'ignored/\n', 'kept/a.txt': '', 'ignored/b.txt': '' });
    return {
      env: { CLAUDE_CODE_GLOB_NO_IGNORE: 'false' },
      args: ['--tools=Glob'],
      replies: [[useTool('Glob', { pattern })]],
    };
  },

  judge(run) {
    const found = run.toolResult(0);
    if (!found.includes('kept/a.txt')) return unclear(`the ordinary file is missing too: ${found}`);
    return found.includes('ignored/b.txt') ? broken('it returned ignored/b.txt') : works();
  },
});

export default [
  testPattern({ id: '106461', title: "Glob returns gitignored files when it's told not to", pattern: '**/*' }),
  testPattern({
    id: '106461-narrower',
    title: 'Control for #106461: the same files with a narrower pattern',
    pattern: '**/*.txt',
  }),
];
