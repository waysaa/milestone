export const evolutionRoutes = {
  ancient: {title: '城门初开', accent: '#f9cc86', bright: '#fff0bb', color: '#c76c40', dark: '#211917', duration: 4800},
  medieval: {title: '扬帆出港', accent: '#97e9d9', bright: '#fff0be', color: '#3da7a1', dark: '#0d242b', duration: 4900},
  sailing: {title: '铁道初鸣', accent: '#ffd098', bright: '#fff4d0', color: '#d57b51', dark: '#27222a', duration: 5000},
  industrial: {title: '万家灯火', accent: '#a7deff', bright: '#ffedc8', color: '#ed8589', dark: '#141b37', duration: 5250},
};

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ramp = (time, start, end) => clamp((time - start) / (end - start));
const smooth = t => t * t * (3 - 2 * t);
const mix = (start, end, t) => start + (end - start) * t;
const random = seed => ((Math.sin(seed * 373.83 + 48.17) * 41809.27) % 1 + 1) % 1;

function path(ctx, points, {fill, stroke, width = 1, alpha = 1}) {
  if (alpha <= 0) return;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.globalAlpha = alpha;
  if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  ctx.globalAlpha = 1;
}

function light(ctx, x, y, radius, color, opacity) {
  if (opacity <= 0 || radius <= 0) return;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(.22, color + '91');
  gradient.addColorStop(1, color + '00');
  ctx.globalAlpha = opacity;
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function fireworks(ctx, w, h, scale, time, route) {
  const bursts = [
    [.16, .25, .39, 68, '#a5e9ff'], [.8, .24, .42, 75, '#ffa79d'],
    [.38, .13, .50, 61, '#ffda88'], [.65, .11, .54, 55, '#fce8ff'],
    [.095, .51, .58, 56, '#ffcd90'], [.9, .49, .61, 68, '#94e9e0'],
    [.24, .28, .66, 79, '#e9b8ff'], [.73, .33, .68, 77, '#a8ddff'],
  ];
  for (const [index, [u, v, moment, radius, color]] of bursts.entries()) {
    const launch = ramp(time, moment - .14, moment), age = (time - moment) / .28;
    const x = w * u, y = h * v, size = scale * radius;
    if (age <= 0 && launch > 0) {
      const head = mix(h * .79, y, smooth(launch));
      const tail = head + Math.min(h * .11, (head - y) * .29 + 4);
      path(ctx, [[x, head], [x - size * .14, tail]], {stroke: color, alpha: Math.sin(launch * Math.PI) * .9, width: 1.8});
      light(ctx, x, head, scale * 15, color, .8);
    }
    if (age < 0 || age >= 1) continue;
    light(ctx, x, y, size * .85, color, Math.max(0, 1 - age * 3) * .85);
    const spread = 1 - (1 - age) ** 3;
    for (let j = 0; j < 39; j++) {
      const angle = j / 39 * Math.PI * 2 + random(index + j * 214) * .27;
      const speed = size * (.57 + random(j * 3 + index * 99) * .67);
      const dx = Math.cos(angle) * speed, dy = Math.sin(angle) * speed;
      const tail = Math.max(0, spread - .09 - random(j + 20) * .18);
      const head = [x + dx * spread, y + dy * spread + age ** 2 * size * .35];
      path(ctx, [[x + dx * tail, y + dy * tail + age ** 2 * size * .29], head],
        {stroke: j % 7 ? color : route.bright, width: 1.1 + j % 3 * .42, alpha: (1 - age) ** 1.1 * .97});
    }
  }
}

// Feather the edges of the illustration once so the seed's actual landmark
// stays visible behind the illuminated page.
function mountPlate(image) {
  const art=document.createElement('canvas'), w=art.width=image.naturalWidth, h=art.height=image.naturalHeight;
  const ctx=art.getContext('2d');
  ctx.drawImage(image,0,0);ctx.globalCompositeOperation='destination-in';
  const horizontal=ctx.createLinearGradient(0,0,w,0);
  for(const [p,a] of [[0,0],[.18,.04],[.44,.62],[.62,1],[.95,1],[1,.74]])horizontal.addColorStop(p,'rgba(0,0,0,'+a+')');
  ctx.fillStyle=horizontal;ctx.fillRect(0,0,w,h);
  const vertical=ctx.createLinearGradient(0,0,0,h);
  for(const [p,a] of [[0,0],[.14,.42],[.31,1],[.88,1],[1,0]])vertical.addColorStop(p,'rgba(0,0,0,'+a+')');
  ctx.fillStyle=vertical;ctx.fillRect(0,0,w,h);return art;
}

function border(ctx,w,h,scale,t,route) {
  const show=smooth(ramp(t,.11,.52)),inset=Math.min(w,h)*.045;
  const length=Math.min(w*.27,230*scale)*show;
  if(!length)return;
  for(const left of [true,false])for(const top of [true,false]){
    ctx.save();ctx.translate(left?inset:w-inset,top?inset:h-inset);ctx.scale(left?1:-1,top?1:-1);
    const metal=ctx.createLinearGradient(0,0,length,0);
    metal.addColorStop(0,route.accent+'a8');metal.addColorStop(.57,route.bright+'6e');metal.addColorStop(1,route.accent+'00');
    ctx.strokeStyle=metal;ctx.lineWidth=.85*scale;ctx.beginPath();ctx.moveTo(0,24*scale);ctx.lineTo(0,0);ctx.lineTo(length,0);ctx.stroke();
    ctx.scale(scale,scale);ctx.strokeStyle=route.accent+'9a';ctx.lineWidth=.8;ctx.beginPath();
    ctx.moveTo(3,15);ctx.lineTo(3,8);ctx.quadraticCurveTo(7,8,8,3);ctx.lineTo(30,3);ctx.stroke();
    path(ctx,[[10,9],[14,7.5],[18,9],[14,10.5]],{fill:route.bright,alpha:show*.8});
    ctx.restore();
  }
}

function pennants(ctx,w,h,s,t,route) {
  const reveal=smooth(ramp(t,.12,.51));
  for(const side of [-1,1]){
    ctx.save();ctx.translate(side===1?0:w,0);ctx.scale(side,1);
    const end=w*.34, y=u=>h*(.093+.10*Math.sin(Math.PI*u*.82)-.03*u);
    const points=Array.from({length:33},(_,i)=>{const u=i/32*reveal;return [u*end,y(u)];});
    path(ctx,points,{stroke:'#674338',width:2*s,alpha:reveal});
    path(ctx,points.map(([x,py])=>[x,py-s]),{stroke:'#ffe6aa',width:.9*s,alpha:reveal*.84});
    for(let i=0;i<9;i++){
      const u=(i+.45)/9,unfold=smooth(ramp(reveal,u-.07,u+.09));
      if(!unfold)continue;
      const x=end*u,py=y(u),size=Math.min(end/14,18*s);
      ctx.save();ctx.translate(x,py);ctx.rotate(.12*Math.sin(t*12+i*.83));ctx.scale(size,size*unfold);
      const fabric=ctx.createLinearGradient(-.58,0,.58,.1);
      const colors=i%3?['#782f37','#e98c6b','#963d3c']:['#987137','#f7da93','#b88d45'];
      colors.forEach((c,j)=>fabric.addColorStop(j/2,c));ctx.fillStyle=fabric;
      ctx.beginPath();ctx.moveTo(-.57,0);ctx.quadraticCurveTo(0,.12,.55,0);
      ctx.lineTo(.46,1.27);ctx.lineTo(.05,1.64);ctx.lineTo(-.41,1.37);ctx.closePath();ctx.fill();
      path(ctx,[[-.39,.13],[-.27,1.24],[.05,1.45],[.34,1.18],[.42,.11]],{stroke:'#ffe9a7',width:.045,alpha:.86});
      path(ctx,[[0,.46],[.15,.74],[0,1.05],[-.15,.74]],{fill:route.bright,alpha:.9});ctx.restore();
    }
    ctx.restore();
  }
}

// A mariner's rose is engraved into the lower margin as the sails come into view.
function compass(ctx,w,h,scale,t,route) {
  const reveal=smooth(ramp(t,.2,.71)), radius=Math.min(w*.074,45*scale);
  if(!reveal)return;
  ctx.save();ctx.translate(w*.15,h*.78);ctx.rotate(-.18*(1-reveal)-.10);
  const color=route.bright;ctx.lineWidth=.85*scale;
  for(const ring of [1,1.12]){
    ctx.strokeStyle=route.accent+'b0';ctx.beginPath();
    ctx.arc(0,0,radius*ring,-Math.PI*.5,-Math.PI*.5+Math.PI*2*reveal);ctx.stroke();
  }
  for(let i=0;i<48*reveal;i++){
    ctx.save();ctx.rotate(i*Math.PI/24);
    path(ctx,[[0,-radius],[0,-radius*(i%4?1.045:1.11)]],{stroke:color,alpha:reveal*.72,width:scale*.82});ctx.restore();
  }
  const needle=radius*(.6+.37*reveal);
  for(let i=0;i<8;i++){
    ctx.save();ctx.rotate(i*Math.PI/4);const length=needle*(i%2?.60:1);
    path(ctx,[[0,-length],[needle*.11,-needle*.11],[0,0]],{fill:color,alpha:.86*reveal});
    path(ctx,[[0,-length],[-needle*.11,-needle*.11],[0,0]],{fill:'#376769',stroke:color,width:.55,alpha:.74*reveal});ctx.restore();
  }
  light(ctx,0,0,5*scale,color,reveal);ctx.restore();
}

function railSignal(ctx,w,h,scale,t,route) {
  const reach=smooth(ramp(t,.18,.72)),span=w*.29,baseY=h*.83;
  // Telegraph wire, cantilever and a pair of lamps, drawn in the margin.
  ctx.save();ctx.translate(w*.075,baseY);
  const posts=[0,.46,.82];
  for(const u of posts){
    if(u>reach)continue;
    const x=span*u,y=-scale*(29-17*u);
    path(ctx,[[x,scale*11],[x,y-5*scale]],{stroke:route.accent,alpha:.63,width:1.6*scale});
    path(ctx,[[x-5*scale,y],[x+6*scale,y]],{stroke:route.bright,alpha:.75,width:scale});
    light(ctx,x,y-4*scale,6*scale,route.bright,smooth(ramp(t,.26+u*.36,.42+u*.36)));
  }
  for(let i=0;i<posts.length-1;i++){
    const u=posts[i],v=posts[i+1],amount=clamp((reach-u)/(v-u));
    if(!amount)continue;
    const points=Array.from({length:21},(_,n)=>{
      const p=n/20*amount,q=mix(u,v,p);
      return [q*span,-scale*(29-17*q)+7*scale*Math.sin(p*Math.PI)];
    });
    path(ctx,points,{stroke:route.accent,width:scale*.8,alpha:.73});
  }
  ctx.restore();
}

// Deform the painted cloth between its fixed attachment points. Each vertical
// strip is stretched above and below the fold, keeping the outside edges joined.
function billow(ctx,plate,x,y,w,h,amplitude,phase) {
  const sx=plate.width/1000, sy=plate.height/667, half=h/2;
  const slices=32, strip=w/slices;
  ctx.clearRect(x,y,w,h);
  for(let i=0;i<slices;i++){
    const u=(i+.5)/slices, left=x+i*strip;
    const fold=Math.sin(u*Math.PI)**2*Math.sin(u*8-phase)*amplitude;
    const sourceWidth=(strip+.12)*sx;
    ctx.drawImage(plate,left*sx,y*sy,sourceWidth,half*sy,left,y,strip+.12,half+fold);
    ctx.drawImage(plate,left*sx,(y+half)*sy,sourceWidth,half*sy,left,y+half+fold,strip+.12,half-fold);
  }
}

// The painted vignette and its moving details share these illustration coordinates.
function wake(ctx,t) {
  for(let i=0;i<37;i++){
    const age=(t*1.4+random(i+28))%1, x=492+random(i)*287+age*169;
    const y=535+random(i+110)*27+age*36;
    const length=6+age*24;
    ctx.strokeStyle=i%3?'#b3e5d8':'#ffeba6';ctx.globalAlpha=Math.sin(Math.PI*age)*.63;
    ctx.lineWidth=.9+age;ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x-length*.4,y+2,x-length*.68,y-2,x-length,y+1);ctx.stroke();
  }
  ctx.globalAlpha=1;
  light(ctx,118,304,9,'#ffe3a3',.60+.32*Math.sin(t*10));
}
function steam(ctx,t) {
  for(let i=0;i<23;i++){
    const age=(random(i+57)+t*1.1)%1;
    const x=546+age*193+Math.sin(i+age*7)*18*age, y=138-age*90-Math.sin(age*Math.PI)*23;
    light(ctx,x,y,6+age*30,'#fff3dd',Math.sin(Math.PI*age)*.46);
  }
  light(ctx,493,213,52,'#ffda88',.49+.12*Math.sin(t*14));
  light(ctx,493,213,13,'#fff7c5',.82);
}
function reflections(ctx,t) {
  for(const [x,y,when] of [[560,355,.20],[652,303,.28],[706,243,.35],[788,218,.38],[847,87,.47],[938,239,.51]]){
    const power=smooth(ramp(t,when,when+.13));
    light(ctx,x,y,17,'#ffe3ac',power*.56);
  }
  for(let i=0;i<55;i++){
    const x=450+random(i)*508, y=513+random(i+30)*96;
    const flicker=.5+.5*Math.sin(t*14+i*3.1), length=2+10*random(i+4);
    path(ctx,[[x-length,y],[x,y+.6],[x+length*.76,y]],
      {stroke:i%4?'#ffcb80':'#96dedb',width:1.15,alpha:.18+.49*flicker});
  }
}

