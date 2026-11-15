import {createCompanionWorld,freshLivingWorld,growLivingWorld} from '../livingWorld';
import {ERA_ELEMENT_LIMIT,eraElementCount} from '../eraProgress';
import {LIVING_SEED_BASE,THEMES,themeFor,type TerrainTheme} from '../terrain';
import {residentName} from '../townCore';

type Request={theme?:string;seed?:number};

self.onmessage=(event:MessageEvent<Request>)=>{
 try{
  const baseTime=Date.now()-300_000;
  const rawSeed=event.data.seed;
  const theme:TerrainTheme=THEMES.includes(event.data.theme as TerrainTheme)?(event.data.theme as TerrainTheme):'plain';
  let world=typeof rawSeed==='number'&&Number.isFinite(rawSeed)
   ?createCompanionWorld(rawSeed,baseTime)
   :theme==='plain'
    ?createCompanionWorld(LIVING_SEED_BASE+8016,baseTime)
    :freshLivingWorld(undefined,theme,baseTime);
  if(typeof rawSeed==='number'&&Number.isFinite(rawSeed)&&!THEMES.includes(themeFor(world.seed)))throw Error('无效种子');
  for(let i=1;i<=500&&eraElementCount(world)<ERA_ELEMENT_LIMIT;i++){
   const next=growLivingWorld(world,'ancient-200-'+i,baseTime+i*1000);
   if(next===world)break;
   world=next;
  }
  world={...world,elements:world.elements.map(e=>e.kind==='person'&&!e.displayName?{...e,displayName:residentName(e)}:e)};
  postMessage({world});
 }catch(error){
  postMessage({error:String(error)});
 }
};
