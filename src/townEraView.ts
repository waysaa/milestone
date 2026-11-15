import type {TownSnapshot} from './townCore.ts';
import type {World} from './world.ts';

/** Era views never change the canonical active snapshot or award construction. */
export const townEraName=(era?:string)=>era==='medieval'?'中世纪时代':'远古时代';
export function eraViewSnapshot(snapshot:TownSnapshot|undefined,archiveEpoch?:string):TownSnapshot|undefined{
 if(!snapshot)return;
 const archive=archiveEpoch?snapshot.archives?.find(era=>era.epoch===archiveEpoch):undefined;
 const view=archive??snapshot;
 // Old credits remain in canonical state for provenance. A task list belongs to
 // the world on screen, and an archived started row must not look live forever.
 return archive?{...view,tasks:view.tasks.filter(task=>task.status==='completed'),sessions:[]}:view;
}
export function archiveWorldForView(snapshot:TownSnapshot|undefined,archiveEpoch?:string):World|undefined{
 const archive=archiveEpoch?snapshot?.archives?.find(era=>era.epoch===archiveEpoch):undefined;
 // Runtime reads/mutates environment time. Never hand it the persisted archive.
 return archive?structuredClone(archive.world):undefined;
}
