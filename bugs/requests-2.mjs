import fs from 'fs';import {tool,text,think} from '../lib/fake-claude.mjs';import {asks} from './requests-1.mjs';
const bash=c=>tool('Bash',{command:c,description:'test'});const R=(o,i)=>o.results[i]?.text||'';const rd=p=>{try{return fs.readFileSync(p,'utf8')}catch{return ''}};
const by={args:['--dangerously-skip-permissions'],settings:{skipDangerousModePermissionPrompt:true,permissions:{defaultMode:'bypassPermissions'}}};
const PASS=`import type { Register } from 'claude-code'\n\nexport const register: Register = (on) => {\n  on('turn.step', async function* ($, e, next) {\n    const stream = next(e)\n    for (;;) {\n      const piece = await stream.next()\n      if (piece.done) return piece.value\n      yield piece.value\n    }\n  })\n}\n`;
export const asks2={
 108113:{fix:'2.1.347',title:'With a mod on, tool calls whose id has a colon do not run',
  setup:c=>{c.w('hookmod/.claude-plugin/plugin.json',{name:'hookmod',version:'1.0.0',description:'Registers one passthrough turn.step hook.'});c.w('hookmod/hooks/hooks.json',{modules:['./passthrough.ts']});c.w('hookmod/hooks/passthrough.ts',PASS+`\n// marker\nimport { appendFileSync } from 'node:fs'\n`.slice(0,0));
   const b=(id,x)=>({...bash('echo '+x+' >> ran.txt'),id});return{...by,args:[...by.args,'--plugin-dir',c.proj+'/hookmod','--debug-file',c.T+'/dbg.txt'],replies:[[b('Bash0','P0'),b('Bash1','P1')],[b('Bash:0','C0'),b('Bash:1','C1'),b('Bash:2','C2')],[text('done')]]}},
  judge:(o,c)=>{const r=rd(c.proj+'/ran.txt'),d=rd(c.T+'/dbg.txt');const on=/turn\.step/.test(d)||/hookmod/.test(d);if(!(r.includes('P0')&&r.includes('P1')))return{s:'?',why:'plain ids did not run'};if(!on)return{s:'?',why:'mod not loaded: '+d.slice(0,120)};const n=['C0','C1','C2'].filter(x=>r.includes(x));return n.length===3?{s:'good',why:/turn\.step/.test(d)?'hook seen in debug log':'mod loaded'}:{s:'bad',why:'only '+(n.join(',')||'none')+' of 3 ran'}}},
 109252:{fix:'2.1.349',title:'plugin test --file loses the end of its report on a pipe',
  setup:c=>{c.w('p/.claude-plugin/plugin.json',{name:'big',version:'0.1.0',description:'d'});c.w('p/hooks/hooks.json',{modules:['./register.ts']});c.w('p/hooks/register.ts','export function register() {}\n');
   c.w('p/tests/big.test.ts',"import { test, expect } from 'claude-code/testing'\n\nconst count = 2000\nfor (let index = 0; index < count; index++) {\n  test(`row ${index}: ${'report transport '.repeat(6)}`, () => {\n    expect(index).toBeLessThan(count)\n  })\n}\n");
   return{replies:[],sh:`claude plugin test --file $PWD/p/tests/big.test.ts $PWD/p > file.txt 2> err.txt; echo FILE=$?; head -c 300 err.txt; claude plugin test --file $PWD/p/tests/big.test.ts $PWD/p 2>/dev/null | (sleep 2; cat) > pipe.txt; echo done`}},
  judge:(o,c)=>{const f=rd(c.proj+'/file.txt'),p=rd(c.proj+'/pipe.txt');const n=s=>(s.match(/row \d+: /g)||[]).length;return n(f)<2000?{s:'?',why:'file run has '+n(f)+' rows, '+f.length+' bytes '+f.slice(0,150)}:n(p)>=2000?{s:'good',why:p.length+' of '+f.length+' bytes'}:{s:'bad',why:`pipe got ${p.length} of ${f.length} bytes`}}},
 104991:{fix:'2.1.352',title:'Grep with a one-level glob (*/) misses files',
  setup:c=>{for(const d of ['a','b']){c.w(`sub/${d}/x.ts`,'NEEDLE\n')}c.w('sub/top.ts','NEEDLE\n');return{...by,args:[...by.args,'--tools=Grep'],replies:[[tool('Grep',{pattern:'NEEDLE',path:c.proj+'/sub',output_mode:'files_with_matches'})],[tool('Grep',{pattern:'NEEDLE',path:c.proj+'/sub',glob:'*/x.ts',output_mode:'files_with_matches'})],[text('done')]]}},
  judge:o=>!/a\/x\.ts/.test(R(o,0))?{s:'?',why:'control '+R(o,0).slice(0,120)}:/a\/x\.ts/.test(R(o,1))&&/b\/x\.ts/.test(R(o,1))?{s:'good'}:{s:'bad',why:R(o,1).slice(0,120)}},
 '117301a':{fix:'2.1.352',title:'as #117301',...{}},
};
delete asks2['117301a'];
