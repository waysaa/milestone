import {stripSections,subtractPaving} from '../../creek-hamlet/source/paved-strip.js';

export function approachSections(key,path){
  const halfWidth={fleetQuay:2.625,exchangeQuay:1.86,slipQuay:1.34,supplyQuay:1.04}[key];
  return stripSections(path,halfWidth);
}

// Keep the portion of a trestle face outside the rectangular stone apron.
// A cape can put the last several spans (or the entire approach) inside it.
const apron=[[-14,0,-3.5],[14,0,-3.5],[14,0,8],[-14,0,8]];
export const outsideApron=face=>subtractPaving(face,apron);
