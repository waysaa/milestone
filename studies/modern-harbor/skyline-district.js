import {surveyFrontage} from './borough-streets.js';

export const signatureTowers={
  gulfSail:'白帆中庭酒店',skyPark:'空中花园三塔',bambooCrown:'竹节云冠大厦',skyWindow:'天窗金融中心',
  silverTwins:'银冠双塔',pyramidSpire:'三翼阶尖塔',terraceFalls:'层瀑公寓',crossedGate:'悬臂之门',
};

export const regionalTowers={
  nordicDiagrid:'北欧木构斜交塔',nordicSlopedCrown:'极光斜顶玻璃塔',nordicFjordFin:'峡湾木肋观海塔',nordicCopperStep:'铜顶阶梯北欧大厦',
  medStoneArcadeTower:'白石拱廊高塔',medTerracottaCrown:'陶瓦冠顶海湾大厦',medLouverPrism:'暖石遮阳百叶塔',medBellSpireTower:'地中海钟冠白塔',
  jpMetabolistCapsules:'代谢派叠盒塔楼',jpCedarMonolith:'杉木格栅清水混塔',jpEngawaPagoda:'现代深檐叠层塔',jpSplitAtrium:'中庭裂谷双翼塔',
  bioForestSpire:'垂直森林生态塔',bioGreenBridgeTwins:'空中绿桥双子塔',bioWindFunnel:'生态风洞花园塔',bioHangingTerraces:'悬吊雨林梯田大厦',
  decoChryslerSpire:'装饰艺术银冠尖塔',decoBrassSetback:'红砖铜肋收分大厦',decoStreamlineTower:'流线圆角奶油高塔',decoClockPylon:'装饰艺术钟冠方塔',
};

export const themeTowers={
  nordic:['nordicDiagrid','nordicSlopedCrown','nordicFjordFin','nordicCopperStep'],
  mediterranean:['medStoneArcadeTower','medTerracottaCrown','medLouverPrism','medBellSpireTower'],
  japanese:['jpMetabolistCapsules','jpCedarMonolith','jpEngawaPagoda','jpSplitAtrium'],
  biophilic:['bioForestSpire','bioGreenBridgeTwins','bioWindFunnel','bioHangingTerraces'],
  artdeco:['decoChryslerSpire','decoBrassSetback','decoStreamlineTower','decoClockPylon'],
};

// Divide the widest existing frontages along their street, keeping the same
// ward, street side, depth and access for both front doors.
export function enrichDistricts(lots,random,label,oldTowers){
  const count=Math.round(lots.length*.30);
  const eligible=lots.filter(l=>l.plot&&!l.fit&&l.block?.ward&&!l.milestone&&!l.block.gathering);
  const candidates=eligible.map(l=>({lot:l,score:l.plot.width*(.82+.30*random())}));
  candidates.sort((a,b)=>b.score-a.score);
  if(candidates.length<count)throw Error('Insufficient residential frontages');
  const additions=[];
  const choices={town:['galleryFlats','rowHouses','midrise','retail'],villas:['poolVilla','patioVilla','hipVilla','butterflyVilla'],village:['orchardCottage','longhouse','gablePair','barnHome']};
  for(const {lot} of candidates){
    if(additions.length===count)break;
    const block=lot.block,alongX=lot.front%2===0,width=alongX?lot.w:lot.d,share=.46+.08*random();
    const span=alongX?'w':'d',axis=alongX?'dx':'dz';
    function part(start,end){
      const shift=(start+end-width)/2;
      const sub={...lot,[span]:end-start-.12,[axis]:lot[axis]+shift};
      sub.plot=surveyFrontage(block,sub);
      return sub;
    }
    const first=part(0,width*share),second=part(width*share,width);
    if([first,second].some(l=>Math.min(l.plot.width,l.plot.depth)<6))continue;
    if(block.towerSides&&[first,second].some(l=>block.towerSides.some(i=>l.front===i&&!l.onLane||
      [l.dz/block.d,l.dx/block.w,-l.dz/block.d,-l.dx/block.w][i]>.08)!==lot.towerFrontage))continue;
    Object.assign(lot,first);
    const pool=block.towerSides&&!lot.towerFrontage?['gablePair','rowHouses']:choices[block.ward];
    const kind=pool[Math.floor(random()*pool.length)],variant=Math.floor(random()*32);
    additions.push({...second,id:lot.id+'-court',design:undefined,kind,variant,name:label(kind,variant)});
  }
  if(additions.length!==count)throw Error('Insufficient usable residential frontages');
  diversifySkyline(lots,random,oldTowers);
  lots.splice(lots.length-1,0,...additions);
}

export function diversifySkyline(lots,random,oldTowers,coastalTheme=null,version=5){
  // Retain the 8 signature landmarks once each, then mix downtown towers across
  // all architectural families (with gentle coastal flavor) in v6, or single-theme in v5.
  const seen=new Set(),pool=Object.keys(signatureTowers),duplicates=[];
  const allTowers=lots.filter(l=>Object.hasOwn(oldTowers,l.kind));
  for(const lot of allTowers){
    if(seen.has(lot.kind))duplicates.push(lot);
    seen.add(lot.kind);
  }
  for(let i=pool.length-1;i>1;i--){const j=1+Math.floor(random()*i);[pool[i],pool[j]]=[pool[j],pool[i]];}
  const signed=new Set();
  duplicates.slice(0,pool.length).forEach((l,i)=>{l.design=pool[i];l.name=signatureTowers[l.design];l.constructionKind='landmark';signed.add(l);});
  const localPool=coastalTheme&&themeTowers[coastalTheme];
  if(version>=6){
    const mixed=Object.keys(regionalTowers);
    for(let i=mixed.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[mixed[i],mixed[j]]=[mixed[j],mixed[i]];}
    let idx=0;
    for(const l of allTowers){
      if(signed.has(l))continue;
      const t=localPool&&random()<.26?localPool[idx%localPool.length]:mixed[idx%mixed.length];
      idx++;
      l.design=t;l.name=regionalTowers[t];
    }
  }else if(localPool){
    let idx=0;
    for(const l of allTowers){
      if(signed.has(l))continue;
      const t=localPool[idx++%localPool.length];
      l.design=t;l.name=regionalTowers[t];
    }
  }
}
