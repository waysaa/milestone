/** Counts are screen-area densities so zoom cannot turn a storm into drizzle. */
export function precipitationProfile(rain:number){const n=Math.max(0,Math.min(1,rain));return{density:Math.round(1050*n**2.5),speed:145+175*n,length:3+11*n,opacity:.16+.24*n};}
// The source converges above the page: the visible fan already has a little
// width at the top edge and keeps spreading down both sides of the village.
export function sunFanWidth(depth:number){return .15+Math.max(0,depth)*.5;}
export function sunFanCenter(phase:number,depth:number){return .13+phase*.6+(.28-phase*.3)*depth;}
