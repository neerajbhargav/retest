#!/usr/bin/env node
// Replays a Claude Code bug report against real releases, with a script standing in for Claude. See README.md.
import fs from 'fs';import {run} from './lib/run.mjs';import {versions,latest,compare,publishedAt} from './lib/releases.mjs';import {bugs} from './bugs/all.mjs';
const WORD={good:'works',bad:'broken','?':'unclear'};const [cmd,...args]=process.argv.slice(2);
const need=id=>{if(!bugs[id]){console.error(`No test for "${id}". Run: node retest.mjs list`);process.exit(1)}return bugs[id]};
const one=async(id,v)=>{let r=await run(v,need(id),{timeout:bugs[id].timeout});if(r.s==='?')r=await run(v,bugs[id],{timeout:bugs[id].timeout});return r};
const say=(id,v,r)=>console.log(`#${id}  ${v.padEnd(8)} ${WORD[r.s].padEnd(8)} ${(r.ms/1000).toFixed(1).padStart(5)}s  ${(r.why||'').replace(/<system-reminder>[\s\S]*/,'').replace(/\s+/g,' ').trim().slice(0,160)}`);
if(cmd==='list')for(const id in bugs)console.log(id.padEnd(20),bugs[id].title||'');
else if(cmd==='check'){const [id,...vs]=args;need(id);for(const v of vs.length?vs:[latest])say(id,v,await one(id,v))}
else if(cmd==='find'){
  const [id,lo='2.1.316',hi=latest]=args;need(id);const V=versions;let a=V.indexOf(lo),b=V.indexOf(hi);if(a<0||b<0||a>=b){console.error('Give two published releases, older first.');process.exit(1)}
  const t=async i=>{const r=await one(id,V[i]);say(id,V[i],r);return r.s};const A=await t(a),B=await t(b);
  if(A===B||A==='?'||B==='?')console.log(`No change found: ${WORD[A]} on ${lo}, ${WORD[B]} on ${hi}.`);
  else{while(b-a>1){let m=(a+b)>>1,s=await t(m);for(let k=m;s==='?'&&++k<b;){s=await t(k);m=k}if(s==='?')break;if(s===A)a=m;else b=m}
    console.log(`\n#${id} is ${WORD[A]} on ${V[a]} and ${WORD[B]} from ${V[b]} (${publishedAt(V[b]).slice(0,10)}).${bugs[id].fix?` Anthropic named ${bugs[id].fix}.`:''}`)}}
else if(cmd==='grid'){
  const [lo='2.1.316',hi=latest,...ids]=args;const V=versions.filter(v=>compare(v,lo)>=0&&compare(v,hi)<=0),list=ids.length?ids:Object.keys(bugs).filter(i=>!/^104161/.test(i));list.forEach(need);const cells={},jobs=list.flatMap(id=>V.map(v=>[id,v]));
  await Promise.all([1,2,3,4].map(async()=>{while(jobs.length){const [id,v]=jobs.shift();const r=await one(id,v);(cells[id]??={})[v]=r.s}}));
  console.log(`${V[0]} to ${V.at(-1)}, one mark per release. X broken, . works, ? unclear\n`);for(const id of list)console.log(String(id).padEnd(18),V.map(v=>({good:'.',bad:'X','?':'?'})[cells[id][v]]).join(''),bugs[id].title||'');
  fs.writeFileSync('results/last-grid.json',JSON.stringify({releases:V,cells},null,1))}
else console.log('node retest.mjs list\nnode retest.mjs check <bug> [release ...]\nnode retest.mjs find <bug> [older release] [newer release]\nnode retest.mjs grid [from] [to] [bug ...]');
process.exit(0);
