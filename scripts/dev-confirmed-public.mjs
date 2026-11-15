import {mkdir,readFile,rename,rm,stat,realpath,writeFile} from 'node:fs/promises';
import {resolve,relative,dirname,sep} from 'node:path';
import {randomUUID} from 'node:crypto';

const folders=new Set(['pixel','illustrated','fonts','ui']);
export function confirmedAssetPath(sourceRoot,file){
 const path=relative(sourceRoot,resolve(file));
 if(!path||path==='..'||path.startsWith('..'+sep)||resolve(sourceRoot,path)!==resolve(file))return null;
 const parts=path.split(sep);
 return path==='image-assets.json'||folders.has(parts[0])?path:null;
}
export function filteredImageManifest(original){
 const images=original.images.filter(record=>(record.image.startsWith('/pixel/')||record.image.startsWith('/illustrated/medieval/')));
 return {...original,images,bytesBefore:images.reduce((n,r)=>n+r.beforeBytes,0),bytesAfter:images.reduce((n,r)=>n+r.afterBytes,0)};
}
const delay=ms=>new Promise(done=>setTimeout(done,ms));
/** Copies only a stable source, then publishes via rename. A failed/in-progress
 * JSON write leaves the last complete public file intact, never a half-file. */
export async function syncConfirmedAsset(sourceRoot,target,file,{settleMs=80,retries=8}={}){
 const path=confirmedAssetPath(sourceRoot,file);if(!path)return false;
 const destination=resolve(target,path);
 for(let attempt=0;attempt<retries;attempt++){
  let temporary;
  try{
   const real=await realpath(file),root=await realpath(sourceRoot);
   // Reject symlink escapes, including symlinked directory ancestors.
   const rel=relative(root,real);if(rel==='..'||rel.startsWith('..'+sep)||!confirmedAssetPath(root,real))return false;
   const before=await stat(file);if(before.isDirectory())return false;
   await delay(settleMs);const settled=await stat(file);
   if(before.size!==settled.size||before.mtimeMs!==settled.mtimeMs)continue;
   let bytes=await readFile(file);const after=await stat(file);
   if(after.size!==settled.size||after.mtimeMs!==settled.mtimeMs)continue;
   if(path==='image-assets.json')bytes=Buffer.from(JSON.stringify(filteredImageManifest(JSON.parse(bytes.toString()))));
   else if(path.endsWith('.json'))JSON.parse(bytes.toString());
   await mkdir(dirname(destination),{recursive:true});temporary=destination+'.sync-'+randomUUID();
   await writeFile(temporary,bytes);await rename(temporary,destination);return true;
  }catch(error){
   if(temporary)await rm(temporary,{force:true});
   if(error.code==='ENOENT'){
    // Atomic producer replacement can momentarily remove the source. Retry
    // before treating it as an intentional deletion.
    if(attempt<retries-1){await delay(settleMs);continue;}
    await rm(destination,{recursive:true,force:true});return true;
   }
   if(attempt===retries-1)throw error;
   await delay(settleMs);
  }
 }
 throw Error('Public asset still changing: '+path);
}

/** Dev-only mirror of the same release allowlist; never expose public wholesale. */
export function watchConfirmedPublic(root,target){return{
 name:'watch-confirmed-public',apply:'serve',
 configureServer(server){
  const sourceRoot=resolve(root,'public'),timers=new Map(),running=new Map();let reload,closed=false;
  const queue=file=>{
   file=resolve(file);if(closed||!confirmedAssetPath(sourceRoot,file))return;
   clearTimeout(timers.get(file));
   timers.set(file,setTimeout(()=>{
    timers.delete(file);
    const prior=running.get(file)??Promise.resolve();
    const job=prior.catch(()=>{}).then(async()=>{
     if(closed)return;
     if(await syncConfirmedAsset(sourceRoot,target,file)){
      clearTimeout(reload);reload=setTimeout(()=>{if(!closed)server.ws.send({type:'full-reload',path:'*'});},160);
     }
    }).catch(error=>server.config.logger.warn('[confirmed-public] '+error.message));
    running.set(file,job);void job.finally(()=>{if(running.get(file)===job)running.delete(file);});
   },100));
  };
  server.watcher.add([...folders].map(folder=>resolve(sourceRoot,folder)).concat(resolve(sourceRoot,'image-assets.json')));
  for(const event of ['add','change','unlink','unlinkDir'])server.watcher.on(event,queue);
  const close=()=>{closed=true;clearTimeout(reload);for(const timer of timers.values())clearTimeout(timer);timers.clear();for(const event of ['add','change','unlink','unlinkDir'])server.watcher.off(event,queue);};
  server.httpServer?.once('close',close);
  server.watcher.once('close',close);
 }
};}
