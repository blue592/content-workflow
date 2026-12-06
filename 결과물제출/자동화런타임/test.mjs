import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import {Store} from './store.mjs';
import {Engine} from './engine.mjs';
import * as c from './core.mjs';
import {transform} from './images.mjs';

const cfg=JSON.parse(fs.readFileSync(new URL('./notion-config.json',import.meta.url)));
const seedPath=process.env.M43_TEST_SEEDS??new URL('./test-seeds.json',import.meta.url);
const seeds=JSON.parse(fs.readFileSync(seedPath)).seeds;
const source='서울 블루윙스의 신인 외야수 김하준이 부산 웨이브스와의 홈 경기에서 데뷔 첫 홈런을 기록했다. 1-1로 맞선 5회말 1사 주자 없는 상황에서 김하준은 오른쪽 담장을 넘기는 1점 홈런을 쳤다. 서울은 이 홈런으로 2-1 리드를 잡았고 추가 득점 없이 경기를 마쳤다. 김하준의 이날 타격 기록은 4타수 1안타 1홈런 1타점이었다. 홈런이 나온 뒤 서울의 구원 투수들은 남은 이닝을 무실점으로 막았다.';
const input={requestId:'11111111-2222-4333-8444-555555555555',title:'김하준의 데뷔 첫 홈런',articleId:'NEWS-021',body:source,category:'선수'};
const rt=s=>({rich_text:c.rich(s)}),tt=s=>({title:c.rich(s)});
const brief={status:'ready',core_event:'김하준 데뷔 첫 홈런',source_evidence:source.split('. ')[0]+'.',visual_facts:[],scene_plan:'익명 뒷모습과 야구 장비로 타격을 설명하는 삽화',title_exact:'김하준 데뷔 첫 홈런',must_include:[],must_exclude:[]};
const content={
 instagram:{status:'ready',caption:'서울 블루윙스의 김하준이 부산 웨이브스전에서 데뷔 첫 홈런을 기록했어요. 1-1로 맞선 5회말의 1점 홈런이 2-1 승리로 이어졌어요.',cover_title:'김하준 데뷔 첫 홈런',cover_text:'5회말 1점 홈런을 기록했어요.',detail_title:'서울의 2-1 승리',detail_text:'구원 투수들이 남은 이닝을 무실점으로 지켰어요.',hashtags:['#김하준','#데뷔첫홈런','#서울블루윙스'],missing_information:[],image_brief:brief},
 blog:{status:'ready',title:'김하준 데뷔 첫 홈런과 서울의 2-1 승리',intro:'서울 블루윙스의 신인 외야수 김하준이 부산 웨이브스와의 홈 경기에서 데뷔 첫 홈런을 기록했습니다. 이번 소식은 개인의 첫 홈런과 팀의 한 점 차 승리를 함께 살펴볼 수 있는 경기 기록입니다. 홈런이 나온 상황과 최종 점수, 개인 타격 기록을 구분해 읽으면 장면의 의미를 이해하기 쉽습니다.',sections:[
 {heading:'동점에서 한 점 리드로 바뀐 5회말',body:'홈런은 1-1로 맞선 5회말에 나왔습니다. 1사 주자 없는 상황에서 김하준이 친 타구가 오른쪽 담장을 넘어갔습니다. 주자가 없었으므로 이 홈런으로 추가된 점수는 한 점이며 서울은 2-1로 앞서게 됐습니다. 동점에서 앞선 상황으로 바뀐 것이므로 이를 뒤지던 경기를 뒤집은 역전으로 표현하면 원문의 상황과 달라집니다.'},
 {heading:'4타수 1안타 기록이 보여주는 내용',body:'김하준은 이날 4타수 1안타 1홈런 1타점을 남겼습니다. 기록에 제시된 한 개의 안타가 바로 홈런이었습니다. 한 타석의 결과와 경기 전체 타격 기록을 함께 확인할 수 있습니다. 다만 이 자료는 이날 경기를 설명하며 시즌 누적 성적이나 다른 경기의 타격 내용은 제공하지 않습니다. 첫 홈런이라는 표현만으로 데뷔 경기였다고 단정해서도 안 됩니다.'},
 {heading:'남은 이닝을 지킨 구원 투수들',body:'서울은 홈런 이후 추가 득점 없이 경기를 마쳤습니다. 구원 투수들은 남은 이닝을 무실점으로 막았습니다. 타격에서 얻은 한 점의 리드가 경기 끝까지 유지된 결과입니다. 앞으로의 기록을 살펴볼 때도 특정 경기의 활약과 누적 기록을 구분하고 확인되는 자료의 범위 안에서 평가하는 것이 필요합니다. 제공된 원문에는 다음 경기 일정이나 선발 명단이 없어 이를 예상한 정보는 덧붙이지 않습니다.'}],conclusion:'김하준의 첫 홈런은 동점 상황에서 서울에 한 점의 리드를 안긴 장면이었습니다. 개인 기록과 구원 투수들의 무실점, 최종 2-1 승리를 함께 읽는 것이 이 경기 소식의 핵심입니다.',hashtags:['#김하준','#데뷔첫홈런','#서울블루윙스','#부산웨이브스','#야구','#홈런','#타격기록','#경기결과','#구원투수','#야구기록'],missing_information:[],image_briefs:{cover:brief,body1:{...brief,scene_plan:'타격 동작과 장비의 중간 거리 삽화'},body2:{...brief,scene_plan:'구원 투수 장비와 공간의 넓은 구도 삽화'}}},
 x:{status:'ready',body:'서울 블루윙스가 김하준의 5회말 데뷔 첫 1점 홈런으로 부산 웨이브스에 2-1로 이겼다.',missing_information:[],image_brief:brief}
};
function setup(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'mission43-v3-test-')),store=new Store(root),engine=new Engine(store,cfg);
 const editors=seeds.map(s=>({id:cfg.editors.find(x=>x.key===s.key).id,url:cfg.editors.find(x=>x.key===s.key).url,properties:{'키':rt(s.key),'편집 프롬프트':rt(s.content),'현재 버전':rt(cfg.initialVersions.find(x=>x.key===s.key).version),'현재 해시':rt(s.hash),'적용 상태':{select:{name:'적용 완료'}},'복원할 버전':rt(''),'변경 이유':rt('fixture')}}));
 const versions=seeds.map(s=>({id:cfg.initialVersions.find(x=>x.key===s.key).id,url:cfg.initialVersions.find(x=>x.key===s.key).url,properties:{'버전 키':tt(cfg.initialVersions.find(x=>x.key===s.key).version),'템플릿 키':rt(s.key),'버전 번호':{number:1},'프롬프트 전문':rt(s.content),'해시':rt(s.hash)}}));
 const pages=[],uploads=new Map(),calls={text:0,image:0,notion:0,upload:0};let failUpload=false,imageIndex=0;
 async function driver(a){
  calls[a.driver]++;
  if(a.driver==='text'){
   const req=a.body,system=req.messages[0].content;
   let result;
   if(Array.isArray(req.messages[1].content)){const payload=JSON.parse(req.messages[1].content[0].text);result=Object.fromEntries(payload.files.map(f=>[f.sha256,{status:'pass',alt:'테스트 이미지에 보이는 도형',caption:'AI 생성 이미지 — 모의 테스트 도형',issues:[]}])) ;}
   else if(system.includes('독립적인')){const payload=JSON.parse(req.messages[1].content);result=Object.fromEntries(Object.keys(payload.drafts).map(p=>[p,{status:'pass',issues:[]}])) ;}
   else{const payload=JSON.parse(req.messages[1].content);result=Object.fromEntries(payload.platforms.map(p=>[p,content[p]]));}
   return {statusCode:200,body:{choices:[{message:{content:JSON.stringify(result)}}]}};
  }
  if(a.driver==='image'){
   const i=++imageIndex,svg=`<svg width="1536" height="1024"><rect width="1536" height="1024" fill="rgb(${i*20},70,90)"/><circle cx="${100+i*80}" cy="400" r="80" fill="orange"/></svg>`;
   const b=await sharp(Buffer.from(svg)).jpeg().toBuffer();return {statusCode:200,body:{data:[{b64_json:b.toString('base64')}]}};
  }
  if(a.driver==='upload'){
   if(failUpload){failUpload=false;return {statusCode:503,body:{message:'mock upload outage'}};}
   const id=a.route.split('/')[3];uploads.get(id).status='uploaded';return {statusCode:200,body:{id,status:'uploaded'}};
  }
  if(a.route===`/v1/data_sources/${cfg.editorSourceId}/query`)return {results:editors,has_more:false};
  if(a.route===`/v1/data_sources/${cfg.versionSourceId}/query`)return {results:versions,has_more:false};
  if(a.route.startsWith('/v1/data_sources/')){const cache=a.body.filter?.rich_text?.equals??a.body.filter?.and?.[0]?.rich_text?.equals;return {results:pages.filter(p=>c.read(p.properties['캐시 키'])===cache),has_more:false};}
  if(a.route==='/v1/file_uploads'){const id=crypto.randomUUID(),v={id,status:'pending'};uploads.set(id,v);return v;}
  if(a.route.startsWith('/v1/file_uploads/'))return uploads.get(a.route.split('/')[3]);
  if(a.method==='PATCH'&&a.route.startsWith('/v1/pages/')){const id=a.route.split('/').at(-1),p=[...editors,...versions,...pages].find(p=>p.id===id);if(p){Object.assign(p.properties,a.body.properties);return p;}return {id,properties:a.body.properties};}
  if(a.route==='/v1/pages'){const id=crypto.randomUUID(),p={id,url:'https://www.notion.so/'+id.replaceAll('-',''),...a.body};if(a.body.parent.data_source_id===cfg.versionSourceId)versions.push(p);else pages.push(p);return p;}
  throw Error('Unhandled fixture action '+a.driver+' '+a.route);
 }
 async function run(x=input){let a=engine.start(x,'fixture');for(let i=0;i<120&&!['done','hold'].includes(a.driver);i++){a=await engine.advance(a.runId,a.stepToken,await driver(a));}return a;}
 return {root,store,engine,editors,versions,pages,uploads,calls,run,driver,setFailUpload:()=>failUpload=true};
}

