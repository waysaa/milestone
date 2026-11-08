import {interactionSpace} from './interactionSpaces.ts';
import {structureArt} from './structureArt.ts';
import type {World} from './world.ts';
self.onmessage=(event:MessageEvent<{job:number;world:World}>)=>{
 const {job,world}=event.data,entries=world.elements.filter(e=>structureArt(e)).map(e=>({id:e.id,space:interactionSpace(world,e)}));
 self.postMessage({job,entries});
};
