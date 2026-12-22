// --thinking-display summarized asks for a readable summary of Claude's thinking. On other companies' clouds the
// request goes out without it. The same command against Anthropic's own API is the control.
import { broken, unclear, works } from '../../lib/test-kit.mjs';

const testCloud = ({ cloud, model, settings, ...bug }) => ({
  ...bug,
  title: `The thinking display option is dropped on ${cloud}`,
  namedFix: '2.1.310',

  setup(box) {
    const claude = (name) => `claude -p 'RETEST go' --model ${name} --thinking-display summarized </dev/null`;
    return {
      replies: [],
      handleHttp(request, response, body) {
        if (!body.includes('RETEST go')) return false;
        const sent = box.outside(box.exists(box.outside('cloud-is-on')) ? 'cloud.json' : 'anthropic.json');
        // Only the first request counts. After an error Claude Code tries again with fewer options.
        if (!box.exists(sent)) box.write(sent, body);
        if (sent.endsWith('anthropic.json')) return false;
        response.writeHead(400, { 'content-type': 'application/json' }).end('{"message":"That is all we need."}');
        return true;
      },
      script: `
        ${claude('claude-opus-4-7')}
        touch ${box.outside('cloud-is-on')}
        export ${settings}
        ${claude(model)}`,
    };
  },

  judge(run, box) {
    const thinking = (name) => JSON.parse(box.read(box.outside(name)) || '{}').thinking;
    if (thinking('anthropic.json')?.display !== 'summarized')
      return unclear("Anthropic's own API didn't get it either");
    if (!thinking('cloud.json')) return unclear(`no thinking was asked of ${cloud}: ${run.stdout}${run.stderr}`);
    return thinking('cloud.json').display === 'summarized'
      ? works()
      : broken(`${cloud} got ${JSON.stringify(thinking('cloud.json'))}`);
  },
});

const AWS = 'AWS_REGION=us-east-1 AWS_ACCESS_KEY_ID=x AWS_SECRET_ACCESS_KEY=x';

export default [
  testCloud({
    id: '98984-bedrock',
    cloud: 'Bedrock',
    model: 'us.anthropic.claude-opus-4-7',
    settings: `CLAUDE_CODE_USE_BEDROCK=1 ${AWS} ANTHROPIC_BEDROCK_BASE_URL=$ANTHROPIC_BASE_URL`,
  }),
  testCloud({
    id: '98984-vertex',
    cloud: 'Vertex',
    model: 'claude-opus-4-7',
    settings:
      'CLAUDE_CODE_USE_VERTEX=1 CLAUDE_CODE_SKIP_VERTEX_AUTH=1 CLOUD_ML_REGION=us-east5 ANTHROPIC_VERTEX_PROJECT_ID=p ANTHROPIC_VERTEX_BASE_URL=$ANTHROPIC_BASE_URL',
  }),
  testCloud({
    id: '98984-mantle',
    cloud: 'Mantle',
    model: 'anthropic.claude-opus-4-7',
    settings: `CLAUDE_CODE_USE_MANTLE=1 CLAUDE_CODE_SKIP_MANTLE_AUTH=1 ${AWS} ANTHROPIC_BEDROCK_MANTLE_BASE_URL=$ANTHROPIC_BASE_URL`,
  }),
];