export function drawEvolution(canvas,from,reduced,image) {
  const route=evolutionRoutes[from], ctx=canvas.getContext('2d');
  if(!ctx)return ()=>{};
  const start=performance.now();
  let plate, request;
  function draw(now){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.ceil(w*dpr)||canvas.height!==Math.ceil(h*dpr)){
      canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const t=reduced ? .69 : clamp((now-start)/route.duration);
    const reveal=reduced?1:smooth(ramp(t,.08,.63));
    const scale=clamp(Math.min(w,h)/660,.58,1.7);
    const portrait=w<h*.88;
    const width=(portrait?Math.min(w*1.50,h*1.04):Math.min(w*.88,h*1.46))*(1.055-.055*reveal);
    const height=width*(plate?plate.height/plate.width:2/3);
    const x=portrait?w*.48-width*.64:w-width*.99;
    const y=h*(portrait?1.015:1.025)-height+(1-reveal)*h*.045;
    if(plate){
      ctx.save();ctx.translate(x,y);ctx.scale(width/1000,height/667);
      ctx.globalAlpha=reveal;ctx.drawImage(plate,0,0,1000,667);
      if(!reduced && from==='ancient'){
        billow(ctx,plate,410,16,177,128,6,t*17);
        billow(ctx,plate,786,14,131,91,4,t*16+.8);
      }
      if(!reduced && from==='medieval'){
        billow(ctx,plate,625,93,243,139,4.5,t*9);
        billow(ctx,plate,864,128,124,160,6,t*17);
      }
      ctx.restore();
    }
    if(reveal){
      ctx.save();ctx.translate(x,y);ctx.scale(width/1000,height/667);
      if(from==='ancient'){
        for(const x of [614,870])light(ctx,x,319,25,'#ffd787',.44+.16*Math.sin(t*19+x));
      }
      if(from==='medieval')wake(ctx,t);
      if(from==='sailing')steam(ctx,t);
      if(from==='industrial')reflections(ctx,t);
      ctx.restore();
    }
    if(from==='ancient')pennants(ctx,w,h,scale,t,route);
    if(from==='medieval')compass(ctx,w,h,scale,t,route);
    if(from==='sailing')railSignal(ctx,w,h,scale,t,route);
    if(from==='industrial')fireworks(ctx,w,h*.82,scale,t,route);
    border(ctx,w,h,scale,t,route);
    if(!reduced&&t<1)request=requestAnimationFrame(draw);
  }
  const redraw=()=>{cancelAnimationFrame(request);request=requestAnimationFrame(draw);};
  image.onload=()=>{plate=mountPlate(image);redraw();};
  if(image.complete && image.naturalWidth)plate=mountPlate(image);
  window.addEventListener('resize',redraw);redraw();
  return ()=>{
    image.onload=null;cancelAnimationFrame(request);window.removeEventListener('resize',redraw);
    ctx.clearRect(0,0,canvas.width,canvas.height);
  };
}
