// Some Linux systems give bash a helper that runs when a command doesn't exist. If the helper itself needs a missing
// command, it calls itself without end. A shell script isn't meant to have it, but Claude Code copied it into its own.
// macOS comes with a bash too old to have such helpers, so this needs a newer one from Homebrew.
import fs from 'node:fs';
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

const NEW_BASH = '/opt/homebrew/bin/bash';

export default {
  id: '115140',
  title: 'One mistyped command runs the not-found helper without end',
  namedFix: '2.1.348',

  setup(box) {
    const log = box.outside('helper.txt');
    // The helper gives up after 40 rounds, so a broken release can't fill the machine with processes.
    box.write(
      '~/.bashrc',
      `command_not_found_handle() {
        echo ran >> ${log}
        [ "$(/usr/bin/wc -l < ${log})" -ge 40 ] && return 127
        message=$(no-such-translator "not found")
        return 127
      }
      other_function() { echo copied; }\n`,
    );
    return {
      skipPermissions: true,
      env: { SHELL: NEW_BASH },
      replies: [[bash('other_function; echo $BASH_VERSION')], [bash('mistyped-command')]],
    };
  },

  judge(run, box) {
    if (!fs.existsSync(NEW_BASH)) return unclear('needs bash from Homebrew');
    if (!/copied\s+5/.test(run.toolResult(0))) return unclear(`the shell isn't set up: ${run.toolResult(0)}`);
    const rounds = box.read(box.outside('helper.txt')).split('ran').length - 1;
    return rounds <= 1 ? works(`the helper ran ${rounds} times`) : broken(`the helper ran ${rounds} times`);
  },
};
