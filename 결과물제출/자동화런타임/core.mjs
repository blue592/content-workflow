import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import twitter from 'twitter-text';
export const keys=['common','instagram_text','instagram_image','blog_text','blog_image','x_text','x_image'];
export const platforms=['instagram','blog','x'];
export const labels={instagram:'인스타그램',blog:'블로그',x:'X'};
export const sha=v=>crypto.createHash('sha256').update(typeof v==='string'||Buffer.isBuffer(v)?v:stable(v)).digest('hex');
// Billing retry permission is operational metadata, not a new generation instruction.
export function commonGenerationHash(content){const c=JSON.parse(content);delete c.creditRetryToken;return sha(c);}
export function stable(v){return v&&typeof v==='object'?Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v);}
export const length=s=>[...String(s??'').normalize('NFC')].length;
export const nonSpace=s=>length(String(s??'').replace(/\s/gu,''));
export const weighted=s=>twitter.parseTweet(String(s).normalize('NFC')).weightedLength;
export const bodyText=c=>[c.intro,...(c.sections??[]).map(s=>s.body),c.conclusion].filter(Boolean).join('\n\n');
export const rich=s=>{const a=[...String(s??'')];return Array.from({length:Math.ceil(a.length/1500)},(_,i)=>({type:'text',text:{content:a.slice(i*1500,(i+1)*1500).join('')}}));};
export const read=p=>p?.title?.map(x=>x.plain_text??x.text?.content??'').join('')??p?.rich_text?.map(x=>x.plain_text??x.text?.content??'').join('')??p?.select?.name??p?.url??'';
export function sourceInput(x){
 if(!/^[a-f\d]{32}$/i.test(String(x.requestId).replaceAll('-','')))throw Error('실제 입력 페이지 UUID가 필요합니다.');
 if(!String(x.title??'').trim()||!String(x.body??'').trim()||length(x.title)>500||length(x.body)>16000)throw Error('주제(1~500자)와 원문(1~16000자)이 필요합니다.');
 const articleId=String(x.articleId??'').trim(),url=String(x.sourceUrl??'').trim();
 if(url&&!/^https?:\/\/[^\s]+$/u.test(url))throw Error('원문 링크 형식 오류');
 let sourceLabel=String(x.sourceName??'').trim();
 if(articleId){if(!/^NEWS-\d{3,}$/u.test(articleId))throw Error('실습 원문 ID 오류');sourceLabel='실습용 작성 원문 '+articleId+' · 가상 기사';}
 if(!sourceLabel&&!url)throw Error('출처를 식별할 수 없습니다.');
 sourceLabel ||=url;
 const sourceLine='출처: '+sourceLabel+(url?'\n'+url:'');
 const xSuffix='\n\n'+sourceLine+'\n\n이미지: AI 생성 삽화';
 if(weighted(xSuffix)>=280)throw Error('출처만으로 X 길이 예산을 초과합니다.');
 return {...x,title:x.title.trim().normalize('NFC'),body:x.body.trim().normalize('NFC'),articleId,sourceUrl:url,sourceLabel,sourceLine,xSuffix,xBodyBudget:280-weighted(xSuffix),sourceType:articleId?'실습자료':'실제자료'};
}
const allowed={instagram_image:['topic','source','sourceLabel','scene','visualFacts','mustInclude','mustExclude','brandColors','coverTitle','coverText','detailTitle','detailText'],blog_image:['topic','blogTitle','blogBody'],x_image:['topic','sourceType','sourceLabel','source','xBody','coreEvent','sourceEvidence','visualFacts','scene','imageTitle','mustInclude','mustExclude']};
export function validatePrompt(key,content){
 if(!keys.includes(key)||typeof content!=='string'||!content.trim()||length(content)>30000)throw Error('빈 프롬프트 또는 키/크기 오류: '+key);
 const vars=[...content.matchAll(/\{\{([^{}]*)\}\}/g)].map(m=>m[1]);
 for(const v of vars)if(!allowed[key]?.includes(v))throw Error('알 수 없는 변수 '+v);
 const required={instagram_image:['topic','source','sourceLabel','scene','coverTitle','coverText','detailTitle','detailText'],x_image:['topic','source','sourceLabel','xBody','coreEvent','sourceEvidence','scene']};
 for(const v of required[key]??[])if(!vars.includes(v))throw Error('필수 변수 누락 '+v);
 if((content.match(/\{\{/g)??[]).length!==vars.length)throw Error('닫히지 않은 변수');
 if(key==='common'){
  const c=JSON.parse(content);
  if(c.schemaVersion!==1||!['textModel','imageModel','reviewModel','sourceRules','imageRules'].every(k=>typeof c[k]==='string'&&c[k]))throw Error('공통 필수 설정 누락');
  if(typeof c.imageGeneration!=='boolean'||!Array.isArray(c.brandColors)||!c.limits||!c.sizes||!c.providerSizes)throw Error('공통 설정 형식 오류');
  if(c.limits.instagram.min!==60||c.limits.instagram.max!==180||stable(c.limits.instagram.hashtags)!=='[3,5]'||c.limits.blog.minBodyNonWhitespace!==500||stable(c.limits.blog.hashtags)!=='[10,15]'||c.limits.x.maxWeighted!==280)throw Error('확정된 글 검증 기준 불일치');
  if(![0,1].includes(c.maxTextRepairs)||c.notionFileMaxBytes>5242880||c.imageOutput!=='jpeg')throw Error('호출·파일 설정 오류');
  for(const role of ['instagram','blog_cover','blog_body1','blog_body2','x'])if(!Array.isArray(c.sizes[role])||!c.sizes[role].every(n=>Number.isInteger(n)&&n>0)||!/^\d+x\d+$/.test(c.providerSizes[role]??''))throw Error('이미지 크기 설정 누락');
  if(stable(c.sizes.instagram)!=='[2160,1350]'||stable(c.sizes.x)!=='[1600,900]'||c.sizes.blog_cover[0]!==c.sizes.blog_cover[1]||['blog_body1','blog_body2'].some(k=>c.sizes[k][0]*2!==c.sizes[k][1]*3))throw Error('최종 이미지 규격 불일치');
 }
 if(key==='blog_image'){const c=JSON.parse(content);if(!['cover','body1','body2'].every(r=>typeof c[r]==='string'&&['topic','blogTitle','blogBody'].every(v=>c[r].includes('{{'+v+'}}'))))throw Error('블로그 이미지 3종 또는 필수 변수 누락');}
 return {key,content,hash:sha(content)};
}
export function snapshot(editors,versions){
 const out={};
 for(const key of keys){
  const rows=editors.filter(r=>read(r.properties['키'])===key);if(rows.length!==1)throw Error('템플릿 누락 또는 중복: '+key);
  const e=rows[0],version=read(e.properties['현재 버전']),hash=read(e.properties['현재 해시']);
  const vs=versions.filter(r=>read(r.properties['버전 키'])===version&&read(r.properties['템플릿 키'])===key);if(!version||vs.length!==1)throw Error('적용 버전 누락 또는 중복: '+key);
  const v=vs[0],content=read(v.properties['프롬프트 전문']);validatePrompt(key,content);
  if(hash!==sha(content)||read(v.properties['해시'])!==hash)throw Error('적용 해시 불일치: '+key);
  out[key]={content,hash,version,url:v.url,id:v.id,editorId:e.id};
 }
 return out;
}
// One nonrecursive replacement pass. Values are data and never become new variables.
export function render(template,values){return template.replace(/\{\{([^{}]+)\}\}/g,(_,k)=>{if(!Object.hasOwn(values,k)||values[k]===null||values[k]===undefined)throw Error('필수 변수 누락 '+k);return typeof values[k]==='string'?values[k]:JSON.stringify(values[k]);});}
function tagIssues(tags,min,max){if(!Array.isArray(tags))return ['태그 배열 누락'];const normalized=tags.map(t=>String(t).normalize('NFC'));return tags.length<min||tags.length>max||new Set(normalized.map(t=>t.toLocaleLowerCase('ko'))).size!==tags.length||tags.some(t=>!/^#[^\s#]+$/u.test(t))?['태그 개수·형식·중복 오류']:[];}
export function validateText(p,c,input){
 const issues=[];if(c?.status!=='ready')issues.push('추가 자료 필요');
 let count=0,final='';
 if(p==='instagram'){
  count=length(c.caption);if(count<60||count>180)issues.push('캡션 60~180자 미충족');issues.push(...tagIssues(c.hashtags,3,5));
  if(!['cover_title','cover_text','detail_title','detail_text'].every(k=>typeof c[k]==='string'&&c[k].trim()))issues.push('카드 문구 누락');
  if(/출처:|https?:\/\/|AI 생성|#[^\s#]+/u.test(c.caption??''))issues.push('캡션에 제외 항목 혼입');
  final=[c.caption,input.sourceLine,'이미지: AI 생성 삽화',(c.hashtags??[]).join(' ')].join('\n\n');
 }else if(p==='blog'){
  count=nonSpace(bodyText(c));if(count<500)issues.push('본문 설명 500자 미만');issues.push(...tagIssues(c.hashtags,10,15));
  if(!c.title?.trim()||c.sections?.length!==3||!c.sections.every(s=>s.heading?.trim()&&s.body?.trim())||!c.intro?.trim()||!c.conclusion?.trim())issues.push('블로그 구조 누락');
  if(/https?:\/\/|출처:|\[이미지|#[^\s#]+/u.test(bodyText(c)))issues.push('본문 집계 제외 항목 혼입');
  final=[c.title,'[대표 이미지]',c.intro,...(c.sections??[]).flatMap((s,i)=>[s.heading,s.body,...(i<2?['[본문 이미지 '+(i+1)+']']:[])]),c.conclusion,(c.hashtags??[]).join(' '),input.sourceLine].join('\n\n');
 }else if(p==='x'){
  final=String(c.body??'')+input.xSuffix;count=weighted(final);if(count>280||!c.body?.trim())issues.push('X 최종 280 가중자 초과 또는 빈 본문');
  if(/#[^\s#]+|\p{Extended_Pictographic}|출처:|https?:\/\/|AI 생성/u.test(c.body??''))issues.push('X 본문에 태그·이모지·조립 항목 혼입');
 }else throw Error('플랫폼 오류');
 if(/\[가상 야구소식\]/u.test(final))issues.push('삭제 대상 문구 혼입');
 const briefs=p==='blog'?Object.values(c.image_briefs??{}):[c.image_brief];
 if(briefs.length!==(p==='blog'?3:1)||briefs.some(b=>b?.status!=='ready'||!b.core_event?.trim()||!b.scene_plan?.trim()||!b.source_evidence?.trim()||!input.body.includes(b.source_evidence)))issues.push('이미지 브리프 또는 원문 근거 누락');
 return {platform:p,passed:issues.length===0,count,final,issues};
}
export function stageKey(input,p,kind,prompts,settings,extra={}){
 const relevant=kind==='text'?['common',p+'_text']:kind==='image'?['common',p+'_image']:['common',p+'_text',p+'_image'];
 return sha({requestId:input.requestId,sourceHash:sha({source:input.body,sourceLabel:input.sourceLabel,url:input.sourceUrl,topic:input.title}),platform:p,kind,prompts:Object.fromEntries(relevant.map(k=>[k,k==='common'?{generationHash:commonGenerationHash(prompts[k].content)}:{version:prompts[k].version,hash:prompts[k].hash}])),settings,extra});
}
export function stamp(date=new Date()){return new Date(date.getTime()+9*3600000).toISOString().slice(0,19).replace(/[-:]/g,'')+'KST';}
export function artifactName({time,requestId,platform,type,role,version,sequence,ext}){
 if(!/^\d{8}T\d{6}KST$/.test(time)||!/^([a-f\d]{32}|[a-f\d-]{36})$/i.test(requestId)||!['common',...platforms].includes(platform)||!['prompt','text','image'].includes(type)||!/^\d{3,}$/.test(version)||!/^\d{2,}$/.test(sequence)||!['md','json','jpg','png','webp'].includes(ext))throw Error('새 파일명 구성 요소 오류');
 if(!/^[a-z][a-z0-9_-]*$/.test(role)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(role))throw Error('금지된 역할 이름');
 return `${time}__${requestId.toLowerCase()}__${platform}__${type}__${role}__v${version}__${sequence}.${ext}`;
}
export function exclusiveFile(root,relative,bytes){
 const normalized=relative.normalize('NFC'),target=path.resolve(root,normalized),base=path.resolve(root);
 if(target===base||!target.startsWith(base+path.sep)||normalized!==relative||relative.split(/[\\/]/).some(x=>/[<>:"|?*\x00-\x1f]|[. ]$/.test(x)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x)))throw Error('경로 또는 이름 규칙 오류');
 fs.mkdirSync(path.dirname(target),{recursive:true});
 if(fs.readdirSync(path.dirname(target)).some(n=>n.normalize('NFC').toLocaleLowerCase()===path.basename(target).toLocaleLowerCase()))throw Error('파일 충돌: '+relative);
 fs.writeFileSync(target,bytes,{flag:'wx'});if(sha(fs.readFileSync(target))!==sha(bytes))throw Error('파일 저장 해시 불일치');return target;
}
