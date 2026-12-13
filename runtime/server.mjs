import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Store} from './store.mjs';
import {Engine} from './engine.mjs';
const folder=path.dirname(fileURLToPath(import.meta.url));
const config=JSON.parse(fs.readFileSync(path.join(folder,'notion-config.json'),'utf8'));
const store=new Store(process.env.MISSION43_DATA??path.join(folder,'.runtime'));
const engine=new Engine(store,config);
const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://internal');
  if(req.method==='GET'&&url.pathname==='/health')return send(res,200,{service:'mission43-shared-v3',version:3,credentialsStored:false});
  if(req.method==='GET'&&url.pathname==='/shared-v3/file'){
   const r=store.get('runs',url.searchParams.get('runId')),hash=url.searchParams.get('sha256');
   if(!r||!/^[a-f0-9]{64}$/.test(hash??''))return send(res,404,{error:'File not found'});
   const f=[...(r.files??[]),r.traceFile].find(f=>f?.sha256===hash);if(!f)return send(res,404,{error:'File not found'});
   const bytes=store.bytes(f);res.writeHead(200,{'Content-Type':f.name.endsWith('.png')?'image/png':'application/json','Content-Length':bytes.length,'Cache-Control':'no-store','Content-Disposition':`attachment; filename="${f.name}"`});return res.end(bytes);
  }
  if(req.method!=='POST'||!['/shared-v3/start','/shared-v3/advance'].includes(url.pathname))return send(res,404,{error:'Unknown route'});
  let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>100*1024*1024)throw Error('Payload too large');chunks.push(chunk);}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const result=url.pathname==='/shared-v3/start'?engine.start(body.input,body.executionId):await engine.advance(body.runId,body.stepToken,body.response);
  return send(res,200,result);
 }catch(e){send(res,400,{driver:'hold',status:'runtime_error',reason:e.message});}
});
server.listen(Number(process.env.PORT??8787),process.env.MISSION43_BIND??'127.0.0.1',()=>process.stdout.write('mission43 runtime ready\n'));
