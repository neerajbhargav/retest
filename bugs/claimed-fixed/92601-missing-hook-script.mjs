// A hook can run in the background and wake Claude when it finds a problem. If its script file is gone, Python exits
// with the same code that means "found a problem", so Claude is woken again and again.
import { broken, MODEL, unclear, works } from '../../lib/test-kit.mjs';

export default {
  id: '92601',
  title: 'A hook with a missing script keeps waking Claude',
  namedFix: '2.1.287',

  setup(box) {
    const hook = { type: 'command', command: `echo ran >> ${box.outside('hook.txt')}; python3 /gone/review.py` };
    const prompt = JSON.stringify({ type: 'user', message: { role: 'user', content: 'RETEST go' } });
    return {
      settings: { hooks: { Stop: [{ hooks: [{ ...hook, asyncRewake: true }] }] } },
      replies: [],
      // Keeping the input open keeps the session alive, the way it is when you leave a terminal open.
      script: `(echo '${prompt}'; sleep 8) |
        claude -p --input-format stream-json --output-format stream-json --verbose --model ${MODEL}`,
    };
  },

  judge(run, box) {
    const timesRun = box.read(box.outside('hook.txt')).split('ran').length - 1;
    if (!timesRun) return unclear("the hook didn't run");
    const wakes = run.requests.length - 1;
    return wakes <= 1 ? works(`woken ${wakes} times`) : broken(`woken ${wakes} times in 8 seconds`);
  },
};
