// Claude can update its task list several times at once. Every update reports success, but some of them are lost.
// The same updates sent one after the other are the control.
import { broken, unclear, useTool, works } from '../../lib/test-kit.mjs';

const FIELDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const missing = (task) => FIELDS.filter((field) => !task.includes(`"${field}"`));

export default {
  id: '97903',
  title: 'Task updates made at the same time are lost',
  namedFix: '2.1.330',
  tries: 5,

  setup() {
    const create = (subject) => useTool('TaskCreate', { subject, description: 'd' });
    const update = (taskId, field) => useTool('TaskUpdate', { taskId, metadata: { [field]: true } });
    return {
      skipPermissions: true,
      args: ['--tools=TaskCreate,TaskUpdate,TaskGet,TaskList'],
      replies: [
        [create('at once'), create('one by one')],
        FIELDS.map((field) => update('1', field)),
        ...FIELDS.map((field) => [update('2', field)]),
      ],
    };
  },

  judge(run, box) {
    const task = (id) => box.findFiles('~/.claude/tasks', `/${id}.json`).map(box.read).join('');
    if (!task(1) || !task(2)) return unclear(`no tasks were saved: ${run.toolResult(0)}`);
    if (missing(task(2)).length) return unclear(`updates sent one by one are lost too: ${missing(task(2))}`);
    return missing(task(1)).length ? broken(`${missing(task(1)).length} of 8 updates are gone`) : works();
  },
};
