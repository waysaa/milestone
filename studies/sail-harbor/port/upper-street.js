import {hash,shuffled} from '../../../src/random.ts';

// The third terrace belongs to the quay below. Leave its walking and cart
// aisle clear between the surveyed workstations and their handling gear.
const workstations=[
  [['stocks','船肋胎架'],['spar','桅木支床'],['saw','船板架锯棚']],
  [['scale','关税吊盘秤'],['cooper','酒桶修整棚'],['press','打包装压床']],
  [['instrument','校星铜仪'],['charts','海图绘制台'],['signal','领航信旗架']],
  [['cistern','船用淡水柜'],['oven','船饼烘炉'],['provisioning','远航给养棚']],
  [['ropewalk','长索捻制床'],['tenter','帆布缝补架'],['vats','船帆染缸']],
  [['chainstore','舰队锚链棚'],['oilstore','巡港灯油柜'],['beacon','校灯石台']]
];
export function upperStreetBuildings(items,wards,seed,trade){
  const facilities=[];
  const exports=shuffled((trade?.tools??[0,1]).flatMap(i=>workstations[i]),hash(seed+':export stations'));
  for(const [w,ward] of wards.entries()){
    const angle=ward[4]*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const floor=items.find(r=>r.ward===w&&r.plan&&r.slot===5).position[1];
    const local=shuffled(workstations[w],hash('waterfront terraces/'+seed+'/'+w));
    // Two trades belong to this district. Each port-wide export job occupies one terrace.
    const shipment=exports[w];
    const selection=[...local.filter(job=>job!==shipment).slice(0,2),shipment];
    for(const [k,[tradeModel,name]] of selection.entries()){
      const u=(k-1)*10.5,v=27.85;
      facilities.push({id:201+facilities.length,tradeModel,name,ward:w,slot:10+k,group:'沿岸工位',
        position:[ward[2]+u*c-v*s,floor,-ward[3]-u*s-v*c],size:[6.3,5.9,3.8],
        heading:ward[4],frontage:[u,v],detail:ward[0]+'岸上的'+name});
    }
  }
  return facilities;
}
