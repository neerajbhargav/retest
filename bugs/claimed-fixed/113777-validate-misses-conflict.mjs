// `claude plugin validate` says a marketplace is fine, although one of its plugins lists the same skill in two
// places that conflict and can't load. A marketplace without the conflict acts as the control.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '113777',
  title: "Plugin validate passes an entry that can't load",
  namedFix: '2.1.347',

  setup(box) {
    const writeMarketplace = (folder, extra) =>
      box.writeFolder(folder, {
        '.claude-plugin/marketplace.json': {
          name: 'repro',
          owner: { name: 'repro' },
          plugins: [{ name: 'demo', source: './plugin', description: 'd', ...extra }],
        },
        'plugin/.claude-plugin/plugin.json': {
          name: 'demo',
          description: 'd',
          version: '1.0.0',
          skills: ['./my-skill'],
        },
        'plugin/my-skill/SKILL.md': '---\nname: my-skill\ndescription: d\n---\nhi\n',
      });
    writeMarketplace('fine', {});
    writeMarketplace('conflict', { strict: false, skills: ['./my-skill'] });
    return {
      replies: [],
      script: 'claude plugin validate fine; echo FINE=$?; claude plugin validate conflict; echo CONFLICT=$?',
    };
  },

  judge(run) {
    if (!run.stdout.includes('FINE=0')) return unclear(`the control failed: ${run.stdout}${run.stderr}`);
    return run.stdout.includes('CONFLICT=0') ? broken('validation passed') : works();
  },
};
