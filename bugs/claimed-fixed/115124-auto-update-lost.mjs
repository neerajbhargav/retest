// Turn on auto-update for a plugin marketplace, then add the same marketplace again. The setting disappears.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '115124',
  title: 'Auto-update choice is lost when a marketplace is added again',
  namedFix: '2.1.347',

  setup(box) {
    const marketplace = box.outside('marketplace');
    box.writeFolder(marketplace, {
      '.claude-plugin/marketplace.json': {
        name: 'example',
        owner: { name: 'x' },
        plugins: [{ name: 'demo', source: './demo', description: 'd' }],
      },
      'demo/.claude-plugin/plugin.json': { name: 'demo', description: 'd', version: '1.0.0' },
    });
    box.write(
      'turn-on.mjs',
      `import fs from 'node:fs';
      const file = '.claude/settings.json';
      const settings = JSON.parse(fs.readFileSync(file));
      settings.extraKnownMarketplaces.example.autoUpdate = true;
      fs.writeFileSync(file, JSON.stringify(settings, null, 2));`,
    );
    const add = `claude plugin marketplace add ${marketplace} --scope project`;
    return { replies: [], script: `${add}; node turn-on.mjs && echo TURNED-ON; ${add} && echo ADDED-AGAIN` };
  },

  judge(run, box) {
    if (!run.stdout.includes('TURNED-ON') || !run.stdout.includes('ADDED-AGAIN'))
      return unclear(run.stdout + run.stderr);
    return box.read('.claude/settings.json').includes('"autoUpdate": true')
      ? works()
      : broken('autoUpdate is gone from the settings');
  },
};
