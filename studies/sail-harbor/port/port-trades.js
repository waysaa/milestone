import {hash,random} from '../../../src/random.ts';

// A berth's purpose determines its hull, and the trade determines what is
// handled ashore. Slots with a choreographed passenger or cargo transfer keep
// their original gangway and deck.
const trades=[
  {ships:[12,14,15,32,36,38,40,3,7],buildings:[41,42,43,44,46,49,50,82],tools:[0,4],store:['timberHall','桅木选材廊'],freight:'spars',stock:['sparStack','待运桅木束'],cargo:[ 'spar','桅木交收架']},
  {ships:[10,11,17,18,19,20,24,26,1,6],buildings:[51,52,53,54,55,56,57,58,59,60],tools:[1,2],store:['clothLoft','棉布验货楼'],freight:'bales',stock:['baleStack','绑扎出口布包'],cargo:['press','出口棉包装压床']},
  {ships:[16,19,21,23,28,34,35,37,5,9],buildings:[45,54,55,59,72,73,74,76,78,80],tools:[3,5],store:['victualVault','船粮拱窖'],freight:'casks',stock:['barrels','远航给养桶垛'],cargo:['provisioning','船队给养货棚']}
];
export function portTrade(seed,family){return trades[(family+hash(seed+':port trade')%trades.length)%trades.length];}
export function fitTrade(row,source,trade,rand,secondCopies){
  const vessel=!!row.hull;
  const ids=vessel?trade.ships:trade.buildings;
  if(vessel?[1,2,5,7,9,11,13,25,31,38,40].includes(row.id):!row.plan||row.slot<4)return;
  const pool=ids.map(id=>source[id-1]).filter(a=>a.id!==row.id&&!secondCopies.has(a.id)&&
    (vessel?a.group===row.group&&a.length<=row.length*1.01&&a.beam<=row.beam*1.02:
    a.size[0]<=row.size[0]*1.09&&a.size[2]<=row.size[2]*1.10));
  if(!pool.length)return;
  const model=pool[Math.floor(rand()*pool.length)];
  secondCopies.add(model.id);
  row.appearance=model.id;
  for(const k of (vessel?['hull','rig','fit','masts','crew','length','beam','name','size']:['plan','fit','name','size']))row[k]=model[k];
}
export const tradeDraw=seed=>random(hash(seed+':shipwright'));
