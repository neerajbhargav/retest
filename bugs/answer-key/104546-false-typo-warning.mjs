// A permission rule for the Cd tool gets a warning that no such tool exists. A rule for a tool that really doesn't
// exist is the control.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '104546',
  title: 'A valid Cd() rule is called a typo',
  namedFix: '2.1.334',

  setup: () => ({ settings: { permissions: { deny: ['Cd(//tmp/cd-probe)', 'Zzz(//tmp/x)'] } }, replies: [] }),

  judge(run) {
    const printed = run.stderr + run.stdout;
    if (!printed.includes('Zzz')) return unclear('the control rule got no warning');
    return /Cd\([^\n]*matches no/.test(printed) ? broken(printed.match(/[^\n]*Cd\([^\n]*/)[0]) : works();
  },
};
