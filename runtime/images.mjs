import sharp from 'sharp';
import {sha} from './core.mjs';

export async function imageInfo(bytes){
 const meta=await sharp(bytes,{failOn:'warning',limitInputPixels:40000000}).metadata();
 if(!['jpeg','png','webp'].includes(meta.format)||!meta.width||!meta.height)throw Error('지원하지 않는 이미지 바이트');
 return {format:meta.format,width:meta.width,height:meta.height,space:meta.space,sha256:sha(bytes),bytes:bytes.length};
}
import {convert} from './resize.mjs';
export async function transform(bytes,role,config,crop){
 const original=await imageInfo(bytes);
 if(original.format!=='png'||original.width!==original.height)throw Error('정사각형 PNG 필요');
 const files=[];
 for(const {buffer,platform,width,height,frame16} of convert(bytes,crop??{safeBox:[.20,.30,.80,.70]})){
  const info=await imageInfo(buffer);
  if(info.format!=='png'||info.width!==width||info.height!==height||info.bytes>config.notionFileMaxBytes)throw Error('규격 또는 용량 초과');
  files.push({role:platform,bytes:buffer,info:{...info,frame16}});
 }
 return {files};
}
