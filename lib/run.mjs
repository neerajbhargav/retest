import fs from 'fs';import os from 'os';import path from 'path';import {spawn} from 'child_process';import {get,DIR} from './releases.mjs';import {start} from './fake-claude.mjs';
// Runs one released Claude Code against one scripted bug, in a throwaway home folder.
const HOME=os.homedir(),NODE=fs.realpathSync(process.execPath),RT=path.dirname(path.dirname(NODE)),BIN=fs.realpathSync(DIR);
// releases before the native builds need an older Node: point NODE20 at one, or drop it in releases/_node20
const OLD=process.env.NODE20||BIN+'/_node20/bin/node';
// sealed: only localhost, no reads or writes in the real home folder, no Keychain
const PROFILE=`(version 1)(allow default)(deny network*)(allow network* (remote ip "localhost:*"))(allow network* (local ip "localhost:*"))
(deny file-write* (subpath "${HOME}"))(deny file-read-data (subpath "${HOME}"))(allow file-read-data (subpath "${BIN}") (subpath "${RT}"))
(deny process-exec (literal "/usr/bin/security"))(deny mach-lookup (global-name "com.apple.SecurityServer"))`;
export const MODEL='claude-sonnet-4-5-20250929';
export async function run(v,sc,{keep=false,timeout=60000}={}){
  const g=get(v),JS=+v.split('.')[0]<2||/^2\.0\./.test(v)||/^2\.1\.\d{1,2}$/.test(v)?OLD:NODE,T=fs.realpathSync(fs.mkdtempSync('/private/tmp/kb-')),home=T+'/home',proj=T+'/proj';
  for(const d of [home+'/.claude',proj,T+'/tmp'])fs.mkdirSync(d,{recursive:true});
  const w=(p,c,mode)=>{p=path.isAbsolute(p)?p:proj+'/'+p;fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof c==='object'&&!Buffer.isBuffer(c)?JSON.stringify(c,null,1):c);if(mode)fs.chmodSync(p,mode)};
  const KEY='sk-ant-api03-'+'0'.repeat(80);
  w(home+'/.claude.json',{hasCompletedOnboarding:true,customApiKeyResponses:{approved:[KEY.slice(-20)],rejected:[]},projects:{[proj]:{hasTrustDialogAccepted:true,hasCompletedProjectOnboarding:true}}});
  w(T+"/stub/security","#!/bin/sh\nexit 44\n",0o755);const ctx={T,home,proj,w,NODE,v,binary:g.path};const s=await sc.setup(ctx);if(s.settings)w(home+'/.claude/settings.json',s.settings);
  const m=await start(s);
  const env={PATH:T+'/stub:/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin',HOME:home,TMPDIR:T+'/tmp',SHELL:'/bin/zsh',USER:'kb',LANG:'en_US.UTF-8',TERM:'xterm-256color',ANTHROPIC_BASE_URL:`http://127.0.0.1:${m.port}`,ANTHROPIC_API_KEY:KEY,DISABLE_AUTOUPDATER:'1',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',DISABLE_TELEMETRY:'1',DISABLE_ERROR_REPORTING:'1',...s.env};
  w(T+'/stub/claude','#!/bin/sh\nexec '+(g.native?[g.path]:[JS,g.path]).map(x=>'"'+x+'"').join(' ')+' "$@"\n',0o755);w(T+'/stub/node','#!/bin/sh\nexec "'+NODE+'" "$@"\n',0o755);if(s.late)s.late(m.port);if(s.envf)Object.assign(env,s.envf(m.port));for(const k in env)if(env[k]===null)delete env[k];
  const cmd=s.sh?['/bin/sh','-c',s.sh]:[...(g.native?[g.path]:[JS,g.path]),...(s.argv||['-p',s.prompt||'KBTEST go',...(s.noModel?[]:['--model',MODEL]),...(s.args||[])])];
  const t0=Date.now();const c=spawn('/usr/bin/sandbox-exec',['-p',PROFILE,...cmd],{cwd:proj,env,stdio:['ignore','pipe','pipe'],detached:true});
  let out='',err='';c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>err+=d);let timedOut=false;
  const code=await new Promise(ok=>{const k=setTimeout(()=>{timedOut=true;try{process.kill(-c.pid,'SIGKILL')}catch{}},timeout);c.on('close',x=>{clearTimeout(k);ok(x)})});
  if(s.settle)await new Promise(r=>setTimeout(r,s.settle));
  const last=m.log.filter(l=>l.main).at(-1)?.body;const results=(last?.messages||[]).flatMap(q=>Array.isArray(q.content)?q.content:[]).filter(q=>q.type==='tool_result').map(q=>({err:!!q.is_error,text:typeof q.content==='string'?q.content:(q.content||[]).map(z=>z.text||'').join('\n')}));
  const o={v,code,timedOut,ms:Date.now()-t0,out,err,log:m.log,results,ctx};let verdict;try{verdict=sc.judge(o,ctx)}catch(e){verdict={s:'?',why:'judge: '+e.message}}
  m.close();try{process.kill(-c.pid,'SIGKILL')}catch{};if(!keep)fs.rmSync(T,{recursive:true,force:true});
  return {...verdict,v,code,ms:o.ms,o};
}
