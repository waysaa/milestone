import * as T from 'three';
import {infillWorks} from './works-infill.js';

export function addWorksModels(model,paints,items){
  const cube=new T.BoxGeometry(1,1,1),drum=new T.CylinderGeometry(.5,.5,1,12),cone=new T.ConeGeometry(.5,1,10);
  const cache=new Map();
  for(const [key,,group,width,depth] of infillWorks){
    if(!items.some(item=>(item.infill&&item.key===key)||Object.values(item.styles??{}).some(style=>style.key===key)))continue;
    const g=new T.Group();g.name='IW_'+key;g.userData.worksGroup=group;model.add(g);
    function part(geo,x,y,z,w,h,d,material,rx=0,ry=0,rz=0){
      const id=[geo.id,Math.round(w*100),Math.round(h*100),Math.round(d*100)].join('/');
      if(!cache.has(id)){
        const shape=geo.clone().scale(w,h,d),{position,normal,uv}=shape.attributes;
        const light=new Uint16Array(position.count*4);
        for(let j=0;j<position.count;j++){
          const px=position.getX(j),py=position.getY(j),pz=position.getZ(j);
          const top=Math.abs(normal.getY(j))>.70,side=Math.abs(normal.getX(j))>.70;
          uv.setXY(j,(side?pz:px)/2.2,(top?pz:py)/2.2);
          const tone=Math.round((.90+.08*(py/Math.max(.01,h)+.5))*65535);
          light.set([tone,tone,tone,65535],j*4);
        }
        shape.setAttribute('color',new T.Uint16BufferAttribute(light,4,true));cache.set(id,shape);
      }
      const mat=paints.get(material)??paints.get('brick');
      const mesh=new T.Mesh(cache.get(id),mat);
      mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);g.add(mesh);return mesh;
    }
    const box=(x,y,z,w,h,d,m,rz=0)=>part(cube,x,y,z,w,h,d,m,0,0,rz);
    const cyl=(x,y,z,w,h,d,m,rx=0)=>part(drum,x,y,z,w,h,d,m,rx,0,0);
    const spire=(x,y,z,w,h,d,m)=>part(cone,x,y,z,w,h,d,m);

    const w=width-.6,d=depth-.8;
    function plinth(pw,pd,h=.32,mat='stone'){box(0,h/2,0,pw,h,pd,mat);}
    function cornice(cx,y,cz,cw,cd,mat='buff'){box(cx,y,cz,cw+.26,.20,cd+.26,mat);}
    function windows(cx,y,cz,span,count,ww=.62,wh=1.05,side=1,trim='stone',arched=false){
      for(let j=0;j<count;j++){
        const x=cx+(count===1?0:(j/(count-1)-.5)*span);
        box(x,y,cz+side*.03,ww,wh,.08,'glass');
        box(x,y-wh*.52,cz+side*.08,ww+.18,.12,.16,trim);
        box(x,y+wh*.52,cz+side*.06,ww+.16,.12,.12,trim);
        if(arched)cyl(x,y+wh*.50,cz+side*.035,ww,.08,ww,'glass',Math.PI/2);
      }
    }
    function sideWindows(x,y,z,span,count,wh=1.0,side=1){
      for(let j=0;j<count;j++){
        const zz=z+(count===1?0:(j/(count-1)-.5)*span);
        box(x+side*.03,y,zz,.08,wh,.62,'glass');
        box(x+side*.07,y-wh*.52,zz,.14,.11,.76,'stone');
      }
    }
    function gableRoof(cx,y,cz,rw,rd,rise,mat='slate'){
      const slope=Math.atan2(rise,rw/2),len=Math.hypot(rise,rw/2)+.18;
      for(const s of [-1,1])box(cx+s*rw*.25,y+rise*.5,cz,len,.20,rd+.38,mat,-s*slope);
      box(cx,y+rise+.05,cz,.24,.18,rd+.42,'zinc');
    }
    function crossGableRoof(cx,y,cz,rw,rd,rise,mat='slate'){
      const slope=Math.atan2(rise,rd/2),len=Math.hypot(rise,rd/2)+.18;
      for(const s of [-1,1])part(cube,cx,y+rise*.5,cz+s*rd*.25,rw+.38,.20,len,mat,s*slope,0,0);
      box(cx,y+rise+.05,cz,rw+.42,.18,.24,'zinc');
    }
    function mansardRoof(cx,y,cz,rw,rd,mh,mat='slate'){
      box(cx,y+mh*.5,cz,rw-.25,mh,rd-.25,mat);
      box(cx,y+mh+.08,cz,rw-.55,.16,rd-.55,'zinc');
      for(const sx of [-rw*.28,0,rw*.28]){
        box(cx+sx,y+mh*.48,cz+rd*.48,.92,mh*.72,.45,'buff');
        box(cx+sx,y+mh*.50,cz+rd*.71,.58,mh*.48,.08,'glass');
        box(cx+sx,y+mh*.88,cz+rd*.50,1.06,.14,.55,'copper');
      }
    }
    function hipRoof(cx,y,cz,rw,rd,rh,mat='slate'){
      part(cone,cx,y+rh*.5,cz,rw*1.32,rh,rd*1.32,mat,0,Math.PI/4,0);
    }
    function doorFrame(cx,cz,h=1.75,dw=.92,col='bottle'){
      box(cx,h*.5+.24,cz,dw,h,.12,col);
      box(cx,h+.30,cz+.08,dw+.28,.18,.26,'stone');
      box(cx,.16,cz+.24,dw+.36,.24,.48,'stone');
    }
    function chimneyStack(cx,y,cz,ch=2.1,mat='kiln'){
      box(cx,y+ch*.5,cz,.68,ch,.68,mat);
      box(cx,y+ch+.08,cz,.82,.16,.82,'buff');
      cyl(cx,y+ch+.28,cz,.24,.32,.24,'oxide');
    }

    switch(key){
      // === 14 DISTINCT INDUSTRIAL HOUSING STYLES ===
      case 'terrace_pair':{
        plinth(w+.3,d+.3);
        const h=4.2;
        for(const s of [-1,1]){
          const cx=s*w*.255;
          box(cx,h/2+.3,0,w*.49,h,d,s<0?'brick':'kiln');
          gableRoof(cx,h+.3,0,w*.50,d,1.45,'slate');
          windows(cx,h*.72,d/2,w*.26,2,.55,.95,1,'buff');
          box(cx,1.25,d/2+.22,w*.26,1.2,.44,'buff');
          box(cx,1.32,d/2+.45,w*.20,.88,.08,'glass');
          doorFrame(cx-s*w*.12,d/2+.04,1.65,.78,s<0?'bottle':'wine');
          chimneyStack(cx+s*w*.12,h+.9,-d*.25,1.8);
        }
        break;
      }
      case 'bow_brick_row':{
        plinth(w+.35,d+.35,.38);
        const h=5.2;
        box(0,h/2+.36,0,w,h,d,'brick');
        cornice(0,h+.38,0,w,d,'stone');
        box(0,h+.72,d*.46,w+.12,.58,.24,'brick');
        crossGableRoof(0,h+.52,0,w,d,1.45,'slate');
        for(const sx of [-w*.28,w*.28]){
          // Two-story projecting canted bow windows!
          cyl(sx,h*.52+.32,d/2+.22,1.68,h*.82,1.22,'kiln');
          cyl(sx,h*.34,d/2+.34,1.52,.98,1.12,'glass');
          cyl(sx,h*.74,d/2+.34,1.52,.98,1.12,'glass');
          cyl(sx,h*.95,d/2+.22,1.82,.22,1.32,'copper');
        }
        doorFrame(0,d/2+.04,1.88,1.02,'wine');
        windows(0,h*.72,d/2,1,1,.78,1.12,1,'buff',true);
        windows(0,h*.62,-d/2,w*.62,3,.64,.96,-1,'stone');
        for(const sx of [-w*.35,w*.35])chimneyStack(sx,h+1.0,0,2.2);
        break;
      }
      case 'dutch_gable_row':{
        plinth(w+.3,d+.3,.36);
        const h=5.0;
        box(0,h/2+.34,0,w,h,d,'kiln');
        gableRoof(0,h+.34,0,w,d,2.15,'oxide');
        // Stepped Dutch front brick gable + hoist beam
        for(let step=0;step<5;step++){
          const sw=w*(1-step*.19),sy=h+.45+step*.42;
          box(0,sy,d/2+.08,sw,.42,.26,'kiln');
          box(0,sy+.24,d/2+.08,sw+.14,.10,.34,'buff');
        }
        box(0,h+1.35,d/2+.22,.72,.88,.09,'glass');
        for(const ly of [1.65,3.85])windows(0,ly,d/2,w*.58,3,.64,1.05,1,'buff');
        windows(0,3.4,-d/2,w*.54,2,.72,1.05,-1,'stone');
        doorFrame(-w*.24,d/2+.05,1.85,.92,'bottle');
        chimneyStack(w*.34,h+1.2,-d*.25,2.0);
        break;
      }
      case 'mansard_flats':{
        plinth(w+.4,d+.36,.44);
        const h=7.4;
        box(0,h/2+.42,0,w,h,d,'cream');
        for(const sy of [2.85,5.35])box(0,sy,0,w+.20,.18,d+.20,'buff');
        cornice(0,h+.44,0,w,d,'stone');
        mansardRoof(0,h+.54,0,w,d,2.05,'slate');
        for(const ly of [1.62,4.08,6.55]){
          windows(0,ly,d/2,w*.74,4,.76,1.18,1,'buff');
          windows(0,ly,-d/2,w*.74,4,.72,1.10,-1,'stone');
          if(ly>2){
            // Cast-iron Juliet balconies
            for(const sx of [-w*.24,w*.24]){
              box(sx,ly-.55,d/2+.28,1.35,.14,.48,'iron');
              box(sx,ly-.18,d/2+.50,1.35,.58,.08,'iron');
            }
          }
        }
        doorFrame(0,d/2+.05,2.05,1.25,'cobalt');
        for(const sx of [-w*.38,w*.38])chimneyStack(sx,h+1.65,-d*.15,2.2);
        break;
      }
      case 'turret_corner_flats':{
        plinth(w+.4,d+.36,.44);
        const h=7.2;
        box(-.4,h/2+.42,0,w-.9,h,d,'brick');
        cornice(-.4,h+.44,0,w-.9,d,'buff');
        crossGableRoof(-.4,h+.54,0,w-.9,d,1.85,'slate');
        // Signature cylindrical corner bay turret with patina copper conical dome!
        const tx=w*.42,tz=d*.36;
        cyl(tx,h*.56+.42,tz,2.85,h*1.12,2.85,'kiln');
        for(const sy of [2.9,5.4,h+.4])cyl(tx,sy,tz,3.04,.18,3.04,'buff');
        spire(tx,h*1.12+1.65,tz,3.18,2.65,3.18,'copper');
        for(const ly of [1.65,4.15,6.55]){
          windows(-.6,ly,d/2,w*.56,3,.78,1.18,1,'buff');
          windows(-.6,ly,-d/2,w*.62,3,.72,1.10,-1,'stone');
          box(tx,ly,tz+1.45,.72,1.18,.09,'glass');
        }
        doorFrame(-w*.22,d/2+.05,2.05,1.15,'bottle');
        break;
      }
      case 'stone_miner_row':{
        plinth(w+.32,d+.32,.36,'soot');
        const h=4.5;
        box(0,h/2+.34,0,w,h,d,'stone');
        for(const sx of [-w*.49,0,w*.49])box(sx,h/2+.34,d/2+.04,.28,h,.18,'buff');
        crossGableRoof(0,h+.34,0,w,d,1.55,'slate');
        for(const ly of [1.48,3.58]){
          windows(0,ly,d/2,w*.68,4,.58,.92,1,'buff');
          windows(0,ly,-d/2,w*.64,3,.58,.92,-1,'buff');
        }
        for(const sx of [-w*.22,w*.22]){
          doorFrame(sx,d/2+.04,1.62,.78,'cobalt');
          box(sx,h+1.0,d*.28,1.12,1.02,.85,'stone');
          box(sx,h+1.0,d*.72,.64,.62,.08,'glass');
          box(sx,h+1.58,d*.28,1.28,.16,1.02,'slate');
          chimneyStack(sx,h+1.15,-d*.28,1.9,'stone');
        }
        break;
      }
      case 'timber_chalet_home':{
        plinth(w+.32,d+.32,.68,'stone');
        const h=3.8;
        box(0,h/2+.66,-.22,w,h,d-.6,'wood');
        // Deep overhanging gable roof & full-width front veranda porch!
        crossGableRoof(0,h+.66,0,w+.42,d+.55,1.85,'oxide');
        box(0,.42,d*.36,w+.12,.22,1.25,'wood');
        for(const sx of [-w*.44,-w*.15,w*.15,w*.44])box(sx,1.82,d*.46,.16,2.65,.16,'cream');
        box(0,1.25,d*.46,w+.08,.12,.12,'cream');
        box(0,3.15,d*.36,w+.32,.18,1.42,'zinc');
        windows(0,2.65,d/2-.52,w*.62,3,.68,1.02,1,'cream');
        windows(0,2.55,-d/2-.22,w*.60,2,.72,1.02,-1,'cream');
        doorFrame(0,d/2-.50,1.72,.88,'bottle');
        chimneyStack(-w*.32,h+1.35,-d*.22,2.0,'brick');
        break;
      }
      case 'arts_crafts_villa':{
        plinth(w+.35,d+.35,.36);
        // Asymmetric cream-stucco main wing + projecting steep brick cross-gable wing!
        box(-w*.14,2.45,.12,w*.68,4.2,d*.84,'cream');
        hipRoof(-w*.14,4.55,.12,w*.76,d*.92,1.75,'oxide');
        box(w*.26,2.85,-.22,w*.46,5.0,d*.92,'brick');
        gableRoof(w*.26,5.35,-.22,w*.50,d*.98,1.72,'oxide');
        // Covered timber porch on left & bay window on right
        box(-w*.22,2.52,d*.46,w*.46,.22,1.28,'bottle');
        for(const sx of [-w*.42,-w*.04])box(sx,1.35,d*.52,.16,2.35,.16,'cream');
        doorFrame(-w*.22,d*.42,1.72,.88,'bottle');
        windows(w*.26,1.65,d*.26,1,1,1.38,1.18,1,'buff');
        windows(w*.26,3.85,d*.26,1,1,1.08,1.08,1,'buff');
        chimneyStack(-w*.46,2.95,0,4.8,'kiln');
        break;
      }
      case 'sawtooth_atelier':{
        plinth(w+.35,d+.32,.36);
        const h=5.0;
        box(0,h/2+.34,0,w,h,d,'kiln');
        // Three north-light sawtooth skylight bays across the top artisan loft!
        const bays=3,bw=w/bays;
        for(let j=0;j<bays;j++){
          const bx=-w/2+(j+.5)*bw;
          box(bx,h+1.05,0,bw*1.06,.18,d+.28,'slate',.36);
          box(bx+bw*.47,h+1.02,0,.14,1.32,d,'glass');
          for(const zz of [-d*.36,0,d*.36])box(bx+bw*.47,h+1.02,zz,.18,1.36,.12,'iron');
        }
        windows(0,1.65,d/2,w*.72,4,.82,1.15,1,'stone');
        windows(0,3.85,d/2,w*.76,4,1.08,1.32,1,'iron');
        windows(0,3.65,-d/2,w*.72,3,.88,1.18,-1,'stone');
        doorFrame(-w*.36,d/2+.04,1.88,.96,'teal');
        break;
      }
      case 'courtyard_almshouse':{
        plinth(w+.35,d+.35,.34);
        const h=5.2;
        // U-shaped twin wings framing a central recessed brick court & arched gate screen
        box(0,h/2+.34,-d*.28,w,h,d*.44,'brick');
        crossGableRoof(0,h+.34,-d*.28,w,d*.48,1.45,'slate');
        for(const s of [-1,1]){
          const wx=s*w*.34;
          box(wx,h/2+.34,d*.18,w*.32,h,d*.62,'brick');
          gableRoof(wx,h+.34,d*.18,w*.34,d*.66,1.35,'slate');
          windows(wx,1.65,d*.49,1,1,.88,1.08,1,'buff');
          windows(wx,3.85,d*.49,1,1,.88,1.08,1,'buff');
          chimneyStack(wx,h+1.0,d*.12,1.8);
        }
        box(0,1.25,d*.44,w*.36,2.15,.28,'stone');
        doorFrame(0,d*.46,1.82,1.08,'bottle');
        break;
      }
      case 'veranda_bungalow':{
        plinth(w+.35,d+.35,.55,'brick');
        const h=3.2;
        box(0,h/2+.54,-.28,w*.94,h,d*.74,'cream');
        hipRoof(0,h+.54,0,w+.42,d+.48,1.72,'copper');
        // Wrap-around cast-iron veranda colonnade across front
        box(0,.44,d*.36,w+.16,.24,1.32,'stone');
        for(const sx of [-w*.44,-w*.18,w*.18,w*.44])cyl(sx,1.95,d*.46,.14,2.85,.14,'iron');
        box(0,3.25,d*.36,w+.28,.16,1.38,'copper');
        windows(0,2.15,d*.09,w*.56,2,.92,1.12,1,'buff');
        doorFrame(0,d*.10,1.82,.94,'teal');
        chimneyStack(w*.28,h+1.15,-d*.25,2.0,'kiln');
        break;
      }
      case 'clock_lodge_flats':{
        plinth(w+.36,d+.36,.40);
        const h=6.4;
        box(0,h/2+.38,0,w,h,d,'kiln');
        cornice(0,h+.40,0,w,d,'buff');
        crossGableRoof(0,h+.50,0,w,d,1.75,'slate');
        // Central copper-capped clock cupola rising above the ridge!
        box(0,h+2.05,0,2.45,2.45,2.45,'buff');
        spire(0,h+3.95,0,2.75,1.65,2.75,'copper');
        cyl(0,h+2.25,1.26,1.15,.12,1.15,'white',Math.PI/2);
        box(0,h+2.36,1.34,.08,.42,.05,'black');
        box(.16,h+2.25,1.34,.32,.08,.05,'black');
        for(const ly of [1.65,4.25]){
          windows(0,ly,d/2,w*.74,4,.78,1.18,1,'buff',ly<2);
          windows(0,ly,-d/2,w*.74,4,.72,1.10,-1,'stone');
        }
        doorFrame(0,d/2+.05,2.15,1.38,'wine');
        break;
      }
      case 'half_timber_foreman':{
        plinth(w+.32,d+.32,.36);
        box(0,1.45,0,w*.92,2.25,d*.90,'brick');
        // Jettied cream half-timbered upper story with dark oak framing & steep gable
        box(0,3.85,0,w+.24,2.55,d+.20,'cream');
        for(const sx of [-w*.46,-w*.16,w*.16,w*.46])box(sx,3.85,d/2+.12,.16,2.58,.14,'wood');
        for(const sy of [2.62,3.85,5.08])box(0,sy,d/2+.12,w+.28,.16,.14,'wood');
        gableRoof(0,5.12,0,w+.28,d+.28,1.92,'oxide');
        windows(0,1.45,d*.46,w*.56,2,.82,1.02,1,'stone');
        windows(0,3.92,d/2+.12,w*.62,3,.68,1.02,1,'wood');
        doorFrame(-w*.22,d*.46,1.72,.88,'bottle');
        chimneyStack(w*.34,5.65,-d*.18,2.1,'brick');
        break;
      }
      case 'stepped_canal_house':{
        plinth(w+.32,d+.32,.36);
        const h=6.2;
        box(0,h/2+.34,0,w*.88,h,d,'brick');
        for(const sy of [2.45,4.55])box(0,sy,0,w*.92,.18,d+.18,'stone');
        gableRoof(0,h+.34,0,w*.90,d,1.85,'slate');
        for(let step=0;step<4;step++){
          const sw=w*.90*(1-step*.22),sy=h+.45+step*.44;
          box(0,sy,d/2+.06,sw,.44,.22,'brick');
          box(0,sy+.24,d/2+.06,sw+.14,.10,.30,'stone');
        }
        // Canal loading hoist beam at attic
        box(0,h+1.65,d/2+.58,.16,.16,1.12,'iron');
        for(const ly of [1.55,3.55,5.45])windows(0,ly,d/2,w*.56,3,.62,.98,1,'buff');
        doorFrame(0,d/2+.05,1.82,.96,'teal');
        break;
      }

      // === 6 DISTINCT SHOP & CIVIC STYLES ===
      case 'corner_bakery':{
        plinth(w+.30,d+.30,.32);
        const h=3.8;
        box(0,h/2+.30,0,w,h,d,'kiln');
        cornice(0,h+.32,0,w,d,'buff');
        hipRoof(0,h+.42,0,w+.24,d+.24,1.65,'slate');
        box(0,2.22,d/2+.38,w*.88,.18,.88,'copper');
        for(const sx of [-w*.30,w*.30])box(sx,1.25,d/2+.05,w*.32,1.45,.10,'glass');
        doorFrame(0,d/2+.05,1.85,.92,'wine');
        windows(0,3.25,d/2,w*.58,3,.62,.88,1,'buff');
        chimneyStack(-w*.34,h+1.0,-d*.28,2.6,'brick');
        break;
      }
      case 'workers_reading':{
        plinth(w+.38,d+.38,.44);
        const h=4.4;
        box(0,h/2+.42,0,w,h,d,'cream');
        cornice(0,h+.44,0,w,d,'stone');
        hipRoof(0,h+.54,0,w+.28,d+.28,1.55,'slate');
        // Classical columned portico + rooftop glass skylight lantern
        for(const sx of [-1.25,-.42,.42,1.25])cyl(sx,1.85,d/2+.55,.22,2.95,.22,'buff');
        box(0,3.45,d/2+.32,3.15,.36,.92,'stone');
        box(0,h+1.45,0,w*.52,.92,d*.46,'glass');
        box(0,h+1.98,0,w*.60,.22,d*.56,'copper');
        windows(0,2.45,d/2,w*.72,4,.66,1.38,1,'stone',true);
        windows(0,2.45,-d/2,w*.68,3,.72,1.28,-1,'stone',true);
        doorFrame(0,d/2+.04,2.05,1.12,'bottle');
        break;
      }
      case 'watch_lodge':{
        plinth(w+.32,d+.32,.36);
        const h=5.8;
        box(0,h/2+.34,0,w*.82,h,d*.82,'kiln');
        for(const sy of [2.65,4.85,h+.34])cornice(0,sy,0,w*.84,d*.84,'buff');
        spire(0,h+1.65,0,w*.94,2.45,d*.94,'copper');
        cyl(0,h-.65,d*.42+.06,1.08,.12,1.08,'white',Math.PI/2);
        box(0,h-.54,d*.42+.14,.08,.36,.05,'black');
        box(.14,h-.65,d*.42+.14,.28,.08,.05,'black');
        doorFrame(0,d*.42,1.88,1.02,'bottle');
        windows(0,3.65,d*.42,w*.42,2,.48,.92,1,'buff',true);
        break;
      }
      case 'garden_store':{
        plinth(w+.25,d+.25,.30);
        // Victorian glass-and-timber potting conservatory!
        box(0,.78,0,w*.94,.96,d*.94,'brick');
        box(0,1.98,0,w*.90,1.45,d*.90,'glass');
        for(const sx of [-w*.44,0,w*.44])for(const sz of [-d*.44,d*.44])box(sx,1.98,sz,.12,1.52,.12,'cream');
        gableRoof(0,2.72,0,w*.94,d*.94,1.12,'glass');
        box(0,3.88,0,.16,.16,d*.98,'cream');
        doorFrame(0,d*.47,1.72,.82,'bottle');
        break;
      }
      case 'glass_emporium':{
        plinth(w+.36,d+.36,.36);
        const h=5.6;
        box(0,h/2+.34,0,w,h,d,'buff');
        cornice(0,h+.36,0,w,d,'stone');
        // Double-height glazed iron arcade shopfront + vaulted glass roof
        box(0,1.72,d/2+.05,w*.86,2.45,.14,'glass');
        for(let j=0;j<5;j++)box(-w*.42+j*w*.21,1.72,d/2+.10,.14,2.52,.18,'iron');
        box(0,3.05,d/2+.36,w*.92,.22,.82,'brass');
        windows(0,4.55,d/2,w*.72,4,.84,1.25,1,'stone',true);
        cyl(0,h+.52,0,w*.78,d*.96,2.15,'glass',Math.PI/2);
        doorFrame(0,d/2+.08,2.15,1.15,'cobalt');
        break;
      }
      case 'apothecary_turret':{
        plinth(w+.32,d+.32,.36);
        const h=5.2;
        box(-.35,h/2+.34,0,w-.75,h,d,'cream');
        hipRoof(-.35,h+.34,0,w-.45,d+.28,1.55,'slate');
        // Copper-domed corner apothecary turret + awning
        cyl(w*.38,h*.58+.34,d*.32,2.15,h*1.12,2.15,'buff');
        spire(w*.38,h*1.12+1.35,d*.32,2.45,1.95,2.45,'copper');
        box(-.45,2.22,d/2+.38,w*.66,.18,.86,'wine');
        windows(-.45,3.85,d/2,w*.48,2,.72,1.12,1,'stone',true);
        doorFrame(-.45,d/2+.05,1.88,.96,'bottle');
        break;
      }

      // === 8 DISTINCT INDUSTRIAL WORKSHOP & UTILITY STYLES ===
      case 'pattern_loft':{
        plinth(w+.36,d+.36,.36);
        const h=4.4;
        box(0,h/2+.34,0,w,h,d,'brick');
        crossGableRoof(0,h+.34,0,w,d,1.45,'slate');
        box(0,h+1.38,0,w*.66,1.05,d*.48,'glass');
        box(0,h+1.96,0,w*.74,.20,d*.58,'zinc');
        windows(0,1.65,d/2,w*.68,3,.78,1.08,1,'stone');
        windows(0,3.45,d/2,w*.68,3,.78,1.08,1,'stone');
        sideWindows(w/2,2.6,0,d*.55,2,1.25,1);
        sideWindows(-w/2,2.6,0,d*.55,2,1.25,-1);
        doorFrame(0,d/2+.05,1.85,1.05,'wood');
        break;
      }
      case 'annealing_shed':{
        plinth(w+.36,d+.36,.38);
        const h=3.8;
        box(0,h/2+.36,0,w,h,d,'kiln');
        crossGableRoof(0,h+.36,0,w,d,1.45,'roof');
        for(const s of [-1,1]){
          cyl(s*w*.32,h+1.85,-d*.22,.82,4.25,.82,'brick');
          cyl(s*w*.32,h+3.98,-d*.22,.96,.20,.96,'iron');
        }
        windows(0,2.35,d/2,w*.68,3,.88,1.35,1,'stone',true);
        windows(0,2.35,-d/2,w*.68,3,.88,1.35,-1,'stone',true);
        doorFrame(0,d/2+.05,2.15,1.42,'iron');
        break;
      }
      case 'glass_range':{
        plinth(w+.36,d+.36,.34);
        const h=3.6;
        box(0,h/2+.32,0,w,h,d,'brick');
        const bays=4,bw=w/bays;
        for(let j=0;j<bays;j++){
          const bx=-w/2+(j+.5)*bw;
          box(bx,h+.92,0,bw*1.08,.18,d+.32,'slate',.36);
          box(bx+bw*.47,h+.90,0,.12,1.18,d,'glass');
          for(const zz of [-d*.38,0,d*.38])box(bx+bw*.47,h+.90,zz,.16,1.22,.10,'iron');
        }
        windows(0,2.15,d/2,w*.72,4,.76,1.28,1,'iron');
        windows(0,2.15,-d/2,w*.72,4,.76,1.28,-1,'iron');
        doorFrame(-w*.34,d/2+.05,1.92,1.08,'wood');
        break;
      }
      case 'pump_tower':{
        plinth(w+.36,d+.36,.40);
        const h=3.6;
        box(.4,h/2+.38,0,w-.9,h,d,'brick');
        crossGableRoof(.4,h+.38,0,w-.8,d,1.25,'slate');
        // Tall brick water-tower shaft + riveted cast-iron elevated tank!
        box(-w*.30,h+1.55,0,2.45,h+2.6,2.45,'kiln');
        cornice(-w*.30,h+2.85,0,2.55,2.55,'stone');
        cyl(-w*.30,h+3.85,0,2.65,1.85,2.65,'iron');
        spire(-w*.30,h+5.45,0,2.85,1.35,2.85,'copper');
        windows(.5,2.25,d/2,w*.45,2,.76,1.32,1,'stone',true);
        doorFrame(.5,d/2+.05,1.88,.98,'teal');
        break;
      }
      case 'street_weigh_office':{
        plinth(w+.25,d+.25,.30);
        // Octagonal brick-and-glass weighbridge watch pavilion + cantilevered canopy
        cyl(0,1.45,0,w*.88,2.35,d*.88,'buff');
        cyl(0,1.92,0,w*.92,.96,d*.92,'glass');
        spire(0,3.25,0,w*1.12,1.35,d*1.12,'copper');
        box(0,2.45,d*.52,w*.92,.16,1.28,'zinc');
        doorFrame(0,d*.44,1.65,.78,'bottle');
        break;
      }
      case 'malting_oast':{
        plinth(w+.36,d+.36,.38);
        const h=4.2;
        box(0,h/2+.36,0,w,h,d,'brick');
        crossGableRoof(0,h+.36,0,w,d,1.35,'oxide');
        // Twin conical malting oast cowls!
        for(const s of [-1,1]){
          cyl(s*w*.26,h+1.25,-.15,2.25,1.85,2.25,'kiln');
          spire(s*w*.26,h+3.35,-.15,2.45,2.45,2.45,'slate');
          box(s*w*.26,h+4.72,-.15,.36,.52,.95,'white');
        }
        windows(0,2.45,d/2,w*.68,3,.78,1.22,1,'buff');
        doorFrame(0,d/2+.05,1.98,1.22,'wood');
        break;
      }
      case 'boiler_rotunda':{
        plinth(w+.36,d+.36,.40);
        const h=4.4;
        // Octagonal brick boiler house + ribbed copper lantern + tall brick stack!
        cyl(-.4,h/2+.38,0,w*.78,h,d*.86,'kiln');
        spire(-.4,h+1.35,0,w*.84,1.95,d*.92,'copper');
        cyl(-.4,h+2.35,0,1.65,.88,1.65,'glass');
        spire(-.4,h+3.18,0,1.85,.78,1.85,'copper');
        cyl(w*.38,h+1.85,-d*.20,1.12,h+3.4,1.12,'brick');
        doorFrame(-.4,d*.43,2.05,1.25,'iron');
        break;
      }
      case 'gantry_smithy':{
        plinth(w+.36,d+.36,.36);
        const h=4.6;
        box(0,h/2+.34,0,w,h,d,'brick');
        for(const sx of [-w*.46,-w*.15,w*.15,w*.46])box(sx,h/2+.34,d/2+.06,.32,h,.22,'iron');
        crossGableRoof(0,h+.34,0,w,d,1.65,'roof');
        box(0,h+1.75,0,w*.72,.78,1.45,'iron');
        // External iron jib crane on front facade
        box(w*.34,h*.78,d/2+.65,.18,.18,1.25,'ochre');
        windows(0,2.55,d/2,w*.62,3,.92,1.48,1,'iron',true);
        doorFrame(-w*.18,d/2+.05,2.25,1.48,'iron');
        break;
      }
      default:{
        // Bounding template for v6 architectural infill lots (rendered via Blender-baked multi-material PBR styles)
        const h=group==='工矿'?11.5:group==='城镇'?10.5:group==='商铺'?9.2:7.8;
        plinth(width,depth,.4);
        box(0,h/2+.3,0,width-.2,h,depth-.2,'brick');
        break;
      }
    }
  }
}
