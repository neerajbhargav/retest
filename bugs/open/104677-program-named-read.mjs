// The settings allow a program called bin/read. It runs with some flags and is refused with others.
import { bash, broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '104677',
  title: 'An allowed program named "read" is refused with some flags',

  setup(box) {
    box.write('bin/read', '#!/bin/sh\necho RAN "$@"\n', { executable: true });
    return {
      settings: { permissions: { allow: ['Bash(bin/read *)'], defaultMode: 'dontAsk' } },
      replies: [[bash('bin/read x --side buy')], [bash('bin/read sheet --roots ES')]],
    };
  },

  judge(run) {
    if (!run.toolResult(0).includes('RAN')) return unclear(`refused with both flags: ${run.toolResult(0)}`);
    return run.toolResult(1).includes('RAN') ? works() : broken(run.toolResult(1));
  },
};
