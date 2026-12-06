// Survey metres along the valley. The lock, station and bridge landings share
// their engineered reach. Beyond them each basin has its own banks and relief.
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
export const originalChannel=y=>48+43*smooth((y-32)/102);

// Offset from the lock axis and bank half-width at successive survey stations.
const basins=[
  {name:'峡谷曲流',north:[[-29,13],[-94,16],[-50,13],[58,19],[87,15]],south:[[41,17],[-59,16],[-94,14]],ridge:79},
  {name:'双湖河湾',north:[[20,32],[53,70],[10,57],[-36,19],[16,44]],south:[[-16,43],[-36,60],[8,19]],ridge:21},
  {name:'分汊洲河',north:[[-8,33],[-38,63],[-62,60],[-53,25],[-18,18]],south:[[24,28],[64,34],[72,23]],ridge:38},
  {name:'潮汐河口',north:[[38,16],[72,22],[93,17],[75,15],[38,18]],south:[[-23,47],[-32,83],[-65,114]],ridge:29},
  {name:'蛇曲河谷',north:[[48,16],[86,17],[4,20],[-81,17],[-49,19]],south:[[-44,20],[58,19],[97,17]],ridge:57},
  {name:'辫流浅滩',north:[[-27,24],[-64,31],[-88,27],[-51,23],[-4,19]],south:[[22,47],[65,74],[22,63]],ridge:31}
];
function sample(rows,y){
  let i=1;while(i<rows.length-1&&y>rows[i][0])i++;
  const [a,x,w]=rows[i-1],[b,xx,ww]=rows[i],t=smooth((y-a)/(b-a));
  return [x+(xx-x)*t,w+(ww-w)*t];
}
export function surveyRiver(family,random,enhanced=false){
  const basin=basins[family],phase=random()*Math.PI*2,scale=.85+random()*.3;
  const upper=86,lower=179;
  function stations(start,distances,values){
    return [[start,0,9.7],...values.map(([x,w],i)=>[
      distances[i]+(random()-.5)*20,(x+(random()-.5)*24)*scale,Math.max(11,w*(.88+.24*random()))
    ])];
  }
  const north=stations(upper,[130,183,247,321,435],basin.north);
  const south=stations(lower,[230,310,438],basin.south);
  const samples=Array.from({length:901},(_,i)=>{
    const y=i-450;
    return y>upper?sample(north,y):y< -lower?sample(south,-y):[0,9.7];
  });
  function surveyRow(y){
    const idx=Math.max(0,Math.min(900,y+450)),i=Math.floor(idx),a=samples[i],b=samples[Math.min(900,i+1)],t=idx-i;
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }
  function displace(x,y){
    if(y>=-lower&&y<=upper)return 0;
    const d=x-originalChannel(y),distance=Math.abs(d);
    if(distance>=340)return 0;
    const [bend,width]=surveyRow(y),inChannel=Math.max(-1,Math.min(1,d/9.7));
    // The dry banks translate with their quays. Fade on the far terraces,
    // keeping a positive transverse scale between the valley and both mills.
    return (bend+(width-9.7)*inChannel)*(1-smooth((distance-18)/322));
  }
  function relief(x,y){
    const d=Math.abs(x-originalChannel(y));
    const shoulder=smooth((d-22)/92);
    const crest=.55+.25*Math.sin(x*.017+phase)+.2*Math.cos(.027*y-.009*x+phase);
    const uphill=smooth((Math.abs(y)-235)/95);
    let h=uphill*shoulder*basin.ridge*crest;
    if(enhanced){
      // Flanking east/west valley hillsides well clear of all yards & tracks (|x| > 405),
      // plus richer northern/outer valley ridges so hills cast authentic sunlight shadows.
      const flank=smooth((Math.abs(x)-405)/105)*smooth((d-40)/85);
      const ridgeH=Math.max(36,basin.ridge*1.12);
      const flankCrest=.52+.28*Math.sin(y*.014+phase*1.3)+.20*Math.cos(x*.019-y*.011+phase);
      h=Math.max(h,flank*ridgeH*.78*flankCrest);
      if(uphill>0)h=Math.max(h,uphill*shoulder*ridgeH*crest);
    }
    return h;
  }
  // Islands occupy only the widened natural reaches, clear of every bridge
  // and the working barges in the lower canal.
  const islands=family===2?[[155,273,.08,.46]]:family===5?[[-336,-212,-.29,.27],[-375,-255,.39,.23]]:[];
  function islandRows([from,to,across,radius]){
    const offset=(random()-.5)*13,start=from+offset,end=to+offset+(random()-.5)*19;
    const phi=random()*Math.PI*2,crest=2.5+random()*1.3,swale=.31+random()*.34;
    return Array.from({length:97},(_,i)=>{
      const t=i/96,y=start+(end-start)*t,center=originalChannel(y);
      const belly=Math.max(0,Math.sin(Math.PI*t)),bend=.062*Math.sin(t*7+phi)+.035*Math.sin(t*14+phase);
      const notch=Math.exp(-((t-swale)**2)/.0045);
      const width=radius*belly**(.58+.52*t)*(.93+.13*Math.sin(t*11+phi)-.32*notch);
      return {y,x:center+9.7*(across+bend+.04*notch),radius:9.7*width,
        height:crest*belly**.65*(.77+.19*Math.sin(8*t+phi)+.11*Math.cos(14*t)),
        crest:.25*Math.sin(phi+5*t),phase:phi};
    });
  }
  return {name:basin.name,displace,relief,islands:islands.map(islandRows)};
}
