// #104161: the reporter's own repro.mjs. Only the paths, the fake API marker and an optional "keep the input open" control differ.
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';import {tool,text} from '../lib/fake-claude.mjs';import {DIR} from '../lib/releases.mjs';
const sdk=v=>{const sv='0.3.'+v.split('.')[2],d=path.join(DIR,'_sdk',sv);if(!fs.existsSync(d+'/.ok')){fs.mkdirSync(d,{recursive:true});fs.writeFileSync(d+'/package.json','{"type":"module","private":true}');execFileSync('npm',['install','@anthropic-ai/claude-agent-sdk@'+sv,'--ignore-scripts','--omit=optional','--no-audit','--no-fund','--loglevel=error'],{cwd:d,stdio:'ignore'});fs.writeFileSync(d+'/.ok','')}return fs.realpathSync(d)+'/node_modules/@anthropic-ai/claude-agent-sdk/sdk.mjs'};
const ASK="KBTEST Call ScheduleWakeup with delaySeconds 60, reason 'repro', prompt 'Say WOKE UP.'. Then end your turn with the single word: scheduled.";
const make=open=>({timeout:open?170000:115000,
 setup:c=>{const prompt=open?`(async function*(){ yield { type: "user", message: { role: "user", content: ${JSON.stringify(ASK)} }, parent_tool_use_id: null, session_id: "" }; await new Promise(r => setTimeout(r, 135000)); })()`:JSON.stringify(ASK);
  c.w('repro.mjs',`import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { query } from ${JSON.stringify(sdk(c.v))};
for await (const msg of query({ prompt: ${prompt}, options: { cwd: mkdtempSync(join(tmpdir(), "wakeup-repro-")), model: "sonnet", settingSources: [], allowedTools: ["ScheduleWakeup"], pathToClaudeCodeExecutable: ${JSON.stringify(c.T+'/run/claude')} } })) {
  if (msg.type === "assistant") for (const b of msg.message.content) console.log(b.type === "text" ? "said " + b.text : "called " + b.name);
  if (msg.type === "user") for (const b of msg.message.content ?? []) if (b.type === "tool_result") console.log("tool_result: " + (typeof b.content === "string" ? b.content : JSON.stringify(b.content)));
}
console.log("run ended");
`);
  return{sh:`mkdir -p "${c.T}/run" && ln -s "${c.binary}" "${c.T}/run/claude" && node "${c.proj}/repro.mjs"`,replies:[[tool('ScheduleWakeup',{delaySeconds:60,reason:'repro',prompt:'Say WOKE UP.',noop:false})],j=>JSON.stringify(j.messages.at(-1)).includes('Say WOKE UP.')&&j.messages.length>3?[text('WOKE UP')]:[text('scheduled')]]}},
 judge:o=>!o.out.includes('called ScheduleWakeup')?{s:'?',why:'the wakeup was never requested '+o.err.slice(0,200)}:o.out.includes('said WOKE UP')?{s:'good',why:'the wakeup fired'}:/Next wakeup scheduled/.test(o.out)?{s:'bad',why:'told Claude a wakeup was scheduled, then the run ended'}:{s:'good',why:'refused: '+(o.out.match(/tool_result: .*/)||[''])[0].slice(0,160)}});
export const wakeup={'104161-sdk':{fix:'2.1.299',title:'Agent SDK run drops a scheduled wakeup (string prompt)',...make(false)},'104161-sdk-open':{title:'Control for #104161: same script with the input kept open',...make(true)}};
