import fs from 'node:fs';
import path from 'node:path';
import {sha,artifactName} from './core.mjs';
import {imageInfo} from './images.mjs';
const root=path.resolve(process.argv[2]??'content-workflow-archive/생성결과');
const results=[],seen=new Set(),errors=[];
function walk(folder){if(!fs.existsSync(folder))return [];return fs.readdirSync(folder,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(folder,x.name)):[path.join(folder,x.name)]);}
for(const f of walk(root)){
 const rel=path.relative(root,f),n=path.basename(f),bytes=fs.readFileSync(f),match=n.match(/^(\d{8}T\d{6}KST)__([a-f0-9-]+)__(common|instagram|blog|x)__(prompt|text|image)__([a-z][a-z0-9_-]*)__v(\d{3,})__(\d{2,})\.(md|json|jpg|png|webp)$/);
 const item={relative:rel,bytes:bytes.length,sha256:sha(bytes),valid:false};
 try{
  if(!match)throw Error('파일명 규칙 오류');
  const [,time,requestId,platform,type,role,version,sequence,ext]=match;
  artifactName({time,requestId,platform,type,role,version,sequence,ext});
  if(type==='image'&&!role.endsWith('_original')&&sequence!==(({card2:'02',body1:'02',body2:'03'})[role]??'01'))throw Error('실제 출력 순번 불일치');
  const normal=rel.normalize('NFC').toLocaleLowerCase();if(seen.has(normal)||rel!==rel.normalize('NFC'))throw Error('Unicode 또는 대소문자 충돌');seen.add(normal);
  if(!rel.split(path.sep).includes(requestId)||!rel.split(path.sep).includes(platform))throw Error('요청/플랫폼 저장 경로 불일치');
  if(ext==='json')JSON.parse(bytes.toString('utf8'));
  if(type==='image'){
   const info=await imageInfo(bytes);if((ext==='jpg'?'jpeg':ext)!==info.format)throw Error('확장자와 실제 이미지 불일치');Object.assign(item,info);
   if(!role.endsWith('_original')){if(platform==='instagram'&&(info.width!==1080||info.height!==1350))throw Error('인스타그램 크기');if(platform==='blog'&&(role==='cover'?info.width!==info.height:info.width*2!==info.height*3))throw Error('블로그 비율');if(platform==='x'&&(info.width!==1600||info.height!==900))throw Error('X 크기');if(info.bytes>5*1024*1024)throw Error('Notion 용량');}
  }
  item.valid=true;Object.assign(item,{requestId,platform,type,role,version,sequence});
 }catch(e){item.reason=e.message;errors.push({relative:rel,reason:e.message});}
 results.push(item);
}
console.log(JSON.stringify({root,files:results.length,passed:errors.length===0,scope:results.length?'실제 저장 파일':'새 실제 생성 파일 없음',results,errors},null,2));if(errors.length)process.exitCode=1;
