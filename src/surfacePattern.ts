import {rasterCanvas} from './rasterCanvas';
/** Reflect the authored surface at every join, keeping identical edge pixels.
 * No source PNG pixels are changed and a cached tile needs only four draws. */
export function seamlessSurfaceTile(tile:HTMLCanvasElement){
 const surface=rasterCanvas(),w=tile.width,h=tile.height;
 surface.width=w*2;surface.height=h*2;const context=surface.getContext('2d',{willReadFrequently:true})!;context.imageSmoothingEnabled=false;
 for(const x of [0,1])for(const y of [0,1]){context.save();context.translate(x?w*2:0,y?h*2:0);context.scale(x?-1:1,y?-1:1);context.drawImage(tile,0,0);context.restore();}
 return surface;
}
