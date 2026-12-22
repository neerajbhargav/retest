// The description of the Grep tool tells Claude about a parameter called "include" that doesn't exist.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '112938',
  title: "Grep's description names a parameter that doesn't exist",
  namedFix: '2.1.334',

  setup: () => ({ args: ['--tools=Grep'], replies: [] }),

  judge(run) {
    const grep = run.requests[0]?.tools.find((tool) => tool.name === 'Grep');
    if (!grep) return unclear("Grep wasn't offered");
    const { include, type } = grep.input_schema.properties;
    if (include) return unclear('the parameter exists');
    return /\binclude\b/.test(type?.description) ? broken(type.description.slice(0, 140)) : works();
  },
};
