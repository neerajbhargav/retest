// Lists every published Claude Code release and downloads one from the public npm registry into releases/<version>.
import fs from 'fs';import path from 'path';import {execFileSync} from 'child_process';import {fileURLToPath} from 'url';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),DIR=path.join(ROOT,'releases');
if(process.platform!=='darwin'){console.error('retest runs on macOS only for now: it seals each run with sandbox-exec.');process.exit(1)}
fs.mkdirSync(DIR,{recursive:true});
const NPM='https://registry.npmjs.org/',MAIN='@anthropic-ai/claude-code',NATIVE=`${MAIN}-darwin-${process.arch}`;
const META=path.join(DIR,'_index.json'),fresh=fs.existsSync(META)&&Date.now()-fs.statSync(META).mtimeMs<36e5;
const slim=async n=>{const r=await fetch(NPM+n.replace('/','%2f'));if(!r.ok)throw new Error(`npm registry said ${r.status} for ${n}`);const j=await r.json();return Object.fromEntries(Object.entries(j.versions).map(([v,x])=>[v,{url:x.dist.tarball,size:x.dist.unpackedSize,at:j.time[v]}]))};
if(!fresh)fs.writeFileSync(META,JSON.stringify({main:await slim(MAIN),native:await slim(NATIVE)}));
const {main,native}=JSON.parse(fs.readFileSync(META,'utf8'));
export const compare=(a,b)=>{a=a.split('.').map(Number);b=b.split('.').map(Number);for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]-b[i];return 0};
export const versions=Object.keys(main).filter(v=>/^\d+\.\d+\.\d+$/.test(v)).sort(compare);
export const latest=versions.at(-1),publishedAt=v=>main[v]?.at;
export function get(v){
  if(!main[v])throw new Error(`Claude Code ${v} was never published. Newest is ${latest}.`);
  const dir=path.join(DIR,v),isNative=!!native[v]&&native[v].size>1e7;
  if(!fs.existsSync(dir+'/.ok')){fs.mkdirSync(dir,{recursive:true});execFileSync('/bin/sh',['-c','curl -sSfL "$1" | tar xz -C "$2" --strip-components 1','sh',(isNative?native:main)[v].url,dir],{stdio:['ignore','inherit','inherit']});fs.writeFileSync(dir+'/.ok','')}
  const list=fs.readdirSync(dir).concat(fs.existsSync(dir+'/bin')?fs.readdirSync(dir+'/bin').map(s=>'bin/'+s):[]);
  const f=isNative?list.find(s=>/^(bin\/)?claude(\.exe)?$/.test(s)&&fs.statSync(dir+'/'+s).isFile()):'cli.js';
  return {native:isNative,path:fs.realpathSync(dir+'/'+f)};
}
