import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {sha,stable,artifactName,exclusiveFile} from './core.mjs';

export class Store {
 constructor(root){this.root=path.resolve(root);fs.mkdirSync(this.root,{recursive:true});}
 file(kind,key){if(!/^[a-z-]+$/.test(kind)||!/^[a-f0-9-]{8,64}$/i.test(key))throw Error('State key error');return path.join(this.root,'state',kind,key+'.json');}
 get(kind,key){try{return JSON.parse(fs.readFileSync(this.file(kind,key),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
 put(kind,key,value){const f=this.file(kind,key);fs.mkdirSync(path.dirname(f),{recursive:true});const t=f+'.'+crypto.randomUUID()+'.tmp';const fd=fs.openSync(t,'wx');try{fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(t,f);}
 lock(key,owner){const f=this.file('locks',key);fs.mkdirSync(path.dirname(f),{recursive:true});try{fs.writeFileSync(f,JSON.stringify({owner,at:new Date().toISOString()}),{flag:'wx'});return true;}catch(e){if(e.code==='EEXIST')return false;throw e;}}
 unlock(key,owner){const f=this.file('locks',key),v=this.get('locks',key);if(v?.owner===owner)fs.unlinkSync(f);}
 quotaRetry(v,token){return v?.status==='failed'&&/credits|quota|billing|insufficient_quota/i.test(v.error??'')&&(v.retryToken??'initial')!==token;}
 stage(key,retryToken='initial'){const v=this.get('stages',key);if(!v||this.quotaRetry(v,retryToken))return null;if(v.status!=='success')throw Error('유료 단계 확인 필요: '+key+' · '+v.status);return v.value;}
 begin(key,runId,request,retryToken='initial'){const v=this.get('stages',key);if(v&&!this.quotaRetry(v,retryToken))throw Error('기존 유료 단계가 있습니다: '+v.status);const old=v?{...v}:null;if(old)delete old.history;this.put('stages',key,{status:'inflight',runId,retryToken,requestHash:sha(request),history:old?[...(v.history??[]),old]:[],startedAt:new Date().toISOString()});}
 finish(key,value){const old=this.get('stages',key);if(!old)throw Error('Stage not started');this.put('stages',key,{...old,status:'success',value,completedAt:new Date().toISOString()});}
 fail(key,error,known){const old=this.get('stages',key);this.put('stages',key,{...old,status:known?'failed':'uncertain',error,endedAt:new Date().toISOString()});}
 artifact(input,platform,type,role,bytes,ext,sequence='01'){
  const digest=sha(bytes),registryKey=sha({requestId:input.requestId,platform,type,role});
  const registry=this.get('artifacts',registryKey)??{files:[]};
  const old=registry.files.find(x=>x.sha256===digest);if(old){const actual=fs.readFileSync(path.join(this.root,old.relative));if(sha(actual)!==digest)throw Error('재사용 파일 손상');return old;}
  const version=String(registry.files.length+1).padStart(3,'0');
  const name=artifactName({time:input.time,requestId:input.requestId,platform,type,role,version,sequence,ext});
  const relative=path.join('생성결과',input.requestId,platform,name);
  const target=exclusiveFile(this.root,relative,bytes);
  const result={name,relative,sha256:digest,bytes:fs.statSync(target).size,version,sequence};
  registry.files.push(result);this.put('artifacts',registryKey,registry);return result;
 }
 bytes(file){const v=fs.readFileSync(path.join(this.root,file.relative));if(sha(v)!==file.sha256)throw Error('파일 해시 불일치');return v;}
 blob(bytes,ext){const hash=sha(bytes),rel=path.join('blobs',hash+'.'+ext),p=path.join(this.root,rel);fs.mkdirSync(path.dirname(p),{recursive:true});if(!fs.existsSync(p))fs.writeFileSync(p,bytes,{flag:'wx'});if(sha(fs.readFileSync(p))!==hash)throw Error('Blob hash mismatch');return {relative:rel,sha256:hash,bytes:bytes.length};}
}
