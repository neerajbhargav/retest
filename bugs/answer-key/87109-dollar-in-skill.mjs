// A skill says something costs $20. Used with 25 arguments, "$20" is replaced by argument number 20.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

export default {
  id: '87109',
  title: '$20 in a skill is replaced by an argument',
  namedFix: '2.1.347',

  setup(box) {
    box.write(
      '.claude/skills/price/SKILL.md',
      '---\nname: price\ndescription: prices\n---\nIt costs $20 flat. First: $ARGUMENTS\n',
    );
    const words = Array.from({ length: 25 }, (_, index) => `w${index}`);
    return { skipPermissions: true, replies: [[useTool('Skill', { skill: 'price', args: words.join(' ') })]] };
  },

  judge(run) {
    const price = JSON.stringify(run.requests.at(-1)?.messages ?? '').match(/It costs (.{0,12}?) flat/)?.[1];
    if (!price) return unclear("the skill didn't load");
    return price === '$20' ? works() : broken(`"$20" became "${price}"`);
  },
};
