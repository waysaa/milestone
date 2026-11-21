import * as T from 'three';

export const avenues=[-116,-82,-48,-15,19,53,88,121];
export const streets=[-91,-62,-34,0,32,64,88];
export const portAvenues=[202,229,257];
export const portStreets=[-113,-91,-62,-37];
export const boulevard=-62;
export const railZ=-55.8;
export const lakeBlock=(x,z)=>x>-48&&x<53&&z>-34&&z<0;

// The same surveyed curves form the grassy interior, sand slope, and shallow-water chart.
function island(points,beach){
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
  return curve.getSpacedPoints(180).slice(0,-1).map((p,i)=>{
    const t=i/180,tangent=curve.getTangentAt(t);
    const width=beach*(1+.22*Math.sin(t*2*Math.PI*3+.6)+.13*Math.cos(t*2*Math.PI*5));
    return {x:p.x,z:p.z,nx:tangent.z,nz:-tangent.x,width};
  });
}
export const islands=[
  island([[-138,-42],[-130,-87],[-109,-105],[-53,-113],[-11,-124],[35,-116],[88,-111],[124,-98],[135,-66],[143,-27],[139,21],[141,52],[126,92],[87,103],[45,101],[13,109],[-28,102],[-61,104],[-100,98],[-126,91],[-137,55],[-142,17]],9.5),
  island([[187,-104],[196,-122],[232,-137],[278,-122],[285,-87],[277,-52],[263,-27],[222,-24],[191,-33],[184,-58]],6.5),
  island([[-355,-154],[-311,-169],[-266,-151],[-240,-119],[-217,-100],[-207,-67],[-225,-43],[-254,-49],[-275,-83],[-329,-92]],8),
  island([[-159,-176],[-139,-193],[-106,-208],[-79,-204],[-88,-191],[-123,-177]],4.5),
  island([[15,-256],[57,-273],[98,-264],[110,-249],[72,-239],[39,-243]],6),
  island([[300,55],[331,40],[354,50],[349,79],[314,91],[296,78]],6)
];
export function coastPoint(p,offset){return [p.x+p.nx*offset,p.z+p.nz*offset];}
