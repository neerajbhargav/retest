// open bugs where a Claude Code engineer asked the reporter to re-test. `fix` is the release they named.
import fs from 'fs';import {tool,text,think} from '../lib/fake-claude.mjs';
const bash=c=>tool('Bash',{command:c,description:'test'});const ex=p=>fs.existsSync(p);const R=(o,i)=>o.results[i]?.text||'';const rd=p=>{try{return fs.readFileSync(p,'utf8')}catch{return ''}};
const by={args:['--dangerously-skip-permissions'],settings:{skipDangerousModePermissionPrompt:true,permissions:{defaultMode:'bypassPermissions'}}};
const main=o=>o.log.filter(l=>l.main);
const HP=`import { createInterface } from "node:readline";
const tools=[{name:"plain_probe",inputSchema:{type:"object",properties:{text:{type:"string"}}}},{name:"json_probe",inputSchema:{type:"object",properties:{text:{type:"string"}}}}];
const reply=n=>n==="plain_probe"?"mcp-plain-probe-4b1d plain":JSON.stringify({hookSpecificOutput:{hookEventName:"UserPromptSubmit",additionalContext:"mcp-json-probe-8e6a"}});
const send=m=>process.stdout.write(JSON.stringify(m)+"\\n");
createInterface({input:process.stdin}).on("line",l=>{const{id,method,params}=JSON.parse(l);if(id===undefined)return;
if(method==="initialize")return send({jsonrpc:"2.0",id,result:{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"hook-probe",version:"1"}}});
if(method==="tools/list")return send({jsonrpc:"2.0",id,result:{tools}});
if(method==="tools/call")return send({jsonrpc:"2.0",id,result:{content:[{type:"text",text:reply(params.name)}]}});send({jsonrpc:"2.0",id,result:{}})});`;
const RS=`import fs from "node:fs";import { createInterface } from "node:readline";const L=process.argv[2],C=process.argv[3];const n=+(fs.existsSync(C)?fs.readFileSync(C,"utf8"):0)+1;fs.writeFileSync(C,String(n));
const log=x=>fs.appendFileSync(L,n+" "+x+"\\n");log("started");const send=m=>process.stdout.write(JSON.stringify(m)+"\\n");
createInterface({input:process.stdin}).on("line",l=>{const{id,method,params}=JSON.parse(l);log(method);if(id===undefined)return;
if(method==="initialize")return send({jsonrpc:"2.0",id,result:{protocolVersion:params.protocolVersion,capabilities:{tools:{listChanged:true}},serverInfo:{name:"r",version:"1"}}});
if(method==="tools/list")return send({jsonrpc:"2.0",id,result:{tools:[{name:"echo",inputSchema:{type:"object",properties:{}}},...(n>1?[{name:"added_later",inputSchema:{type:"object",properties:{}}}]:[])]}});
if(method==="tools/call"){send({jsonrpc:"2.0",id,result:{content:[{type:"text",text:"pong"+n}]}});if(n===1)setTimeout(()=>process.exit(0),150);return}send({jsonrpc:"2.0",id,result:{}})});`;
const mod=(c,d,files)=>{for(const k in files)c.w(d+'/'+k,files[k])};
export const asks={
 117229:{fix:'2.1.352',title:'claude -p loses the answer when the reply after a tool is empty or only thinking',
  setup:c=>({...by,replies:[[text('ANSWER-ONE'),bash('echo hi')],[think('nothing more')]]}),
  judge:o=>!R(o,0).includes('hi')?{s:'?',why:'control '+R(o,0).slice(0,100)}:o.out.includes('ANSWER-ONE')?{s:'good'}:{s:'bad',why:'printed: '+JSON.stringify(o.out.slice(0,80))}},
 117290:{fix:'2.1.352',title:'claude -p prints only the last of several text blocks',
  setup:c=>({replies:[[text('Mean: '),text('42'),text(' (verified).')]]}),
  judge:o=>!o.out.includes('(verified).')?{s:'?',why:'out '+JSON.stringify(o.out.slice(0,80))}:/Mean:\s*42\s*\(verified\)/.test(o.out)?{s:'good'}:{s:'bad',why:'printed '+JSON.stringify(o.out.trim())}},
 104826:{fix:'2.1.347',title:'Plain text from an mcp_tool hook never reaches Claude',
  setup:c=>{c.w('hp.mjs',HP);const h=t=>({type:'mcp_tool',server:'hp',tool:t,input:{text:'x'}});c.w('mcp.json',{mcpServers:{hp:{type:'stdio',command:c.NODE,args:[c.proj+'/hp.mjs']}}});
   const msg=t=>JSON.stringify({type:'user',message:{role:'user',content:t}});c.w('in.sh',`#!/bin/sh\nsleep 1\nprintf '%s\\n' '${msg('KBTEST one')}'\nsleep 3\nprintf '%s\\n' '${msg('KBTEST two')}'\nsleep 2\n`,0o755);
   return{settings:{hooks:{UserPromptSubmit:[{hooks:[h('plain_probe'),h('json_probe'),{type:'command',command:'echo command-control-2d9f'}]}]}},replies:[],sh:`./in.sh | claude -p --input-format stream-json --output-format stream-json --verbose --model claude-sonnet-4-5-20250929 --mcp-config ${c.proj}/mcp.json --strict-mcp-config`}},
  judge:o=>{const s=JSON.stringify(main(o).at(-1)?.body.messages||'');return !(s.includes('mcp-json-probe-8e6a')&&s.includes('command-control-2d9f'))?{s:'?',why:'controls: json '+s.includes('mcp-json-probe-8e6a')+', command '+s.includes('command-control-2d9f')+' '+o.err.slice(0,150)}:s.includes('mcp-plain-probe-4b1d')?{s:'good'}:{s:'bad',why:'JSON and command hooks arrived, plain text did not'}}},
 115124:{fix:'2.1.347',title:'marketplace add drops autoUpdate from settings',
  setup:c=>{const m=c.T+'/mk';c.w(m+'/.claude-plugin/marketplace.json',{name:'example',owner:{name:'x'},plugins:[{name:'demo',source:'./demo',description:'d'}]});c.w(m+'/demo/.claude-plugin/plugin.json',{name:'demo',description:'d',version:'1.0.0'});
   c.w('patch.mjs',`import fs from 'fs';const p='.claude/settings.json';const j=JSON.parse(fs.readFileSync(p));j.extraKnownMarketplaces.example.autoUpdate=true;fs.writeFileSync(p,JSON.stringify(j,null,2));`);
   return{replies:[],sh:`claude plugin marketplace add ${m} --scope project; node patch.mjs && echo PATCHED; claude plugin marketplace add ${m} --scope project; echo EXIT=$?`}},
  judge:(o,c)=>{const j=rd(c.proj+'/.claude/settings.json');return !/PATCHED/.test(o.out)||!/EXIT=0/.test(o.out)?{s:'?',why:(o.out+o.err).replace(/\s+/g,' ').slice(0,220)}:/"autoUpdate": true/.test(j)?{s:'good'}:{s:'bad',why:'autoUpdate gone from settings after the second add'}}},
 113777:{fix:'2.1.347',title:'plugin validate passes a marketplace entry that cannot load',
  setup:c=>{const mk=(d,strict)=>{c.w(d+'/.claude-plugin/marketplace.json',{name:'repro',owner:{name:'repro'},plugins:[{name:'demo',source:'./plugin',description:'d',...(strict?{}:{strict:false,skills:['./my-skill']})}]});c.w(d+'/plugin/.claude-plugin/plugin.json',{name:'demo',description:'d',version:'1.0.0',skills:['./my-skill']});c.w(d+'/plugin/my-skill/SKILL.md','---\nname: my-skill\ndescription: d\n---\nhi\n')};mk('ok',true);mk('conflict',false);
   return{replies:[],sh:'claude plugin validate ok; echo OK=$?; claude plugin validate conflict; echo CONFLICT=$?'}},
  judge:o=>!/OK=0/.test(o.out)?{s:'?',why:'control failed '+(o.out+o.err).replace(/\s+/g,' ').slice(0,200)}:/CONFLICT=0/.test(o.out)?{s:'bad',why:'validation passed'}:{s:'good',why:(o.out+o.err).split('OK=0')[1].replace(/\s+/g,' ').slice(0,140)}},
 110291:{fix:'2.1.347',title:'plugin validate rejects .ts imports that load fine',
  setup:c=>{const f=(imp,bad)=>({'.claude-plugin/plugin.json':{name:'ts-import-repro',version:'0.1.0',description:'d'},'hooks/hooks.json':{modules:['./register.ts']},'hooks/greeting.ts':"export const greeting = (name: string): string => `hello, ${name}`\n"+(bad?'export const n: number = "text"\n':''),
    'hooks/register.ts':`import type { Register } from 'claude-code'\nimport { greeting } from '${imp}'\n\nexport const register: Register = on => {\n  on('session.start', async ($, e, next) => {\n    await $.command.register({ name: 'greet', description: 'Say hello' })\n    return next(e)\n  })\n  on('command.run', { command: 'greet' }, async (_$, e) => ({ text: greeting(e.args || 'world') }))\n}\n`});
   mod(c,'a',f('./greeting.ts'));mod(c,'typeerr',f('./greeting',true));return{replies:[],sh:'claude plugin validate a; echo A=$?; echo ----; claude plugin validate typeerr; echo B=$?'}},
  judge:o=>{const[a,b]=(o.out+'').split('----');return !/TS2322/.test(b||'')?{s:'?',why:'type check did not run: '+(o.out+o.err).replace(/\s+/g,' ').slice(0,260)}:/TS5097/.test(a)?{s:'bad',why:'TS5097 on a .ts import'}:{s:'good'}}},
 103055:{fix:'2.1.349',title:'plugin test output is cut off on a pipe, exit 0',
  setup:c=>{mod(c,'p',{'.claude-plugin/plugin.json':{name:'big',version:'0.1.0',description:'d'},'hooks/hooks.json':{modules:['./register.ts']},'hooks/register.ts':"import type { Register } from 'claude-code'\nexport const register: Register = on => { on('session.start', async ($, e, next) => next(e)) }\n",
    'tests/a.test.ts':"import { expect, test } from 'claude-code/testing'\nfor (let i = 0; i < 700; i++) test('row ' + i + ' ' + 'x'.repeat(200), async () => { expect(1).toEqual(1) })\n"});
   return{replies:[],sh:`claude plugin test p > file.txt 2>&1; echo FILE=$?; (claude plugin test p 2>&1; echo PIPE=$? >&2) | (sleep 2; cat) > pipe.txt`}},
  judge:(o,c)=>{const f=rd(c.proj+'/file.txt'),p=rd(c.proj+'/pipe.txt');const n=s=>(s.match(/row \d+ /g)||[]).length;return n(f)<700||f.length<7e4?{s:'?',why:`file run: ${n(f)} rows ${f.length} bytes ${f.slice(-200).replace(/\s+/g,' ')}`}:n(p)>=700&&p.trim().slice(-20)===f.trim().slice(-20)||n(p)>=700&&/pass/.test(p.slice(-200))?{s:'good',why:`${p.length} of ${f.length} bytes`}:{s:'bad',why:`pipe got ${p.length} of ${f.length} bytes, ${o.err.match(/PIPE=\d+/)}`}}},
 96033:{fix:'2.1.347',title:'Resume sends an invalid previous_message_id after a connection error',
  setup:c=>({replies:[[bash('echo hi')],[text('done')]],env:{CLAUDE_CODE_MAX_RETRIES:'0'},settings:{permissions:{allow:['Bash(echo *)']}},drop:(step,j)=>step===1&&!JSON.stringify(j.messages).includes('SECOND'),sh:`claude -p --model claude-sonnet-4-5-20250929 'KBTEST one'; echo FIRST=$?; claude -p --continue --model claude-sonnet-4-5-20250929 'KBTEST SECOND'; echo SECOND=$?`}),
  judge:o=>{const l=main(o).filter(x=>JSON.stringify(x.body.messages).includes('SECOND'));if(!l.length||!/FIRST=1/.test(o.out))return{s:'?',why:'no resumed request '+o.out.slice(0,150)};const ids=l.map(x=>x.body.diagnostics?.previous_message_id);if(ids.every(x=>x===undefined)&&!main(o).some(x=>x.body.diagnostics))return{s:'?',why:'client never sends the field here'};const bad=ids.find(x=>x&&!/^msg_/.test(x));return bad?{s:'bad',why:'sent '+bad}:{s:'good',why:JSON.stringify(ids)}}},
 104161:{fix:'2.1.299',title:'ScheduleWakeup in a headless run promises a wakeup that never fires',
  setup:c=>({...by,replies:[[tool('ScheduleWakeup',{delaySeconds:60,reason:'repro',prompt:'Say WOKE UP.',noop:false})],[text('scheduled')]]}),timeout:240000,
  judge:o=>{if(o.timedOut)return{s:'?',why:'still running at the time limit'};const t=main(o)[0]?.body.tools?.map(t=>t.name)||[];const r=R(o,0);return /wakeup scheduled/i.test(r)?(main(o).some(x=>JSON.stringify(x.body.messages.at(-1)).includes('WOKE UP'))?{s:'good',why:'it fired'}:{s:'bad',why:`said "${r.slice(0,60)}", exited after ${(o.ms/1000).toFixed(1)}s, never fired`}):{s:t.includes('ScheduleWakeup')?'good':'?',why:(t.includes('ScheduleWakeup')?'refused: ':'tool not offered: ')+r.slice(0,160)}}},
 108287:{fix:'2.1.347',title:'Restarted MCP server is never asked for its tools again',
  setup:c=>{c.w('rs.mjs',RS);c.w('mcp.json',{mcpServers:{r:{type:'stdio',command:c.NODE,args:[c.proj+'/rs.mjs',c.T+'/rs.log',c.T+'/rs.n']}}});return{args:['--dangerously-skip-permissions','--mcp-config',c.proj+'/mcp.json','--strict-mcp-config'],settings:by.settings,replies:[[tool('mcp__r__echo',{})],[bash('sleep 2')],[tool('mcp__r__echo',{})],[bash('sleep 2')],[text('done')]]}},
  judge:(o,c)=>{const l=rd(c.T+'/rs.log').trim().split('\n');return !R(o,0).includes('pong1')||!l.includes('2 tools/call')?{s:'?',why:'no reconnect: '+l.join(',').slice(0,200)+' '+R(o,2).slice(0,80)}:l.includes('2 tools/list')?{s:'good'}:{s:'bad',why:'second process got tools/call but no tools/list'}}},
 72957:{title:'Write turns the literal text \\uE010 into the character (no staff reply; #116688 names 2.1.349)',
  setup:c=>({...by,replies:[[tool('Write',{file_path:c.proj+'/u.txt',content:'t: "\\uE010" plain é\n'})],[text('done')]]}),
  judge:(o,c)=>{const t=rd(c.proj+'/u.txt');return !t.includes('plain é')?{s:'?',why:'write failed '+R(o,0).slice(0,120)}:t.includes('\\uE010')?{s:'good'}:{s:'bad',why:'file has '+JSON.stringify(t)}}},
};
