import type {WorldElement} from './world.ts';
export const BUILDING_PALETTES=[
 {name:'hide',roof:[218,211,187],wall:[161,135,106]},
 {name:'bark',roof:[170,102,83],wall:[170,145,113]},
 {name:'reed',roof:[135,155,105],wall:[181,165,116]},
 {name:'stone',roof:[132,151,158],wall:[162,171,164]},
 {name:'ochre',roof:[190,163,102],wall:[181,133,94]},
 {name:'moss',roof:[107,143,118],wall:[164,149,127]},
] as const;
export function buildingPalette(e:WorldElement){if(e.landmark)return e.landmark==='council'?0:e.landmark==='granary'?3:5;if(e.kind==='shelter')return(e.homeStyle??e.variant+e.model*3)%6;if(['kilnHut','pottery','brickDryingHut','daubHut'].includes(e.kind))return 4;if(['healingHut','salveHut','loomHut','dyeWorkshop'].includes(e.kind))return 5;if(['granary','grainMill','doughHut','brewingHut'].includes(e.kind))return 2;return(e.variant+e.model)%6;}
/** Material-region color transform, preserving source contour, alpha and shading. */
export function materialColor(r:number,g:number,b:number,y:number,palette:number){const light=(r*.26+g*.58+b*.16)/255;if(light<.16||r<g*.98||g<b*1.06||r-g>92)return[r,g,b];const p=BUILDING_PALETTES[palette],color=y<.61?p.roof:p.wall,mix=y<.61?.68:.4,shade=Math.max(.24,Math.min(1.2,light/.59));return[r+(color[0]*shade-r)*mix,g+(color[1]*shade-g)*mix,b+(color[2]*shade-b)*mix].map(n=>Math.max(0,Math.min(255,Math.round(n))));}
