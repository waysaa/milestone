/** Small smooth crop silhouettes; physical field points remain the saved rows. */
export function paintIllustratedCrop(ctx:CanvasRenderingContext2D,p:{x:number;y:number},scale:number,kind:string,variation:number){
 const grain=['rice','millet','wheat','flax','hemp'].includes(kind),herb=kind==='herbs';
 ctx.save();ctx.translate(p.x,p.y);ctx.lineCap='round';ctx.lineJoin='round';
 if(grain){
  ctx.strokeStyle=kind==='wheat'||kind==='millet'?'#a19045':'#6a8548';ctx.lineWidth=Math.max(.65,scale*.035);
  for(let i=-1;i<=1;i++){const x=i*scale*.08,h=scale*(.28+((variation+i+4)%3)*.035);ctx.beginPath();ctx.moveTo(x,0);ctx.quadraticCurveTo(x-scale*.03,-h*.55,x+scale*.025,-h);ctx.stroke();ctx.fillStyle=kind==='wheat'||kind==='millet'?'#d8bd6d':'#8aa35a';ctx.beginPath();ctx.ellipse(x+scale*.025,-h,scale*.035,scale*.085,-.2,0,Math.PI*2);ctx.fill();}
 }else{
  for(let i=-1;i<=1;i++){ctx.fillStyle=i===0?'#73925a':'#91a36a';ctx.beginPath();ctx.ellipse(i*scale*.07,-scale*.09,scale*.065,scale*.14,i*.65,0,Math.PI*2);ctx.fill();}
  if(herb){ctx.fillStyle='#c5a3bb';for(let i=-1;i<=1;i++){ctx.beginPath();ctx.arc(i*scale*.07,-scale*(.18+(i===0?.05:0)),scale*.035,0,Math.PI*2);ctx.fill();}}
 }
 ctx.restore();
}
