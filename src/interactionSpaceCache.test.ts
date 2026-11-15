import test from 'node:test';
import assert from 'node:assert/strict';
import type {World} from './world.ts';
const fixture=()=>({plan:{},elements:[]} as unknown as World);

function installWorker(t:any){
 const old=globalThis.Worker;
 class MockWorker {
  static instances:MockWorker[]=[];onmessage:any;onerror:any;onmessageerror:any;terminated=false;messages:any[]=[];
  constructor(){MockWorker.instances.push(this);}
  postMessage(value:any){this.messages.push(value);}
  terminate(){this.terminated=true;}
 }
 Object.assign(globalThis,{Worker:MockWorker});
 t.after(()=>{if(old===undefined)delete (globalThis as any).Worker;else globalThis.Worker=old;});
 return MockWorker;
}

test('a silent interaction worker times out and releases every scene without waiting forever',async t=>{
 const Worker=installWorker(t);t.mock.timers.enable({apis:['setTimeout']});
 const {primeInteractionSpaces,INTERACTION_PRIME_TIMEOUT_MS}=await import('./interactionSpaceCache.ts'+'?timeout');
 const first=fixture(),second=fixture();let ready=0;
 const a=primeInteractionSpaces(first),b=primeInteractionSpaces(second);
 assert.equal(primeInteractionSpaces(first),a,'same plan shares one prime');
 a.then(()=>ready++);b.then(()=>ready++);
 t.mock.timers.tick(INTERACTION_PRIME_TIMEOUT_MS-1);await Promise.resolve();assert.equal(ready,0);
 t.mock.timers.tick(1);await Promise.all([a,b]);assert.equal(ready,2);assert.equal(Worker.instances[0].terminated,true);
 await primeInteractionSpaces(fixture());assert.equal(Worker.instances.length,1,'failed worker is not retried every frame');
});

test('message decoding failure releases pending primes and ignores late responses',async t=>{
 const Worker=installWorker(t);const {primeInteractionSpaces}=await import('./interactionSpaceCache.ts'+'?decode');
 const ready=primeInteractionSpaces(fixture()),worker=Worker.instances[0];worker.onmessageerror({});await ready;
 assert.equal(worker.terminated,true);assert.doesNotThrow(()=>worker.onmessage({data:{job:1,entries:null}}));
});

test('successful prime cancels its watchdog and allows later requests on the same worker',async t=>{
 const Worker=installWorker(t);t.mock.timers.enable({apis:['setTimeout']});
 const {primeInteractionSpaces,INTERACTION_PRIME_TIMEOUT_MS}=await import('./interactionSpaceCache.ts'+'?success');
 const a=primeInteractionSpaces(fixture()),worker=Worker.instances[0];worker.onmessage({data:{job:worker.messages[0].job,entries:[]}});await a;
 t.mock.timers.tick(INTERACTION_PRIME_TIMEOUT_MS+1);assert.equal(worker.terminated,false);
 const b=primeInteractionSpaces(fixture());assert.equal(Worker.instances.length,1);
 worker.onmessage({data:{job:worker.messages[1].job,entries:[]}});await b;
});
