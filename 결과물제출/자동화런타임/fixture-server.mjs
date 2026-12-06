// Isolated test only. No credentials and no real provider/network calls.
import http from 'node:http';
import {setup,input} from './fixture.mjs';
const s=setup();
http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://fixture');let b;
  const reply=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(v));};
  if(u.pathname==='/summary')return reply({fixture:true,calls:s.calls,pages:s.pages.length,uploads:s.uploads.size,root:s.root});
  if(u.pathname==='/sheet')return reply({values:[['기사 ID','제목','본문'],['NEWS-021',input.title,input.body]]});
  if(u.pathname==='/file'){const r=s.store.get('runs',u.searchParams.get('runId')),f=[...(r.files??[]),r.traceFile].find(f=>f?.sha256===u.searchParams.get('sha256'));if(!f)throw Error('Missing fixture file');res.writeHead(200,{'Content-Type':f.name.endsWith('.jpg')?'image/jpeg':'application/json','Content-Disposition':`attachment; filename="${f.name}"`});return res.end(s.store.bytes(f));}
  const chunks=[];for await(const x of req)chunks.push(x);const bytes=Buffer.concat(chunks);
  if(u.pathname==='/mockupload'){
   const r=s.store.get('runs',u.searchParams.get('runId')),op=r.pending;if(op.token!==u.searchParams.get('token'))throw Error('Fixture token mismatch');
   const file=op.file,expected=s.store.bytes(file);if(!bytes.includes(expected))throw Error('Multipart upload bytes differ');
   b=await s.driver({...op,runId:r.id});return reply(b.body??b,b.statusCode??200);
  }
  const j=JSON.parse(bytes.toString('utf8'));
  if(u.pathname==='/start')return reply(s.engine.start(j.input,j.executionId));
  if(u.pathname==='/advance')return reply(await s.engine.advance(j.runId,j.stepToken,j.response));
  if(u.pathname==='/mock'){b=await s.driver(j.action);return reply(b.body??b,b.statusCode??200);}
  return reply({error:'Unknown fixture path'},404);
 }catch(e){res.writeHead(500,{'Content-Type':'application/json'});res.end(JSON.stringify({error:{message:e.message}}));}
}).listen(8788,'0.0.0.0',()=>process.stdout.write('fixture ready\n'));
