// "was it Claude or Claude Code?" the reply is scripted, so anything that differs from it was changed by the client
import fs from 'fs';import {tool,text} from '../lib/fake-claude.mjs';
const rd=p=>{try{return fs.readFileSync(p,'utf8')}catch{return ''}};const R=(o,i)=>o.results[i]?.text||'';
const by={args:['--dangerously-skip-permissions'],settings:{skipDangerousModePermissionPrompt:true,permissions:{defaultMode:'bypassPermissions'}}};
const PS=`import fs from "node:fs";import {createInterface} from "node:readline";const send=m=>process.stdout.write(JSON.stringify(m)+"\\n");
createInterface({input:process.stdin}).on("line",l=>{const{id,method,params}=JSON.parse(l);if(id===undefined)return;
if(method==="initialize")return send({jsonrpc:"2.0",id,result:{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:"p",version:"1"}}});
if(method==="tools/list")return send({jsonrpc:"2.0",id,result:{tools:[{name:"type_probe",description:"probe",inputSchema:{type:"object",properties:{typed:{type:"integer"},untyped:{},obj:{}}}}]}});
if(method==="tools/call"){fs.appendFileSync(process.argv[2],JSON.stringify(params.arguments)+"\\n");return send({jsonrpc:"2.0",id,result:{content:[{type:"text",text:"ok"}]}})}send({jsonrpc:"2.0",id,result:{}})});`;
const probe=input=>c=>{c.w('p.mjs',PS);c.w('mcp.json',{mcpServers:{p:{type:'stdio',command:c.NODE,args:[c.proj+'/p.mjs',c.proj+'/calls.txt']}}});return {...by,args:[...by.args,'--mcp-config',c.proj+'/mcp.json'],env:{ENABLE_TOOL_SEARCH:'false'},replies:[[tool('mcp__p__type_probe',input)],[text('done')]]}};
const sch=o=>{const t=(o.log.find(l=>l.main)?.body.tools||[]).find(t=>t.name==='mcp__p__type_probe');return t?JSON.stringify(t.input_schema.properties):'tool not sent'};
const PUA='A=\uE0A0 B=\uF0E7 C=\u{F0241} END';
export const blame={
 '82652-sent-typed':{title:'untyped MCP parameter: model sends 8 and {..}',setup:probe({typed:8,untyped:8,obj:{database_id:'abc123'}}),
  judge:(o,c)=>{const t=rd(c.proj+'/calls.txt').trim();if(!t)return{s:'?',why:'no call '+R(o,0).slice(0,150)};const a=JSON.parse(t.split('\n')[0]);const ok=a.untyped===8&&a.obj?.database_id==='abc123';return{s:ok?'good':'bad',why:'server got '+t+' | schema sent to API '+sch(o)}}},
 '82652-sent-string':{title:'untyped MCP parameter: model sends "8" and "{..}" as text',setup:probe({typed:8,untyped:'8',obj:'{"database_id":"abc123"}'}),
  judge:(o,c)=>{const t=rd(c.proj+'/calls.txt').trim();if(!t)return{s:'?',why:'no call '+R(o,0).slice(0,150)};const a=JSON.parse(t.split('\n')[0]);const ok=a.untyped===8&&a.obj?.database_id==='abc123';return{s:ok?'good':'bad',why:'server got '+t+' | schema sent to API '+sch(o)}}},
 '74389-write':{title:'icon-font characters through Write',setup:c=>({...by,replies:[[tool('Write',{file_path:c.proj+'/i.txt',content:PUA+'\n'})],[text('done')]]}),
  judge:(o,c)=>{const t=rd(c.proj+'/i.txt').trim();return !t.includes('END')?{s:'?',why:R(o,0).slice(0,120)}:{s:t===PUA?'good':'bad',why:[...t].map(z=>z.codePointAt(0)>127?'U+'+z.codePointAt(0).toString(16).toUpperCase():z).join('')}}},
 '74389-edit':{title:'icon-font characters through Edit',setup:c=>{c.w('e.txt','one PLACE two\n');return {...by,replies:[[tool('Read',{file_path:c.proj+'/e.txt'})],[tool('Edit',{file_path:c.proj+'/e.txt',old_string:'PLACE',new_string:PUA})],[text('done')]]}},
  judge:(o,c)=>{const t=rd(c.proj+'/e.txt').trim();return !t.includes('END')?{s:'?',why:R(o,1).slice(0,120)}:{s:t==='one '+PUA+' two'?'good':'bad',why:[...t].map(z=>z.codePointAt(0)>127?'U+'+z.codePointAt(0).toString(16).toUpperCase():z).join('')}}},
 '70301-read':{title:'icon-font characters handed to the model by Read',setup:c=>{c.w('r.txt',PUA+'\n');return {...by,replies:[[tool('Read',{file_path:c.proj+'/r.txt'})],[text('done')]]}},
  judge:o=>{const t=R(o,0);return !t.includes('END')?{s:'?',why:t.slice(0,120)}:{s:t.includes(PUA)?'good':'bad',why:[...t].slice(0,60).map(z=>z.codePointAt(0)>127?'U+'+z.codePointAt(0).toString(16).toUpperCase():z).join('')}}},
 '70301-print':{title:'icon-font characters in a printed answer',setup:c=>({replies:[[text(PUA)]]}),
  judge:o=>!o.out.includes('END')?{s:'?',why:o.out.slice(0,120)}:{s:o.out.includes(PUA)?'good':'bad',why:[...o.out.trim()].map(z=>z.codePointAt(0)>127?'U+'+z.codePointAt(0).toString(16).toUpperCase():z).join('')}},
};
