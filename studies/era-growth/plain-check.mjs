import assert from 'node:assert/strict';
import {footprint} from './footprint.js';
import {ground,bankDistance} from './surface.js';
import {shoreDistance} from './plain.js';
import {isBankFixture} from './ancient-catalog.js';

export function checkTownPlain(plan,assets){
  const t=plan.terrain,{shore,ridge}=t.plain,level=t.quayRise??.43;
  function flat(p,label){
    assert.ok(Math.abs(ground(t,p.x,p.z)-level)<1e-7,plan.era+' '+plan.seed+' '+label);
  }
  for(const lot of plan.elements){
    const dryShore=plan.era==='ancient'&&lot.site==='shore'&&!isBankFixture(lot.asset);
    if((dryShore||lot.site==='land')&&['home','industry','landmark','trade','civic','garden'].includes(lot.group)){
      const polygon=footprint(assets.get(lot.asset),lot,lot.scale,lot.yaw);
      flat(lot,lot.id);
      for(let i=0;i<polygon.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length];
        for(let k=0;k<5;k++)flat({x:a.x+(b.x-a.x)*k/5,z:a.z+(b.z-a.z)*k/5},lot.id);
      }
    }
    for(const p of lot.forecourt??[])flat(p,lot.id+' forecourt');
  }
  flat(plan.camp,'camp');
  for(const street of plan.streets)for(const p of street.points)flat(p,street.id);
  if(shore){
    const point=(along,across)=>({x:(along+shore.edge)*shore.nx-(across+shore.center)*shore.nz,
      z:(along+shore.edge)*shore.nz+(across+shore.center)*shore.nx});
    const water=point(shore.depth*1.2,shore.length*.4),far=point(shore.depth*4,shore.length*.4);
    assert.ok(bankDistance(t,water.x,water.z)<0);
    assert.equal(shoreDistance(shore,far.x,far.z)<0,shore.kind==='sea');
  }
  if(ridge){
    const d=ridge.edge+ridge.depth;
    let peak=0;
    for(let k=-2;k<=2;k++){
      const u=ridge.center+k*ridge.width*.4;
      peak=Math.max(peak,ground(t,d*ridge.nx-u*ridge.nz,d*ridge.nz+u*ridge.nx)-level);
    }
    assert.ok(peak>1,plan.seed+' visible outer ridge');
  }
}
