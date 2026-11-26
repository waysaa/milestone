// Survey the dry land before selecting city blocks. The two deep fingers of the
// working bay retain a sheltered ferry crossing and a separate freight approach.
export const coastNames=['大陆曲岸','大陆与近海小岛','环海大岛'];
const tau=2*Math.PI;
function shoreline(points,width){
  const line=[];
  for(let i=0;i<points.length;i++){
    const a=points[(i+points.length-1)%points.length],b=points[i],c=points[(i+1)%points.length];
    const inset=p=>Math.min(.28,18/Math.hypot(p[0]-b[0],p[1]-b[1]));
    const enter=inset(a),leave=inset(c);
    for(let k=0;k<=5;k++){
      const t=k/5,s=1-t;
      line.push({x:b[0]+s*s*enter*(a[0]-b[0])+t*t*leave*(c[0]-b[0]),
        z:b[1]+s*s*enter*(a[1]-b[1])+t*t*leave*(c[1]-b[1])});
    }
  }
  return line.map((p,i)=>{
    const a=line[(i+line.length-1)%line.length],b=line[(i+1)%line.length];
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    return {...p,nx:(b.z-a.z)/length,nz:(a.x-b.x)/length,width:width*(.83+.17*Math.cos(p.x/75+p.z/54))};
  });
}
export function contains(loop,x,z){
  let yes=false;
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const a=loop[i],b=loop[j];
    if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)yes=!yes;
  }
  return yes;
}
export function surveySeaboard(family,random){
  const phase=random()*tau,amplitude=40+random()*65,slope=(random()-.5)*.48;
  const north=x=>-535+slope*x+amplitude*Math.sin(x/155+phase)+36*Math.sin(x/84-phase);
  const west=-570-random()*80;
  const outer=family===2?[[540,249],[610,330],[634,421],[575,530],[400,594],[161,630],[-72,578],[-270,603],[-510,510],[west-66,365],[west-133,240]]:
    [[640,211],[970,147],[1900,270],[5600,110],[5700,5300],[-5500,5300],[-5600,-790],[-1250,-690],[-1070,-612],[-920,-575+35*Math.sin(phase)],[west-165,-523],[west-74,-515+28*Math.cos(phase)]];
  if(family===2){
    // Exposed island shores wear into alternating coves and headlands.
    // Keep their inland slope outside the airport and railway approaches.
    for(const p of outer){
      const wave=Math.sin(phase+p[0]/204+p[1]/193);
      p[0]+=38*wave;p[1]+=p[1]>490?45*Math.cos(phase+p[0]/174):16*wave;
    }
  }
  const northEdge=Array.from({length:13},(_,i)=>{const x=west+i*(255-west)/12;return [x,north(x)];});
  const westernCape=family===2?[[west-84,25],[west-27,-154],[west-69,-318]]:[];
  // The undeveloped western reach can vary independently of the ferry piers.
  // A long forked inlet, a tidal lagoon and a shallow island cove have
  // different banks even when seen from the same harbor approach.
  const westBay=[
    [[-218,16],[-256,36],[-292,37],[-319,23],[-357,16],[-379,25],[-354,45],[-319,59],[-336,79],[-379,85],[-413,74],[-444,85],[-448,107],[-429,123],[-397,124],[-373,140],[-325,151],[-282,158]],
    [[-214,21],[-241,42],[-283,48],[-309,65],[-328,92],[-330,120],[-313,141],[-283,149],[-259,145],[-246,156],[-218,161]],
    [[-204,25],[-219,50],[-243,64],[-258,81],[-260,105],[-248,126],[-228,133],[-214,150]],
  ][family].map(([x,z])=>[x+11*Math.sin(phase+x/79),z+8*Math.cos(phase+z/62+x/99)]);
  const points=[...northEdge,[280,-335],[241+random()*34,-242],[221,-168],[244,-147],[278,-128],[284,-101],[280,-64],[263,-27],[223,-24],[191,-33],[183,-68],[183,-104],[163,-123],[143,-107],[135,-69],[143,-30],[142,43],[134,76],[126,94],[88,102],[47,102],[13,109],[-28,102],[-76,104],[-116,95],[-137,76],[-148,38],[-154,-36],[-159,-90],[-183,-102],[-198,-75],[-202,-12],...westBay,[-192,166],[-142,154],[-115,140],[-76,138],[-39,144],[-6,138],[28,143],[64,140],[105,136],[134,147],[152,175],[165,208],[202,236],[247,224],[286,216],[345,229],[420,236],[503,221],...outer,...westernCape];
  const shores=[shoreline(points,family===1?6:family===2?10:4)],islets=[];
  if(family===1){
    const n=4+Math.floor(random()*4);
    for(let i=0;i<n;i++){
      const x=410+(i%3)*100+random()*25,z=-365+Math.floor(i/3)*144+random()*19;
      const rx=20+random()*24,rz=12+random()*21;
      const outline=Array.from({length:15},(_,j)=>{const a=j*tau/15,r=.85+random()*.3;return [x+rx*r*Math.cos(a),z+rz*r*Math.sin(a)];});
      const loop=shoreline(outline,4);shores.push(loop);islets.push({x,z,rx,rz,loop});
    }
  }
  return {shores,islets,north,phase,west};
}

// Each islet opens from its southern landing into the clear channel between
// island rows. Keep the passenger approach south of the container cranes.
export function islandPassage(s){
  const dock=[294,-62],lane=-365+Math.round((s.z+365)/144)*144+78;
  return [dock,[316,-59],[340,-48],[350,-38],[356,lane],[s.x+3,lane],[s.x+3,s.z+s.rz*1.32+3]];
}
