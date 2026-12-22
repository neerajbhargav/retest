// `claude plugin eval` lets you pick the model that grades the answers. A name like haiku[1m] works for --model, but as
// --judge-model it reached Anthropic as plain "haiku", which isn't the name of a model. That is fixed, but "default"
// still goes out as it was typed. Plain haiku is the control.
import { broken, MODEL, unclear, works } from '../../lib/test-kit.mjs';

const testName = ({ name, ...bug }) => ({
  ...bug,

  setup(box) {
    box.writeFolder('plugin', {
      '.claude-plugin/plugin.json': { name: 'demo', version: '1.0.0', description: 'd' },
      'evals/hello/prompt.md': '---\nmax_turns: 2\nallowed_tools: [Read]\n---\n\nSay hello.\n',
      'evals/hello/graders/criteria.md': '---\ntype: llm\nweight: 1\n---\n\nGRADE-THIS: the answer says hello.\n',
    });
    const evaluate = (judge) =>
      `claude plugin eval plugin --trust-plugin --no-publish --runs 1 --ablation none --model ${MODEL} --judge-model '${judge}' </dev/null`;
    const log = box.outside('models.txt');
    return {
      replies: [],
      handleHttp(request, response, body) {
        const { model } = JSON.parse(body || '{}');
        if (body.includes('GRADE-THIS')) box.write(log, `${box.read(log)}judge ${model}\n`);
        if (body.includes('RETEST same name')) box.write(log, `${box.read(log)}claude ${model}\n`);
        return false;
      },
      script: [evaluate('haiku'), `claude -p 'RETEST same name' --model '${name}' </dev/null`, evaluate(name)].join(
        '\n',
      ),
    };
  },

  judge(run, box) {
    // A grader can ask more than once, so split the log at the line that `claude -p` wrote.
    const log = box.read(box.outside('models.txt'));
    const [control, rest] = log.split(/^claude /m);
    const [expected, judged] = rest?.split('\n') ?? [];
    if (!control.startsWith('judge claude-haiku')) return unclear(`the control: ${control} ${run.stdout}`);
    if (!expected?.startsWith('claude-')) return unclear(`--model doesn't accept this name either: ${run.stderr}`);
    if (!judged) return unclear(`nothing was graded: ${run.stdout}${run.stderr}`);
    const got = judged.replace('judge ', '');
    return got === expected ? works() : broken(`--model asks for ${expected}, --judge-model for ${got}`);
  },
});

export default [
  testName({
    id: '98200',
    title: "Plugin eval doesn't understand the judge model haiku[1m]",
    namedFix: '2.1.348',
    name: 'haiku[1m]',
  }),
  testName({
    id: '98200-default',
    title: "Plugin eval doesn't understand the judge model default",
    name: 'default',
  }),
];
