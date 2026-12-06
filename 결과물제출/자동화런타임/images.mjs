import sharp from 'sharp';
import {sha} from './core.mjs';

export async function imageInfo(bytes){
 const meta=await sharp(bytes,{failOn:'warning',limitInputPixels:40000000}).metadata();
 if(!['jpeg','png','webp'].includes(meta.format)||!meta.width||!meta.height)throw Error('지원하지 않는 이미지 바이트');
 return {format:meta.format,width:meta.width,height:meta.height,space:meta.space,sha256:sha(bytes),bytes:bytes.length};
}
export async function transform(bytes,role,config){
 const original=await imageInfo(bytes),[w,h]=config.sizes[role];
 // Fit/crop maintains aspect ratio; never stretch or pad with blank borders.
 const canvas=await sharp(bytes).rotate().resize(w,h,{fit:'cover',position:'centre'}).toColourspace('srgb').jpeg({quality:config.imageJpegQuality}).toBuffer();
 const pieces=role==='instagram'?await Promise.all([0,1080].map(left=>sharp(canvas).extract({left,top:0,width:1080,height:1350}).jpeg({quality:config.imageJpegQuality}).toBuffer())):[canvas];
 const files=[];
 for(let i=0;i<pieces.length;i++){
  const info=await imageInfo(pieces[i]);
  if(info.format!=='jpeg'||info.width!==(role==='instagram'?1080:w)||info.height!==h||info.bytes>config.notionFileMaxBytes||(role==='instagram'&&info.bytes>8*1024*1024))throw Error('최종 이미지 규격/용량 오류');
  files.push({bytes:pieces[i],info,role:role==='instagram'?'card'+(i+1):role.replace('blog_',''),order:i+1});
 }
 return {original,canvas,files};
}
