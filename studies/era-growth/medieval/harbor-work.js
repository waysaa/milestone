// Porters use the town's existing make/pick/deliver orders. A parcel stays in the
// same stock ledger as cargo carried by the other residents, carts and river boats.
export function harborJobs(visible,recipe){
  const yards=visible.filter(e=>e.harborYard);
  const role=name=>yards.find(e=>e.harborRole===name);
  const spar=role('spar'),repair=role('repair'),rope=role('rope'),crane=role('heavy');
  const winch=role('winch'),slip=role('slip'),cart=role('cart'),quay=role('landing')??role('store')??slip;
  const producers=visible.filter(e=>recipe(e.asset));
  const stockOrder=(dest,good,sink)=>({dest,good,forStall:sink.id,action:'pick',motion:'carry',label:'领取港务用料'});
  const makeOrder=(dest,label)=>({dest,action:'make',motion:recipe(dest.asset).motion,label});
  function supply(sink,good,label,work){
    if(good==='timber'&&cart&&work.stock(cart).timber>0)return stockOrder(cart,good,sink);
    const possible=producers.filter(e=>recipe(e.asset).output===good).sort((a,b)=>
      Math.hypot(a.x-sink.x,a.z-sink.z)-Math.hypot(b.x-sink.x,b.z-sink.z));
    const ready=possible.find(e=>work.stock(e)[good]>0);
    if(ready)return stockOrder(ready,good,sink);
    const maker=possible.find(e=>{const r=recipe(e.asset);return r&&Object.entries(r.needs).every(([g,n])=>(work.stock(e)[g]??0)>=n);});
    return maker?makeOrder(maker,label):null;
  }
  return (worker,work)=>{
    if(worker.cargo&&worker.cargo.forStall){
      const dest=yards.find(e=>e.id===worker.cargo.forStall);
      if(dest)return {dest,action:'deliver',motion:'carry',label:'将货物送入港务工位'};
    }
    if(worker.cargo)return null;
    if(winch&&worker.index===6&&worker.trip%3===1)return {dest:winch,action:'operate',motion:'weave',label:'收紧码头重链'};
    if(worker.index===2){
      const stations=[[repair,'整修船壳'],[spar,'刨制桅材'],[rope,'捻制船绳']];
      const rotation=Math.floor(worker.trip/3)%stations.length;
      for(const [dest,label] of [...stations.slice(rotation),...stations.slice(0,rotation)]){
        const r=dest&&recipe(dest.asset);if(!r)continue;
        if(['spars','rigging'].includes(r.output)&&work.stock(dest)[r.output]>0&&slip&&(work.stock(slip)[r.output]??0)<2)return stockOrder(dest,r.output,slip);
        if((work.stock(dest)[r.output]??0)>=4)continue;
        const input=Object.keys(r.needs)[0];
        if(work.stock(dest)[input]>0)return makeOrder(dest,label);
        const job=supply(dest,input,label,work);if(job)return job;
      }
    }
    if(worker.index===4&&crane&&quay){
      for(const good of ['grain','fruit','fish']){
        if(slip&&quay!==slip&&work.stock(quay)[good]>0&&(work.stock(slip)[good]??0)<2)return stockOrder(quay,good,slip);
        if((work.stock(quay)[good]??0)>=2)continue;
        if(work.stock(crane)[good]>0)return stockOrder(crane,good,quay);
        const job=supply(crane,good,'备办码头货物',work);if(job)return job;
      }
    }
    return null;
  };
}

export function bindHoist(root){
  let wheel=root.getObjectByName('Treadwheel'),load=root.getObjectByName('HoistLoad'),cable=root.getObjectByName('HoistCable');
  root.traverse(part=>{
    if(part.userData.wardMotion==='hoist')load=part;
    if(part.userData.wardMotion==='fall')cable=part;
    if(part.userData.wardMotion==='craneWheel')wheel=part;
  });
  if(!wheel||!load||!cable)return null;
  const base=load.position.y,rotation=wheel.rotation.z,scale=cable.scale.y,length=Math.abs(cable.position.y-base);
  return progress=>{
    const lift=Math.min(1.10,length*.58)*Math.sin(Math.PI*progress)**2;
    load.position.y=base+lift;cable.scale.y=scale*(1-lift/Math.max(length,.01));wheel.rotation.z=rotation+lift*2.55;
  };
}
