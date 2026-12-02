import {Vector3} from 'three';
import {livePortrait,portraitRenderer,portraitStudio} from './live-portrait.js';

// The panel shares one WebGL surface across its visible 2D canvases. Each lot
// keeps its own camera orbit and the same model source used by the inspector.
export function lotPortraits(camera,sites,inspectBuilt){
  const previews=new Map(),direction=new Vector3();
  let renderer;
  function release(canvas,entry){
    entry.portrait.dispose();entry.studio.dispose();entry.release?.();previews.delete(canvas);
  }
  return {
    draw(canvases){
      for(const [canvas,entry] of previews)if(!canvases.includes(canvas))release(canvas,entry);
      for(const canvas of canvases){
        const step=Number(canvas.dataset.step);
        if(sites.get(step))continue;
        let entry=previews.get(canvas);
        if(!entry){
          const attach=(_,subject,options={})=>{
            if(!subject){options.dispose?.();return;}
            const portrait=livePortrait(subject,options.readFrame);
            if(!portrait.group.children.length){portrait.dispose();options.dispose?.();return;}
            renderer??=portraitRenderer(document.createElement('canvas'));
            const studio=portraitStudio(canvas,renderer);
            studio.stage.add(portrait.group);
            entry={portrait,studio,release:options.dispose,first:true};previews.set(canvas,entry);
          };
          inspectBuilt(step,attach);
        }
        if(!entry)continue;
        const bounds=entry.portrait.update();
        if(entry.first&&!bounds.isEmpty()){
          entry.studio.reset(camera.getWorldDirection(direction).negate(),entry.portrait);
          entry.first=false;
        }
        entry.studio.draw(bounds,entry.portrait);
      }
    },
    dispose(){
      for(const [canvas,entry] of previews)release(canvas,entry);
      renderer?.dispose();renderer?.forceContextLoss();
    }
  };
}
