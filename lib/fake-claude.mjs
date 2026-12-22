// A scripted stand-in for Claude: a tiny local copy of the Messages API whose replies are written in advance.
// The same bug replays the same way every time, nothing leaves the machine and no tokens are spent.
import http from 'http';
let n=0; const id=p=>p+'_'+(++n).toString(36).padStart(12,'0');
export const text=t=>({type:'text',text:t}), think=t=>({type:'thinking',thinking:t}), tool=(name,input)=>({type:'tool_use',id:id('toolu'),name,input});
function send(res,j,blocks,o={}){
  const stop=o.stopReason||(blocks.some(b=>b.type==='tool_use')?'tool_use':'end_turn');
  const usage={input_tokens:12,cache_creation_input_tokens:0,cache_read_input_tokens:0,output_tokens:24};
  const base={id:id('msg'),type:'message',role:'assistant',model:j.model||'x',stop_sequence:null};
  if(!j.stream){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({...base,content:blocks,stop_reason:stop,usage}));}
  res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache'});
  const e=(t,d)=>res.write(`event: ${t}\ndata: ${JSON.stringify({type:t,...d})}\n\n`);
  e('message_start',{message:{...base,content:[],stop_reason:null,usage:{...usage,output_tokens:1}}});
  blocks.forEach((b,index)=>{
    if(b.type==='text'){e('content_block_start',{index,content_block:{type:'text',text:''}});e('content_block_delta',{index,delta:{type:'text_delta',text:b.text}});}
    if(b.type==='thinking'){e('content_block_start',{index,content_block:{type:'thinking',thinking:'',signature:''}});e('content_block_delta',{index,delta:{type:'thinking_delta',thinking:b.thinking}});e('content_block_delta',{index,delta:{type:'signature_delta',signature:'c2ln'}});}
    if(b.type==='tool_use'){e('content_block_start',{index,content_block:{type:'tool_use',id:b.id,name:b.name,input:o.wholeInput?b.input:{}}});if(!o.wholeInput)e('content_block_delta',{index,delta:{type:'input_json_delta',partial_json:b.raw??JSON.stringify(b.input)}});}
    e('content_block_stop',{index});
  });
  e('message_delta',{delta:{stop_reason:stop,stop_sequence:null},usage:{output_tokens:24}});e('message_stop',{});res.end();
}
const flat=m=>typeof m.content==='string'?m.content:(m.content||[]).map(c=>c.text||'').join('\n');
export function start(sc){
  const log=[];
  const srv=http.createServer((req,res)=>{let b='';req.on('data',d=>b+=d);req.on('end',()=>{
    const u=req.url.split('?')[0];if(sc.http&&sc.http(req,res,b))return;let j={};try{j=JSON.parse(b)}catch{}
    if(req.method==='POST'&&u.endsWith('/count_tokens')){res.writeHead(200,{'content-type':'application/json'});return res.end('{"input_tokens":100}')}
    if(req.method==='POST'&&u.endsWith('/v1/messages')){
      const main=(j.tools||[]).length>0&&(j.messages||[]).some(m=>m.role==='user'&&flat(m).includes(sc.marker||'KBTEST'));
      const step=(j.messages||[]).filter(m=>m.role==='assistant'&&Array.isArray(m.content)&&m.content.some(c=>c.type==='tool_use')).length;
      const sub=!!sc.sub&&(j.tools||[]).length>0&&(j.messages||[]).some(m=>m.role==='user'&&flat(m).includes(sc.sub.marker))&&!main;log.push({main,sub,step,body:j});if(sub){const r=sc.sub.replies[step]||[text('sub done')];return send(res,j,typeof r==='function'?r(j):r,sc)}           // headers are never recorded
      if(sc.drop&&main&&sc.drop(step,j)){return req.socket.destroy()}if(sc.fail&&main){const f=sc.fail(step);if(f){res.writeHead(f.status,{'content-type':'application/json'});return res.end(JSON.stringify({type:'error',error:{type:f.type,message:f.message}}))}}
      const r=main?(sc.replies[step]||[text('done')]):[text('ok')];
      return send(res,j,typeof r==='function'?r(j):r,sc);
    }
    res.writeHead(404,{'content-type':'application/json'});res.end('{"type":"error","error":{"type":"not_found_error","message":"not in fake api"}}');
  })});
  return new Promise(ok=>srv.listen(0,'127.0.0.1',()=>ok({port:srv.address().port,log,close:()=>{srv.closeAllConnections?.();srv.close()}})));
}
