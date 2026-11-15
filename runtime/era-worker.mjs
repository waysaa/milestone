import {parentPort,workerData} from 'node:worker_threads';
import {existsSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
try{
 const core=await import(existsSync(join(here,'core.mjs'))?'./core.mjs':pathToFileURL(resolve(here,'../src/townCore.ts')).href);
 const world=core.createMedievalWorld(workerData.world,workerData.at);
 parentPort.postMessage({world});
}catch(error){parentPort.postMessage({error:error instanceof Error?error.message:'新城准备失败，原有城镇未改变'});}
