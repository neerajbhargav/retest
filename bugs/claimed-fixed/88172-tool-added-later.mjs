// The same server as #114451, but it adds a tool in the middle of a session and never declared that it might.
import { testChangingTools } from './114451-tools-change-at-start.mjs';

export default testChangingTools({
  id: '88172',
  title: 'A new MCP tool is missed mid-session',
  namedFix: '2.1.346',
  when: 'added-undeclared',
  expected: 'alpha beta gamma',
});
