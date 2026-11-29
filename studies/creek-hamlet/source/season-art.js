// Screen-space foreground illustrations. The terrain, weather and clock underneath
// continue to use their normal 3D renderers during the transition.
const tau = Math.PI * 2;
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => { const t = clamp(n); return t * t * (3 - 2 * t); };
const fraction = n => n - Math.floor(n);
const noise = n => fraction(Math.sin(n * 127.1 + 19.17) * 43758.5453);

function glow(ctx, x, y, radius, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function sunRays() {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 768;
  const ctx = stamp.getContext('2d'), r = stamp.width / 2;
  const angles = ctx.createConicGradient(0, r, r);
  for (let i = 0; i < 32; i++) {
    const strength = Math.round(45 + 100 * noise(i + 9)).toString(16).padStart(2, '0');
    angles.addColorStop(i / 32, '#fff5bb00');
    angles.addColorStop((i + .24) / 32, '#fff5bb' + strength);
    angles.addColorStop((i + .75) / 32, '#ffe49a00');
  }
  angles.addColorStop(1, '#fff5bb00');
  ctx.fillStyle = angles; ctx.fillRect(0, 0, stamp.width, stamp.height);
  ctx.globalCompositeOperation = 'destination-in';
  glow(ctx,r,r,r,[[0,'#fff'],[.42,'#ffffffa1'],[1,'#ffffff00']]);
  return stamp;
}
function sunlight(ctx, w, h, t, scale, rays) {
  const reach = Math.hypot(w, h);
  const x = w * (.71 + .022 * t), y = h * (.26 - .105 * ease(t / .64));
  const radius = scale * (26 + 11 * ease(t / .46));
  glow(ctx, x, y, Math.max(w, h) * .88, [[0,'#fff8c6f7'],[.13,'#ffc64fb5'],[.42,'#ffbe4d53'],[1,'#eb881100']]);
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.08 + t * .12);
  ctx.drawImage(rays,-reach,-reach,2*reach,2*reach);
  ctx.restore();
  glow(ctx,x,y,radius*3.4,[[0,'#fffdefff'],[.29,'#fffde8ff'],[.32,'#fff0acdf'],[.46,'#ffdb7d9c'],[1,'#ffd07800']]);
  // Airborne seeds and pollen catch the light at different depths.
  for (let i = 0; i < 65; i++) {
    const depth = noise(i + 88), px = w * fraction(noise(i) + t * .10) + Math.sin(i + t*5)*8*scale;
    const py = h * fraction(noise(i + 22) - t*(.12 + .17*depth) + 1);
    ctx.globalAlpha = .35 + .45 * depth; ctx.fillStyle = '#fff5b4';
    ctx.beginPath(); ctx.ellipse(px,py,scale*(1+depth*3),scale*(.8+depth),i+t*2,0,tau); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function flower(ctx, x, y, r, opening, angle) {
  if (opening <= 0) return;
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  const spread = .19 + .81 * opening;
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.rotate(i*tau/5); ctx.scale(r*spread,r*(.45+.55*opening));
    const petal=ctx.createLinearGradient(0,0,0,-1);
    petal.addColorStop(0,'#ce5472'); petal.addColorStop(.48,'#f5a2b3'); petal.addColorStop(1,'#fff2e8');
    ctx.fillStyle=petal; ctx.beginPath(); ctx.moveTo(0,.10);
    ctx.bezierCurveTo(-.39,-.16,-.51,-.84,-.18,-1);
    ctx.quadraticCurveTo(-.07,-1.06,0,-.90); ctx.quadraticCurveTo(.18,-1.1,.31,-.91);
    ctx.bezierCurveTo(.52,-.65,.33,-.12,0,.10); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle='#ffdf8d';
  for(let i=0;i<7;i++){const a=i*tau/7;ctx.beginPath();ctx.arc(Math.cos(a)*r*.17,Math.sin(a)*r*.17,r*.055,0,tau);ctx.fill();}
  ctx.restore();
}

function spring(ctx,w,h,t,scale) {
  const bloom=ease(t/.82);
  glow(ctx,0,h*.8,h*.64,[[0,'#e79ca871'],[1,'#ffc4ce00']]);
  glow(ctx,w,h*.2,h*.50,[[0,'#ffe0d688'],[1,'#ffeacf00']]);
  // Tapered branches carry alternating sprays. Buds open outwards from the base.
  for (const mirror of [false,true]) {
    ctx.save();
    ctx.translate(mirror?w:0,mirror?h*.19:h*.91);
    ctx.scale(mirror?-1:1,mirror?-1:1);
    const span=Math.min(w*(mirror?.37:.45),h*.72), height=h*(mirror?.26:.36);
    ctx.fillStyle='#70504a';ctx.beginPath();ctx.moveTo(-12,8*scale);
    ctx.bezierCurveTo(span*.32,-height*.08,span*.59,-height*.78,span,-height);
    ctx.bezierCurveTo(span*.66,-height*.76,span*.27,-height*.02,-12,21*scale);ctx.fill();
    for(let i=0;i<16;i++){
      const u=(i+.55)/17, bx=span*u, by=-height*(u*u*(3-2*u))*.98;
      const side=i%3===0?1:-1;
      const ex=bx+span*(.04+.06*noise(i+3)), ey=by+side*height*(.14+.22*noise(i+28));
      ctx.strokeStyle='#80594e';ctx.lineWidth=scale*(2.5-u);ctx.beginPath();ctx.moveTo(bx,by);
      ctx.quadraticCurveTo(ex,by+(ey-by)*.28,ex,ey);ctx.stroke();
      for(let j=0;j<3;j++){
        const delay=u*.37+j*.045, open=ease((bloom-delay)/.36);
        const k=.45+.26*j, fx=bx+(ex-bx)*(1-(1-k)**2)+scale*(j%2?3:-2), fy=by+(ey-by)*k*k;
        const r=scale*(9+noise(i*13+j)*10)*(mirror?.85:1);
        ctx.fillStyle='#a0b962';ctx.beginPath();ctx.ellipse(fx+r*.40,fy+r*.31,r*.6,r*.16,-.45,0,tau);ctx.fill();
        flower(ctx,fx,fy,r,open,i*2.1+j*.8);
      }
    }
    ctx.restore();
  }
  for(let i=0;i<28;i++){
    const x=w*fraction(noise(i+33)+t*.22), y=h*fraction(noise(i+78)+t*.35);
    ctx.fillStyle=i%3?'#ffdae3':'#ef9ab3';ctx.beginPath();
    ctx.ellipse(x,y,scale*(3+noise(i)*4),scale*2.3,i+4*t,0,tau);ctx.fill();
  }
}

function leafSprite(ctx, variant) {
  // Draw in a 64-unit square, with a lit blade, shadowed fold, stem and veins.
  const colors=[['#fff09a','#e6ae27','#b46812'],['#ffd975','#de8c27','#a44d17'],['#ffdb49','#ce9022','#985b14']][variant];
  const blade=new Path2D(variant===1
    ? 'M0 24 Q-4 15 -19 12 L-15 5 L-25 -3 L-16 -5 L-19 -18 L-7 -12 L0 -28 L5 -14 L15 -19 L13 -8 L23 -9 L17 2 L23 6 Q12 11 0 24Z'
    : 'M0 23 C-18 12 -21 0 -15 -12 Q-6 -18 1 -27 Q19 -10 16 3 Q11 17 0 23Z');
  const shade=ctx.createLinearGradient(-17,-12,18,9);
  shade.addColorStop(0,colors[0]);shade.addColorStop(.52,colors[1]);shade.addColorStop(1,colors[2]);
  ctx.fillStyle=shade;ctx.fill(blade);
  ctx.lineWidth=1;ctx.strokeStyle=colors[2];ctx.stroke(blade);
  ctx.beginPath();ctx.moveTo(-3,30);ctx.quadraticCurveTo(3,18,1,-23);ctx.stroke();
  ctx.save();ctx.clip(blade);ctx.strokeStyle='#fff1a1';ctx.lineWidth=.95;
  for(let j=0;j<4;j++){const y=15-j*8;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(-14,y-12);ctx.moveTo(1,y-2);ctx.lineTo(14,y-14);ctx.stroke();}
  ctx.restore();
}
function crystal(ctx, variant) {
  ctx.strokeStyle=variant===1?'#d2edff':'#fbfdff';ctx.lineWidth=2.1;ctx.lineCap='round';
  for(let i=0;i<6;i++){
    ctx.rotate(tau/6);ctx.beginPath();ctx.moveTo(0,1);ctx.lineTo(0,-25);
    for(const y of [-9,-16]){ctx.moveTo(-5,y-5);ctx.lineTo(0,y);ctx.lineTo(5,y-5);}
    ctx.stroke();
  }
}

function sprites(paint) {
  return [0,1,2].map(variant=>{
    const stamp=document.createElement('canvas');stamp.width=stamp.height=96;
    const ctx=stamp.getContext('2d');ctx.translate(48,48);ctx.scale(1.45,1.45);paint(ctx,variant);return stamp;
  });
}
function falling(ctx,w,h,t,scale,snow,stamps) {
  const count=snow?240:64;
  const haze=ctx.createLinearGradient(0,0,w*.25,h);
  haze.addColorStop(0,snow?'#6585a394':'#e6a44572');haze.addColorStop(.52,snow?'#8daab32a':'#fac86e1c');haze.addColorStop(1,'#ffffff00');
  ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
  for(let i=0;i<count;i++){
    const depth=noise(i+611), fall=t*(.55+.94*depth);
    const x=(fraction(noise(i+23)+fall*(snow?.08:.24))*1.18-.09)*w + Math.sin(i+t*(snow?5:10))*scale*(6+19*depth);
    const y=(fraction(noise(i+77)+fall)*1.24-.12)*h;
    ctx.globalAlpha=.45+.52*depth;
    if(snow && depth<.8){
      ctx.fillStyle='#f8fcff';ctx.beginPath();ctx.arc(x,y,(.8+depth*3.4)*scale,0,tau);ctx.fill();continue;
    }
    if(snow && i%11===0){
      glow(ctx,x,y,scale*(6+depth*8),[[0,'#fffffff0'],[.27,'#ffffffc8'],[1,'#ffffff00']]);
      continue;
    }
    const size=scale*(snow?13+depth**6*36:13+depth**2*43);
    ctx.save();ctx.translate(x,y);ctx.rotate(snow?i+t*(i%2?1:-1):i+fall*(i%2?4:-3));
    if(!snow)ctx.scale(.30+.70*Math.abs(Math.cos(i+fall*5)),1);
    ctx.drawImage(stamps[i%3],-size/2,-size/2,size,size);ctx.restore();
  }
  ctx.globalAlpha=1;
}

export function drawSeason(canvas,season,duration,reduced) {
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const stamps=season>=2?sprites(season===2?leafSprite:crystal):null;
  const rays=season===1?sunRays():null;
  const start=performance.now();let request;
  function paint(now){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio||1,1.75);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const t=reduced ? .74 : clamp((now-start)/duration);
    const scale=Math.max(.65,Math.min(1.55,Math.min(w,h)/660));
    if(season===0)spring(ctx,w,h,t,scale);
    else if(season===1)sunlight(ctx,w,h,t,scale,rays);
    else falling(ctx,w,h,t,scale,season===3,stamps);
    if(!reduced&&t<1)request=requestAnimationFrame(paint);
  }
  paint(start);
  return ()=>cancelAnimationFrame(request);
}
