import {isAnimal,isField} from './catalog.ts';
import {structureArt} from './structureArt.ts';
import {LIVING_CROPS} from './pixelStructures.ts';
import {stallKindForElement,STALL_KINDS} from './marketCatalog.ts';
import {hash} from './random.ts';
import type {WorldElement} from './world.ts';
import type {PixelAssets,Sprite} from './pixelAssets.ts';
import {getAnimalFrame,loadPixelAnimals} from './pixelAnimals.ts';
import {getActorFrame,loadPixelActors} from './pixelActors.ts';
export const woodlandSpriteIndex=(kind:string,variant:number)=>kind==='hazel'?0:kind==='fern'?1:kind==='moss'?2:kind==='flowers'?3+variant%3:kind==='berries'?6+variant%3:kind==='bamboo'?9:kind==='reeds'?10:kind==='mushrooms'?11:undefined;
/** Reward cards reuse the authored scene frames, including saved model/plant variants. */
export async function rewardSprite(e:WorldElement,assets:PixelAssets):Promise<Sprite|undefined>{
 if(e.kind==='person')return getActorFrame(await loadPixelActors(),{archetypeId:e.archetypeId??e.variant%10,variant:e.variant,facing:0,time:0,speed:0,mode:'idle',activity:'rest',reducedMotion:true,paused:true});
 if(isAnimal(e.kind))return getAnimalFrame(await loadPixelAnimals(),{kind:e.kind,facing:e.rotation,time:0,walking:false,seed:e.variant,reducedMotion:true});
 const woodland=woodlandSpriteIndex(e.kind,e.variant);if(woodland!==undefined)return assets.livingWoodland.frames[woodland];
 if(e.kind==='orchard'||e.kind==='willow')return assets.natureVariants.frames[e.model*10+(e.kind==='willow'?5:e.variant%3===1?9:8)];
 if(isField(e.kind))return e.kind==='herbs'?assets.floweringHerbs.frames[hash(e.id)%6]:assets.livingCrops.frames[LIVING_CROPS[e.kind as keyof typeof LIVING_CROPS]??0];
 const medieval=e.medievalStyle?structureArt(e):undefined;if(medieval)return assets[medieval.atlas].frames[medieval.index];
 const stall=stallKindForElement(e.kind);if(stall)return assets.expansionStalls.frames[STALL_KINDS.indexOf(stall)];
 const art=structureArt(e);if(art)return assets[art.atlas].frames[art.index];
 if(e.kind==='canoeLanding')return assets.facilities.frames[29];
 if(e.kind==='logBridge'||e.kind==='steppingStones'||e.kind==='wetlandWalk')return assets.livingCrossings.frames[e.kind==='logBridge'?0:e.kind==='steppingStones'?1:2];
 return undefined;
}