test('실측: blog excludes title/headings; X URLs and Korean use v3 weighting',()=>{
 assert.equal(c.weighted('가'),2);assert.equal(c.weighted('https://example.com/very/long/path'),23);assert.equal(c.nonSpace('가 나\n다\t'),3);
 const x=c.sourceInput(input);for(const p of c.platforms)assert.equal(c.validateText(p,content[p],x).passed,true,p);
 const a=c.validateText('blog',content.blog,x),b=c.validateText('blog',{...content.blog,title:'가'.repeat(400),sections:content.blog.sections.map(s=>({...s,heading:'나'.repeat(100)}))},x);assert.equal(a.count,b.count);assert.ok(a.count>=500);
 assert.equal(c.validateText('x',{...content.x,body:'가'.repeat(140)},x).passed,false);
});
test('invalid source, prompt variable, missing version, and changed hashes fail before paid calls',()=>{
 assert.throws(()=>c.sourceInput({...input,articleId:'',sourceName:'',sourceUrl:''}),/출처/);assert.throws(()=>c.validatePrompt('x_image','{{unknown}}'),/변수/);
 const s=setup();s.editors[0].properties['현재 해시']=rt('bad');assert.throws(()=>c.snapshot(s.editors,s.versions),/해시/);assert.equal(s.calls.text,0);
 assert.throws(()=>c.render('{{source}}',{topic:'a'}),/누락/);assert.equal(c.render('{{source}}',{source:'{{unknown}}'}),'{{unknown}}');
});
test('durable normal then duplicate: 3 text/review calls, 5 images, 4 pages; duplicate zero writes/calls',async()=>{
 const s=setup(),first=await s.run();assert.equal(first.driver,'done',first.reason);assert.equal(s.calls.text,3);assert.equal(s.calls.image,5);assert.equal(s.pages.length,4);
 const before=structuredClone(s.calls),second=await s.run();assert.equal(second.driver,'done',second.reason);assert.deepEqual(second.summary.calls,{});assert.equal(s.pages.length,4);assert.equal(s.calls.text,before.text);assert.equal(s.calls.image,before.image);assert.equal(s.calls.upload,before.upload);
 const children=s.pages.filter(p=>p.parent.data_source_id===cfg.outputSourceId);assert.equal(children.length,3);
 const blog=children.find(p=>p.properties['플랫폼'].select.name==='블로그');assert.deepEqual(blog.children.map(b=>b.type),['image','paragraph','paragraph','heading_2','paragraph','image','paragraph','heading_2','paragraph','image','paragraph','heading_2','paragraph','paragraph','paragraph','heading_2','paragraph']);assert.equal(blog.children.at(-1).paragraph.rich_text[0].text.content.startsWith('출처:'),true);assert.equal(blog.cover.file_upload.id,blog.properties['이미지'].files[0].file_upload.id);
});
test('upload outage inspected; new execution reuses all paid stages and conversions',async()=>{
 const s=setup();s.setFailUpload();const a=await s.run();assert.equal(a.driver,'hold');const counts=structuredClone(s.calls);const b=await s.run();assert.equal(b.driver,'done',b.reason);assert.equal(s.calls.image,counts.image);assert.equal(s.calls.text,counts.text);assert.equal(s.pages.length,4);
});
test('only X image prompt change keeps all texts and other images; applied draft snapshot is frozen',async()=>{
 const s=setup();assert.equal((await s.run()).driver,'done');const prior=structuredClone(s.calls),e=s.editors.find(e=>c.read(e.properties['키'])==='x_image');e.properties['편집 프롬프트']=rt(c.read(e.properties['편집 프롬프트'])+'\n색상 대비를 더 선명하게 유지.');
 assert.equal((await s.run()).driver,'done');assert.equal(s.calls.image,prior.image);e.properties['적용 상태']={select:{name:'적용 요청'}};
 const a=await s.run();assert.equal(a.driver,'done',a.reason);assert.equal(s.calls.image-prior.image,1);assert.equal(s.calls.text-prior.text,1);assert.equal(c.read(e.properties['현재 버전']).includes('__v002__'),true);
});
test('failed apply preserves active pointer; restore creates new version',async()=>{
 const s=setup(),e=s.editors.find(e=>c.read(e.properties['키'])==='x_image'),old=c.read(e.properties['현재 버전']);e.properties['편집 프롬프트']=rt('{{unknown}}');e.properties['적용 상태']={select:{name:'적용 요청'}};
 const a=await s.run({maintenance:true});assert.equal(a.driver,'hold');assert.equal(c.read(e.properties['현재 버전']),old);assert.equal(s.calls.text,0);
 e.properties['복원할 버전']=rt(old);e.properties['적용 상태']={select:{name:'복원 요청'}};const b=await s.run({maintenance:true});assert.equal(b.driver,'done',b.reason);assert.match(c.read(e.properties['현재 버전']),/__v002__/);assert.equal(s.calls.text,0);
});
test('image bytes/crop/ratios and artifact collision guards',async()=>{
 const config=JSON.parse(seeds.find(s=>s.key==='common').content),b=await sharp({create:{width:1600,height:1000,channels:3,background:'#112233'}}).jpeg().toBuffer();
 const ig=await transform(b,'instagram',config);assert.equal(ig.files.length,2);assert.ok(ig.files.every(f=>f.info.width===1080&&f.info.height===1350&&f.info.format==='jpeg'));
 assert.throws(()=>c.artifactName({time:'bad'}));const s=setup();assert.throws(()=>c.exclusiveFile(s.root,'../escape.txt',Buffer.from('a')),/경로/);c.exclusiveFile(s.root,'Test.json',Buffer.from('{}'));assert.throws(()=>c.exclusiveFile(s.root,'test.json',Buffer.from('{}')),/충돌/);assert.throws(()=>c.exclusiveFile(s.root,'NUL.json',Buffer.from('{}')),/경로/);
});
test('text-only prompt change reuses all image generation and image review',async()=>{
 const s=setup();assert.equal((await s.run()).driver,'done');const before=structuredClone(s.calls),e=s.editors.find(e=>c.read(e.properties['키'])==='x_text');e.properties['편집 프롬프트']=rt(c.read(e.properties['편집 프롬프트'])+'\n문장의 핵심 순서를 점검한다.');e.properties['적용 상태']={select:{name:'적용 요청'}};
 const result=await s.run();assert.equal(result.driver,'done',result.reason);assert.equal(s.calls.image,before.image);assert.equal(s.calls.text-before.text,2);assert.equal(result.summary.reuse.instagram_page,true);assert.equal(result.summary.reuse.blog_page,true);
});
test('quota circuit and unknown paid outcome never blindly repeat',async()=>{
 const s=setup();let a=s.engine.start(input,'quota-fixture');while(a.driver!=='text'){a=await s.engine.advance(a.runId,a.stepToken,await s.driver(a));}
 const result=await s.engine.advance(a.runId,a.stepToken,{statusCode:429,body:{error:{message:'You have no credits remaining'}}});assert.equal(result.driver,'hold');assert.match(result.reason,/credits/);
 const b=await s.run({...input,requestId:'66666666-7777-4888-8999-000000000000'});assert.equal(b.driver,'hold');assert.match(b.reason,/크레딧/);assert.equal(s.calls.text,0);
 const t=setup();let p=t.engine.start(input,'uncertain');while(p.driver!=='text')p=await t.engine.advance(p.runId,p.stepToken,await t.driver(p));assert.equal((await t.engine.advance(p.runId,p.stepToken,{error:{message:'timeout'}})).driver,'hold');const again=await t.run();assert.equal(again.driver,'hold');assert.equal(t.calls.text,0);
});
test('shared trace and uploaded files survive a later Notion page-update failure',async()=>{
 const s=setup();let a=s.engine.start(input,'late-failure');for(let i=0;i<120;i++){const r=s.store.get('runs',a.runId);if(r.pending?.event==='parentFinish'){a=await s.engine.advance(a.runId,a.stepToken,{statusCode:503,body:{message:'mock update outage'}});break;}a=await s.engine.advance(a.runId,a.stepToken,await s.driver(a));}
 assert.equal(a.driver,'hold',a.reason);const before=structuredClone(s.calls);const b=await s.run();assert.equal(b.driver,'done',b.reason);assert.equal(s.calls.image,before.image);assert.equal(s.calls.text,before.text);assert.equal(s.calls.upload,before.upload);
});

