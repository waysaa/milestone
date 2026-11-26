// Distances are in world metres. The channel, lake and sea share a single
// shoreline test for the ground mesh, water, vegetation and walking surfaces.
export function shoreDistance(shore,x,z){
  if(!shore)return Infinity;
  const along=x*shore.nx+z*shore.nz-shore.edge;
  const across=-x*shore.nz+z*shore.nx-shore.center;
  const inlet=shore.wave*(1+Math.sin(across/shore.period+shore.phase));
  if(shore.kind==='sea'){
    const headlands=1-Math.exp(-((across/(shore.period*1.6))**2));
    return inlet+headlands*shore.wave*(2+.8*Math.sin(across/(shore.period*1.9)))-along;
  }
  const u=(along-inlet)/shore.depth;
  const bend=shore.length*.13*Math.sin(u*2+shore.phase)*Math.min(1,Math.max(0,u));
  const breadth=shore.length*(.88+.13*Math.sin(u*3.4+shore.phase)+.07*Math.cos(across/shore.period));
  return (Math.hypot(u-1,(across-bend)/breadth)-1)*shore.depth;
}

// A river meeting a lake or the sea rounds the peninsula between their banks.
// Beyond the confluence the original surveyed bank distance is exact.
export function confluenceDistance(river,shore,blendWidth){
  const blend=Math.max(0,blendWidth-Math.abs(river-shore));
  return Math.min(river,shore)-blend*blend/(4*blendWidth);
}

export function ridgeHeight(ridge,x,z,shore){
  if(!ridge||shore<1)return 0;
  const distance=x*ridge.nx+z*ridge.nz-ridge.edge;
  if(distance<=0)return 0;
  const along=-x*ridge.nz+z*ridge.nx-ridge.center;
  const crest=ridge.depth*(1+.16*Math.sin(along/ridge.width+ridge.phase));
  const rise=Math.min(1,distance/crest);
  const envelope=rise*rise*(3-2*rise)*Math.exp(-((Math.max(0,distance-crest)/crest)**2));
  const peaks=.74*Math.exp(-((along/ridge.width)**2))+.82*Math.exp(-(((along-ridge.width*1.35)/ridge.width)**2));
  return ridge.height*envelope*peaks*(.85+.15*Math.cos(along*.13+ridge.phase))*Math.min(1,(shore-1)/5);
}
