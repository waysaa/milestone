// The valley uses metre-scale noise so the plant boundary, cinder and grass
// patches continue across the terrain without a periodic texture silhouette.
// Uses smooth vertex-interpolated normals (never screen-space dFdx/dFdy) to avoid slope shimmer.
const BIOMES=[
  {swardA:[.085,.142,.068],swardB:[.178,.232,.108],rockA:[.145,.142,.122],rockB:[.258,.238,.196]}, // Emerald Yorkshire Dales
  {swardA:[.102,.138,.064],swardB:[.212,.224,.106],rockA:[.152,.136,.114],rockB:[.272,.232,.182]}, // Golden Meadow Ruhr Valley
  {swardA:[.094,.148,.076],swardB:[.195,.244,.124],rockA:[.172,.166,.142],rockB:[.288,.268,.224]}, // Sunlit Limestone Loire
  {swardA:[.072,.132,.074],swardB:[.152,.215,.118],rockA:[.128,.135,.132],rockB:[.228,.232,.218]}, // Scottish Clyde Firth
  {swardA:[.108,.145,.072],swardB:[.218,.238,.118],rockA:[.168,.154,.126],rockB:[.285,.252,.198]}, // Warm Cotswold Hills
  {swardA:[.096,.132,.068],swardB:[.192,.218,.112],rockA:[.164,.132,.110],rockB:[.276,.222,.176]}, // Copper-Earth Pennine Gorge
];

export function groundSurface(material,works,biomeIndex=0) {
  const ridge=material.name==='ridge';
  if(!ridge && material.name!=='valley')return;
  const b=BIOMES[biomeIndex%BIOMES.length];
  const vec=v=>`vec3(${v.join(',')})`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.worksBuilt=works;
    const vertexSurvey=ridge?'':'attribute vec2 valleySurvey; varying vec2 surveyedAt;';
    shader.vertexShader=vertexSurvey+'varying vec3 groundAt;varying vec3 groundNorm;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ngroundAt=position;groundNorm=normalize(normal);'+(ridge?'':'surveyedAt=valleySurvey;'));
    shader.fragmentShader=`${ridge?'':'varying vec2 surveyedAt;'} uniform float worksBuilt;varying vec3 groundAt;varying vec3 groundNorm;
      float districtSoil(vec2 p,vec2 center,vec2 extent,float noise){return 1.-smoothstep(.65,1.12,length((p-center)/extent)+(noise-.5)*.30);}
      float soilHash(vec2 p){return fract(sin(dot(p,vec2(57.31,113.17)))*43758.55);}
      float soilNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(soilHash(i),soilHash(i+vec2(1,0)),f.x),mix(soilHash(i+vec2(0,1)),soilHash(i+1.),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=groundAt.xz;float n=soilNoise(p*.073)*.63+soilNoise(p*.34)*.28+soilNoise(p*1.7)*.09;
        float fine=soilNoise(p*3.3);float grit=dot(diffuseColor.rgb,vec3(.24,.58,.18));
        ${ridge
          ? `vec3 terrain=mix(${vec(b.swardA)},${vec(b.swardB)},n);`
          : `vec2 map=surveyedAt;float outer=max(-map.y-27.,map.y-38.);outer=max(outer,(abs(map.x)-89.)*.65);
             float grass=smoothstep(-1.,11.,outer+(n-.52)*15.);
             vec3 dry=mix(vec3(.138,.124,.098),vec3(.248,.224,.182),n);
             vec3 sward=mix(${vec(b.swardA)},${vec(b.swardB)},n);
             float bend=smoothstep(32.,134.,map.y),bank=abs(map.x-(48.+43.*bend));
             float wetland=(1.-smoothstep(10.,26.,bank+(n-.5)*5.))*smoothstep(60.,110.,abs(map.y));
             sward=mix(sward,mix(vec3(.12,.142,.082),vec3(.24,.235,.142),n),wetland*.75);
             float slope=clamp(1.-abs(normalize(groundNorm).y),0.,1.);
             sward=mix(sward,mix(${vec(b.rockA)},${vec(b.rockB)},n),smoothstep(.04,.22,slope)*smoothstep(4.,20.,groundAt.y));
             vec3 terrain=mix(dry,sward,grass);
             float yard=1.-smoothstep(-4.,14.,abs(map.y+15.)-8.);
             terrain=mix(terrain,vec3(.11,.108,.10),yard*(.08+.30*n)*(1.-smoothstep(85.,110.,abs(map.x))));
             float works=max(districtSoil(map,vec2(-293.,75.),vec2(46.,38.),n),districtSoil(map,vec2(244.,98.),vec2(51.,38.),n));
             works=max(works,districtSoil(map,vec2(81.,-128.),vec2(33.,47.),n));
             terrain=mix(terrain,mix(vec3(.095,.092,.084),vec3(.22,.198,.154),n),works*(.68+.12*fine));
             float streets=max(districtSoil(map,vec2(-141.,149.),vec2(48.,32.),n),districtSoil(map,vec2(-97.,-158.),vec2(49.,33.),n));
             terrain=mix(terrain,dry,streets*(.50+.15*fine));
             float wear=(1.-smoothstep(.15,.54,abs(abs(map.y+26.3)-.73+(n-.52)*.61)))*.25*(1.-smoothstep(85.,110.,abs(p.x)));
             terrain=mix(sward,terrain*(1.-wear),worksBuilt);`}
        diffuseColor.rgb=terrain*(.76+grit*1.12+fine*.12);`);
  };
  material.customProgramCacheKey=()=>`${ridge?'greywick-ridge':'greywick-ground'}-b${biomeIndex%BIOMES.length}`;
}