async function allowCreditRetry(s){
 const e=s.editors.find(e=>c.read(e.properties['키'])==='common');
 const config=JSON.parse(c.read(e.properties['편집 프롬프트']));config.creditRetryToken='confirmed-credit-retry-1';
 e.properties['편집 프롬프트']=rt(JSON.stringify(config));e.properties['적용 상태']={select:{name:'적용 요청'}};
 assert.equal((await s.run({maintenance:true})).driver,'done');
}
test('known text quota retry reuses the same keys only after explicit credit token change',async()=>{
 const s=setup();let a=s.engine.start(input,'quota-recovery');while(a.driver!=='text')a=await s.engine.advance(a.runId,a.stepToken,await s.driver(a));
 assert.equal((await s.engine.advance(a.runId,a.stepToken,{statusCode:429,body:{error:{message:'insufficient_quota: no credits'}}})).driver,'hold');
 assert.equal((await s.run()).driver,'hold');assert.equal(s.calls.text,0);
 await allowCreditRetry(s);const done=await s.run();assert.equal(done.driver,'done',done.reason);assert.equal(s.calls.text,3);assert.equal(s.calls.image,5);assert.equal(s.pages.length,4);
});
test('partial image quota recovery preserves approved text and two successful images',async()=>{
 const s=setup();let a=s.engine.start(input,'partial-image-quota');
 for(let i=0;i<120;i++){
  if(a.driver==='image'&&s.calls.image===2){a=await s.engine.advance(a.runId,a.stepToken,{statusCode:429,body:{error:{message:'no credits remaining'}}});break;}
  a=await s.engine.advance(a.runId,a.stepToken,await s.driver(a));
 }
 assert.equal(a.driver,'hold');assert.equal(s.calls.text,2);assert.equal(s.calls.image,2);
 await allowCreditRetry(s);const done=await s.run();assert.equal(done.driver,'done',done.reason);assert.equal(s.calls.text,3);assert.equal(s.calls.image,5);assert.equal(done.summary.reuse.instagram_image,true);assert.equal(done.summary.reuse.blog_cover_image,true);assert.equal(s.pages.length,4);
});
test('credit retry permission cannot repeat a paid request with unknown outcome',async()=>{
 const s=setup();let a=s.engine.start(input,'unknown-recovery');while(a.driver!=='text')a=await s.engine.advance(a.runId,a.stepToken,await s.driver(a));
 assert.equal((await s.engine.advance(a.runId,a.stepToken,{error:{message:'timeout'}})).driver,'hold');await allowCreditRetry(s);
 const done=await s.run();assert.equal(done.driver,'hold');assert.match(done.reason,/유료 단계 확인/);assert.equal(s.calls.text,0);assert.equal(s.calls.image,0);
});
