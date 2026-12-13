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
 const xSuffix='\n\n'+sourceLine+'\n\n이미지: AI 생성 이미지';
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
  if(!['[60,180,[3,5]]','[80,180,[8,12]]'].includes(stable([c.limits.instagram.min,c.limits.instagram.max,c.limits.instagram.hashtags]))||c.limits.blog.minBodyNonWhitespace!==500||stable(c.limits.blog.hashtags)!=='[10,15]'||c.limits.x.maxWeighted!==280)throw Error('확정된 글 검증 기준 불일치');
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
const segments=new Intl.Segmenter('ko',{granularity:'grapheme'});
export function prose(value){
 const parts=[...segments.segment(value.normalize('NFC'))].map(x=>x.segment);
 const emoji=s=>/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(s);
 const plain=parts.filter(s=>!emoji(s)).join('').trim();
 const sentences=plain.split(/(?<!\d)\.+|\.(?!\d)|[!?。！？…]+|\n+/u).map(s=>s.trim()).filter(Boolean);
 return {sentences,emojis:parts.filter(emoji).length};
}
function past(t){
 const end=t.at(-2);
 return t.endsWith('다')&&/[가-힣]/u.test(end)&&(end.charCodeAt(0)-44032)%28===20;
}
function style(p,c,input,issues){
 const body=p==='instagram'?c.caption:p==='blog'?bodyText(c):c.body;
 const {sentences:s,emojis}=prose(body);
 if(p==='instagram'){
  const paragraphs=body.trim().split(/\n\s*\n/u).length;
  if(paragraphs<2||paragraphs>3)issues.push('빈 줄로 나눈 2~3문단 필요');
  if(s.length<2||s.length>4||s.some(t=>!t.endsWith('요')))issues.push('해요체 2~4문장 필요');
  const post=[c.cover_title,body].join(' ');
  const sensitive=/부상|사고|골절|부상자|수술|응급|입원|사망|부고|다쳤|다친|다쳐/u;
  if(sensitive.test([input.category,input.title,(input.body||" ").slice(0,120),post].join(' '))&&(/[!?！？]|축하|환호|어떻게 생각|인가요|일까요|나요[.。]|화이팅|파이팅/u.test(post)||prose(post).emojis))issues.push('부상·사고에는 질문·감탄·축하·이모지 금지');
  if(emojis>2||/역대급|레전드 확정|무조건|소름 돋는/u.test(body))issues.push('이모지 2개 이하, 과장 금지');
 }else if(p==='blog'){
  if(new Set(c.sections.map(x=>x.heading.trim().normalize('NFC'))).size!==3)issues.push('소제목 중복');
  if(!s.length||s.some(t=>!/[가-힣]니다$/u.test(t)||(t.charCodeAt(t.length-3)-44032)%28!==17))issues.push('블로그 합니다체 필요');
 }else if(!s.length||s.length>2||/[\r\n!?！？]/u.test(body)||emojis||s.some(t=>!past(t)))issues.push('X 한 줄 했다체 1~2문장 필요');
 for(const t of s)if(/^(?:홈런|안타|타점|볼넷|삼진)(?:이란|란|의 정의| 기록은|은 |는 ).*(?:뜻|의미|말합니다|경우|인정|기록됩니다|때입니다|규칙)/u.test(t)&&!(input.body||'').includes(t))issues.push('원문 없는 용어 정의 삭제 '+t.slice(0,90));
}


