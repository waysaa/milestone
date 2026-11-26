// The valley uses metre-scale noise so the plant boundary, cinder and grass
// patches continue across the terrain without a periodic texture silhouette.
export function groundSurface(material,works) {
  const ridge=material.name==='ridge';
  if(!ridge && material.name!=='valley')return;
  material.onBeforeCompile=shader=>{
    shader.uniforms.worksBuilt=works;
    const vertexSurvey=ridge?'':'attribute vec2 valleySurvey; varying vec2 surveyedAt;';
    shader.vertexShader=vertexSurvey+'varying vec3 groundAt;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ngroundAt=position;'+(ridge?'':'surveyedAt=valleySurvey;'));
    shader.fragmentShader=`${ridge?'':'varying vec2 surveyedAt;'} uniform float worksBuilt;varying vec3 groundAt;
      float districtSoil(vec2 p,vec2 center,vec2 extent,float noise){return 1.-smoothstep(.65,1.12,length((p-center)/extent)+(noise-.5)*.30);}
      float soilHash(vec2 p){return fract(sin(dot(p,vec2(57.31,113.17)))*43758.55);}
      float soilNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(soilHash(i),soilHash(i+vec2(1,0)),f.x),mix(soilHash(i+vec2(0,1)),soilHash(i+1.),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=groundAt.xz;float n=soilNoise(p*.073)*.63+soilNoise(p*.34)*.28+soilNoise(p*1.7)*.09;
        float fine=soilNoise(p*3.3);float grit=dot(diffuseColor.rgb,vec3(.24,.58,.18));
        ${ridge
          ? 'vec3 terrain=mix(vec3(.086,.106,.068),vec3(.163,.181,.113),n);'
          : `vec2 map=surveyedAt;float outer=max(-map.y-27.,map.y-38.);outer=max(outer,(abs(map.x)-89.)*.65);
             float grass=smoothstep(-1.,11.,outer+(n-.52)*15.);
             vec3 dry=mix(vec3(.112,.093,.072),vec3(.224,.198,.154),n);
             vec3 sward=mix(vec3(.083,.097,.064),vec3(.165,.177,.102),n);
             float bend=smoothstep(32.,134.,map.y),bank=abs(map.x-(48.+43.*bend));
             float wetland=(1.-smoothstep(10.,26.,bank+(n-.5)*5.))*smoothstep(60.,110.,abs(map.y));
             sward=mix(sward,mix(vec3(.11,.115,.065),vec3(.24,.215,.127),n),wetland*.8);
             float slope=length(vec2(dFdx(groundAt.y),dFdy(groundAt.y)))/max(.001,length(dFdx(groundAt.xz))+length(dFdy(groundAt.xz)));
             sward=mix(sward,mix(vec3(.108,.116,.10),vec3(.235,.212,.166),n),smoothstep(.11,.35,slope)*smoothstep(5.,21.,groundAt.y));
             vec3 terrain=mix(dry,sward,grass);
             float yard=1.-smoothstep(-4.,16.,abs(map.y+15.)-9.);
             terrain=mix(terrain,vec3(.08,.08,.076),yard*(.12+.5*n)*(1.-smoothstep(85.,110.,abs(map.x))));
             float works=max(districtSoil(map,vec2(-293.,75.),vec2(46.,38.),n),districtSoil(map,vec2(244.,98.),vec2(51.,38.),n));
             works=max(works,districtSoil(map,vec2(81.,-128.),vec2(33.,47.),n));
             terrain=mix(terrain,mix(vec3(.072,.071,.065),vec3(.20,.179,.136),n),works*(.79+.14*fine));
             float streets=max(districtSoil(map,vec2(-141.,149.),vec2(48.,32.),n),districtSoil(map,vec2(-97.,-158.),vec2(49.,33.),n));
             terrain=mix(terrain,dry,streets*(.55+.16*fine));
             float wear=(1.-smoothstep(.15,.54,abs(abs(map.y+26.3)-.73+(n-.52)*.61)))*.35*(1.-smoothstep(85.,110.,abs(p.x)));
             terrain=mix(sward,terrain*(1.-wear),worksBuilt);`}
        diffuseColor.rgb=terrain*(.74+grit*1.18+fine*.14);`);
  };
  material.customProgramCacheKey=()=>ridge?'greywick-ridge':'greywick-ground';
}
