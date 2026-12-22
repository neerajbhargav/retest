// A SessionStart hook can set variables for the session. Every time the session is resumed they're added again,
// so the file grows with each resume.
import { broken, MODEL, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '96693',
  title: 'Hook variables are copied at every resume',
  namedFix: '2.1.347',

  setup(box) {
    box.write('hook.sh', '#!/bin/sh\necho "export RETEST_VARIABLE=bar" >> "$CLAUDE_ENV_FILE"\n', { executable: true });
    const session = '11111111-2222-4333-8444-555555555555';
    const flags = `--model ${MODEL} --dangerously-skip-permissions`;
    return {
      skipPermissions: true,
      settings: { hooks: { SessionStart: [{ hooks: [{ type: 'command', command: box.path('hook.sh') }] }] } },
      replies: [],
      script: `
        claude -p 'RETEST start' --session-id ${session} ${flags}
        for i in 1 2 3; do claude -p 'RETEST again' --resume ${session} ${flags}; done
        cat ~/.claude/session-env/*/* > variables.txt`,
    };
  },

  judge(run, box) {
    const copies = (box.read('variables.txt').match(/RETEST_VARIABLE/g) ?? []).length;
    if (!copies) return unclear('the hook set nothing');
    return copies === 1 ? works('1 copy after 3 resumes') : broken(`${copies} copies after 3 resumes`);
  },
};
