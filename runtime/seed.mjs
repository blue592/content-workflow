// Build editor and version rows for a clean Notion workspace. No API calls.
import fs from 'node:fs';
import { keys, validatePrompt } from './core.mjs';
import { common, copy } from './policy9.mjs';
const applied = JSON.parse(fs.readFileSync(new URL('./templates.json', import.meta.url)));
const base = JSON.parse(applied.common);
if (!base.sourceRules.endsWith('\n' + common)) throw Error('공통 지시문 버전 확인 필요');
base.sourceRules = base.sourceRules.slice(0, -common.length - 1);
const scene = '기사 {{topic}}의 핵심 장면을 그린다. {{blogTitle}}과 {{blogBody}}에서 확인된 사실만 사용한다.';
const initial = {
  common: JSON.stringify(base),
  instagram_text: copy.instagram, blog_text: copy.blog, x_text: copy.x,
  instagram_image: '기사 {{topic}} · {{sourceLabel}} · {{source}} · {{scene}}. 참고 정보 {{coverTitle}} {{coverText}} {{detailTitle}} {{detailText}}. 글자는 그리지 않는다.',
  blog_image: JSON.stringify({cover:scene,body1:scene,body2:scene}),
  x_image: '기사 {{topic}} · {{sourceType}} · {{sourceLabel}} · {{source}}. 요약 {{xBody}}. 사건 {{coreEvent}} · 근거 {{sourceEvidence}} · 장면 {{scene}}.'
};
const rows = keys.map(key => {
  const {content,hash} = validatePrompt(key,initial[key]);
  const version = key+'-v4-001';
  return {editor:{'키':key,'현재 버전':version,'현재 해시':hash}, version:{'버전 키':version,'템플릿 키':key,'해시':hash,'프롬프트 전문':content}};
});
console.log(JSON.stringify(rows,null,2));
