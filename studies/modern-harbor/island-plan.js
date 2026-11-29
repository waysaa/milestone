import * as T from 'three';

export const avenues=[-116,-82,-48,-15,19,53,88,121];
export const streets=[-91,-62,-34,0,32,64,88];
export const portAvenues=[202,229,257];
export const portStreets=[-113,-91,-62,-37];
// Measure developed land inside the outer streets, including the industrial grid.
const gridArea=(xs,zs)=>(xs.at(-1)-xs[0])*(zs.at(-1)-zs[0]);
export const originalGridArea=gridArea(avenues,streets)+gridArea(portAvenues,portStreets);
export const southStreets=[152,184,218,252,284,316,152+originalGridArea/(avenues.at(-1)-avenues[0])];
export const causeways=[-82,88];
export const southBlocks=avenues.slice(1).flatMap((right,i)=>southStreets.slice(1).map((bottom,j)=>({
  i,j,x:(avenues[i]+right)/2,z:(southStreets[j]+bottom)/2,w:right-avenues[i],d:bottom-southStreets[j]
})));
export const boulevard=-62;
export const railZ=-55.8;
export const lakeBlock=(x,z)=>x>-48&&x<53&&z>-34&&z<0;

// The same surveyed curves form the grassy interior, sand slope, and shallow-water chart.
function island(points,beach,mainland=false){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
  const coast=mainland?curve.getPoints(points.length*12):curve.getSpacedPoints(180);
  coast.pop();
  return coast.map((p,i)=>{
    const t=i/coast.length,tangent=coast[(i+1)%coast.length].clone().sub(coast[(i+coast.length-1)%coast.length]).normalize();
    const width=beach*(1+.22*Math.sin(t*2*Math.PI*3+.6)+.13*Math.cos(t*2*Math.PI*5));
    return {x:p.x,z:p.z,nx:tangent.z,nz:-tangent.x,width};
  });
}
function cityShores(outline){return [
  outline([[-138,-42],[-130,-87],[-109,-105],[-53,-113],[-11,-124],[35,-116],[88,-111],[124,-98],[135,-66],[143,-27],[139,21],[141,52],[126,92],[87,103],[45,101],[13,109],[-28,102],[-61,104],[-100,98],[-126,91],[-137,55],[-142,17]],9.5),
  outline([[187,-104],[196,-122],[232,-137],[278,-122],[285,-87],[277,-52],[263,-27],[222,-24],[191,-33],[184,-58]],6.5),
  outline([[-355,-154],[-311,-169],[-266,-151],[-240,-119],[-217,-100],[-207,-67],[-225,-43],[-254,-49],[-275,-83],[-329,-92]],8),
  outline([[-159,-176],[-139,-193],[-106,-208],[-79,-204],[-88,-191],[-123,-177]],4.5),
  outline([[15,-256],[57,-273],[98,-264],[110,-249],[72,-239],[39,-243]],6),
  outline([[300,55],[331,40],[354,50],[349,79],[314,91],[296,78]],6),
  outline([[-7000,80],[-2600,128],[-1420,150],[-845,174],[-570,196],[-391,226],[-300,251],[-245,270],[-197,289],[-167,274],[-155,246],[-150,218],[-138,189],[-134,158],[-115,140],[-76,138],[-39,144],[-6,138],[28,143],[64,140],[105,136],[133,146],[151,171],[160,199],[179,224],[204,236],[246,224],[286,216],[341,229],[413,235],[471,223],[594,243],[842,244],[1530,184],[2480,180],[7500,165],[7600,7500],[-7400,7500]],6.8,true)
];}
export const islands=cityShores(island);

export function coastPoint(p,offset){return [p.x+p.nx*offset,p.z+p.nz*offset];}

// Keep navigable channels, surveyed bridgeheads and the working quay fixed.
// Free shores can extend into a peninsula, a chain of islets or a wide outer bay.
export function submergedStreet(inlet,x,z,xx,zz){
  if(!inlet||Math.min(z,zz)!==streets[0])return false;
  if(z===zz)return Math.min(x,xx)>=inlet.left&&Math.max(x,xx)<=inlet.right;
  return x>inlet.left&&x<inlet.right;
}
export function surveyCoast(family,random,inlet){
  let index=0;
  const phase=random()*Math.PI*2,reach=38+random()*30;
  const loops=cityShores((points,width,mainland)=>{
    const n=index++;
    const coast=points.map(([x,z])=>{
      if(n===0){
        const north=Math.max(0,Math.min(1,(-z-87)/22));
        const headland=family===0?Math.exp(-((x+50)**2)/3900):family===1?Math.exp(-((x-80)**2)/900):.12;
        return [x,z-north*reach*(headland+.09*(1+Math.cos(phase+x/32)))];
      }
      if(n===2 && x< -266)return [x-(family===2?58:18),z+(family===2?36:-16)*Math.sin(x/83+phase)];
      if(n===3||n===4||n===5){
        const cx=[-116,60,325][n-3],cz=[-190,-255,65][n-3],scale=[.78,1.18,1.48][family];
        return [cx+(x-cx)*scale+Math.cos(phase+n)*24,cz+(z-cz)*scale+Math.sin(phase+n)*13];
      }
      return [x,z];
    });
    if(n===0&&inlet){
      const {left,right}=inlet,mid=(left+right)/2;
      const cove=[[left-6,-114],[left+5,-105],[left+7,-88],[left+13,-75],
        [mid,-71-random()*2],[right-12,-75],[right-7,-92],[right-4,-108],[right+6,-115]];
      // Replace only the north-facing run of the outline, in shoreline order.
      const north=coast.slice(2,7).filter(([x])=>x<left-15||x>right+15);
      coast.splice(2,5,...[...north,...cove].sort((a,b)=>a[0]-b[0]));
    }
    if(mainland&&family===2){
      for(const p of coast)if(p[0]< -200&&p[0]>-650)p[1]-=62*Math.exp(-((p[0]+330)**2)/17000);
    }
    return island(coast,width,mainland);
  });
  if(family===1){
    for(let i=0;i<4;i++){
      const cx=-75+i*38,cz=-166-12*Math.sin(i+phase),r=7+random()*5;
      const points=Array.from({length:9},(_,j)=>{
        const a=j*Math.PI*2/9;return [cx+r*1.22*Math.cos(a),cz+r*.65*Math.sin(a)];
      });
      loops.splice(-1,0,island(points,2.8));
    }
  }
  return loops;
}

export const farmSites=[[-185,307],[-234,296],[-92,450],[28,450],[237,430],[483,299],[-338,275]];
