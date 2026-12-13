import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { Engine } from './engine.mjs';
import { execFileSync } from 'node:child_process';
import { common, copy, composition } from './policy9.mjs';
import { keys, sha, validatePrompt } from './core.mjs';
import { inside16, move16 } from './resize.mjs';
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));

test('비활성 배포본의 구성 및 모든 연결 대상', () => {
  const w = json('../워크플로우내보내기.json');
  assert.equal(w.active, false);
  assert.equal(w.nodes.length, 50);
  const names = new Set(w.nodes.map(n => n.name));
  assert.equal(names.size, 50);
  assert.equal(new Set(w.nodes.map(n => n.id)).size, 50);
  assert.ok(w.nodes.every(n => !n.credentials));
  let edges = 0;
  for (const [from, groups] of Object.entries(w.connections)) {
    assert.ok(names.has(from));
    for (const edge of Object.values(groups).flat(2)) {
      assert.ok(names.has(edge.node));
      edges++;
    }
  }
  assert.equal(edges, 60);
  assert.equal(typeof Engine.prototype.resumeSaved18, 'function');
});

test('7개 템플릿의 필수 변수와 설정', () => {
  const source = json('templates.json');
  assert.deepEqual(Object.keys(source).sort(), [...keys].sort());
  const rows = JSON.parse(execFileSync(process.execPath,['seed.mjs']));
  assert.equal(rows.length,7);
  for (const {editor,version} of rows) {
    const key = editor.키;
    const {content,hash} = validatePrompt(key,version['프롬프트 전문']);
    assert.equal(hash, editor['현재 해시']);
    if (key === 'common') {
      const base = JSON.parse(content);
      base.sourceRules += '\n'+common;
      base.imageRules = composition;
      assert.deepEqual(base,JSON.parse(source.common));
    } else if (key.endsWith('_image')) {
      assert.equal(source[key],fs.readFileSync('prompt.txt','utf8')+composition);
    } else assert.equal(source[key],copy[key.split('_')[0]]);
  }
});

test('보호 여백 경계와 재크롭 가능 범위', () => {
  const f = {w:100,h:100,W:100,H:100,l:0,t:0,left:0,top:0,cw:100,ch:100};
  assert.ok(inside16(f, [2,2,98,98]));
  assert.ok(!inside16(f, [1.99,2,98,98]));
  const wide = {...f, ch:56.25, top:21.875};
  const box = [13,30,87,78];
  assert.ok(!inside16(wide,box));
  assert.ok(inside16(move16(wide,box),box));
  assert.equal(move16(wide,[13,10,87,90]),null);
});

test('2665번 이미지 세 장의 해시와 픽셀 크기', async () => {
  const {sha256} = json('../결과물/검증.json');
  const sizes = {인스타그램:[1080,1350],블로그:[1080,1080],X_트위터:[1600,900]};
  for (const [name,size] of Object.entries(sizes)) {
    const file = name+'_대표이미지.png';
    const data = fs.readFileSync('../결과물/'+file);
    assert.equal(sha(data),sha256[file]);
    const {width,height,format} = await sharp(data).metadata();
    assert.deepEqual([width,height,format],[...size,'png']);
  }
});