// Provider contract and local shape checks share the same field list.
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const str={type:'string'},arr=items=>({type:'array',items});
const fields={instagram:{cover_title:str,caption:str,hashtags:arr(str)},blog:{title:str,intro:str,sections:arr(obj({heading:str,body:str})),conclusion:str,hashtags:arr(str)},x:{body:str}};
export function textFormat(names,fact=false){
 const entries=names.map(p=>[p,fact?obj({status:{type:'string',enum:['pass','revise','hold']},issues:arr(obj({category:{type:'string',enum:['unsupported','contradiction','causality','role','mandatory_format','unrelated_tag','wording','related_tag','presentation']},field:{type:'string',enum:p==='blog'?['title','intro','section0_heading','section0_body','section1_heading','section1_body','section2_heading','section2_body','conclusion','hashtags']:Object.keys(fields[p])},sentence_no:{type:'integer'},draft_fragment:str,source_evidence:str,reason:str}))}):obj({status:{type:'string',enum:['ready','needs_input']},missing_information:arr(str),...fields[p]})]);
 return {type:'json_schema',json_schema:{name:fact?'article_review':'platform_copy',strict:true,schema:obj(Object.fromEntries(entries))}};
}
function shape(p,c){
 const errors=[];
 function check(spec,v,k){
  if(v==null){errors.push(k+' 누락');return;}
  if(spec.type==='string'){if(typeof v!=='string'||!v.trim())errors.push(k+' 빈 값 또는 문자열 오류');return;}
  if(spec.type==='array'){if(!Array.isArray(v))errors.push(k+' 배열 필요');else v.forEach((a,i)=>check(spec.items,a,k+'['+i+']'));return;}
  if(!v||typeof v!=='object'||Array.isArray(v)){errors.push(k+' 객체 필요');return;}
  for(const [field,s] of Object.entries(spec.properties))check(s,v[field],k+'.'+field);
 }
 check(obj(fields[p]),c,p);
 if(p==='blog'&&Array.isArray(c?.sections)&&c.sections.length!==3)errors.push('blog.sections 소제목 3개 필요');
 if(p==='x'&&c?.hashtags?.length)errors.push('x.hashtags 금지');
 if(c&&typeof c==='object')for(const k of Object.keys(c))if(!Object.hasOwn(fields[p],k)&&!['status','missing_information'].includes(k))errors.push(p+'.'+k+' 허용되지 않은 필드');
 return errors;
}
export function normalizeDraft(p,c){
 if(!c||typeof c!=='object'||Array.isArray(c))return c;
 const v={...c};
 if(!Object.hasOwn(v,'status')&&!shape(p,v).length&&(!Object.hasOwn(v,'missing_information')||Array.isArray(v.missing_information)&&!v.missing_information.length))v.status='ready';
 if(v.status==='ready'&&!Object.hasOwn(v,'missing_information'))v.missing_information=[];
 return v;
}
export function validateText(p,c,input){
 const issues=[];let count=0,final='';
 if(c?.status==='needs_input')issues.push(p+' 추가 자료 필요 '+JSON.stringify(c.missing_information??[]));
 else {
  if(c?.status!=='ready')issues.push(p+'.status '+(c?.status===undefined?'누락':'잘못된 상태'));
  issues.push(...shape(p,c));
  if(c?.missing_information!==undefined&&(!Array.isArray(c.missing_information)||c.missing_information.length))issues.push(p+'.missing_information 상태 충돌');
 }
 if(issues.length)return {platform:p,passed:false,count,final,issues};
 style(p,c,input,issues);
 if(p==='instagram'){
  count=length(c.caption);if(count<80||count>180)issues.push('캡션 80~180자 미충족');issues.push(...tagIssues(c.hashtags,8,12));
  if(/출처:|https?:\/\/|AI 생성|#[^\s#]+/u.test(c.caption??''))issues.push('캡션에 제외 항목 혼입');
  if(!c.cover_title?.trim())issues.push('제목 누락');
  final=[c.caption,input.sourceLine,'이미지: AI 생성 이미지',(c.hashtags??[]).join(' ')].join('\n\n');
 }else if(p==='blog'){
  count=nonSpace(bodyText(c));if(count<500)issues.push('본문 설명 500자 미만');issues.push(...tagIssues(c.hashtags,10,15));
  if(!c.title?.trim()||c.sections?.length!==3||!c.sections.every(s=>s.heading?.trim()&&s.body?.trim())||!c.intro?.trim()||!c.conclusion?.trim())issues.push('블로그 구조 누락');
  if(/https?:\/\/|출처:|\[이미지|#[^\s#]+/u.test(bodyText(c)))issues.push('본문 집계 제외 항목 혼입');
  final=[c.title,c.intro,...c.sections.flatMap(s=>[s.heading,s.body]),c.conclusion,c.hashtags.join(' '),input.sourceLine].join('\n\n');
 }else if(p==='x'){
  final=String(c.body??'')+input.xSuffix;count=weighted(final);if(count>280||!c.body?.trim())issues.push('X 최종 280 가중자 초과 또는 빈 본문');
  if(/#[^\s#]+|\p{Extended_Pictographic}|출처:|https?:\/\/|AI 생성/u.test(c.body??''))issues.push('X 본문에 태그·이모지·조립 항목 혼입');
 }else throw Error('플랫폼 오류');
 if(/\[가상 야구소식\]/u.test(final))issues.push('삭제 대상 문구 혼입');
 if(/\[(?:본문 |대표 )?이미지/.test(final)||c.image_brief||c.image_briefs||c.detail_title||c.detail_text)issues.push('이미지 지시나 보조 카드 제거');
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
