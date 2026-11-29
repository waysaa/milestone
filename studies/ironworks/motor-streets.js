// Public routes share the through streets. Delivery rounds also use the
// narrower street behind the worker terraces to return to their starting point.
export const terraceWays=[
  ['southfork','westTerrace',[-98,-48],[-98,-72.8]],
  ['westTerrace','eastTerrace',[-98,-72.8],[30,-72.8]],
  ['eastTerrace','millCorner',[30,-72.8],[30,-48]]
];
const terrace=['southfork','post','station','millCorner','eastTerrace','westTerrace','southfork'];
const port=['southfork','post','station','millCorner','bridge','junction','dock','south','southfork'];
const foundry=['westend','fork','west','works','north','homes','pit','south','southfork','westend'];
const power=['east','mill','eastfork','power','east'];
const pit=['pit','fork','west','works','north','homes','pit'];
export const motorRounds=[
  {via:port,stops:['station','bridge','dock','south'],keys:['bus']},
  {via:port,stops:['post','bridge'],keys:['mail_van']},
  {via:terrace,stops:['post','station','eastTerrace','westTerrace'],keys:['taxi','delivery','baker_van']},
  {via:foundry,stops:['works','homes','pit','south'],keys:['tourer','beer_lorry']},
  {via:power,stops:['power','mill','east'],keys:['oil_lorry','steel_lorry']},
  {via:pit,stops:['homes','pit','works'],keys:['coupe','coal_lorry']}
];

export function centralStreets(survey,project){
  const edges=[];
  function segment(a,b,start,end,main){
    const n=Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/3);
    const raw=Array.from({length:n+1},(_,i)=>start.map((v,j)=>v+(end[j]-v)*i/n));
    edges.push({a,b,raw,points:raw.map(p=>project(...p)),main,lane:main?2.9:1.06});
  }
  for(const edge of survey){
    const cut=edge.a==='southfork'&&edge.b==='station'?['post',-43]:
      edge.a==='station'&&edge.b==='bridge'?['millCorner',30]:null;
    if(!cut){edges.push(edge);continue;}
    const raw=edge.raw??edge.points,mid=[cut[1],-48];
    segment(edge.a,cut[0],raw[0],mid,true);segment(cut[0],edge.b,mid,raw.at(-1),true);
  }
  for(const [a,b,start,end] of terraceWays)segment(a,b,start,end,false);
  return edges;
}
