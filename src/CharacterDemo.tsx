import {useEffect,useReducer,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowCounterClockwise,Check} from '@phosphor-icons/react';
import {CHARACTER_STEPS,characterStep,shiverStrength} from './characterDemoState';
import './characterDemo.css';
const BASE='/character-demo/';
export function CharacterDemo({active}:{active:boolean}){
 const[step,dispatch]=useReducer(characterStep,0),[ready,setReady]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0),person=useRef<HTMLDivElement>(null);
 const current=CHARACTER_STEPS[step],strength=useRef(shiverStrength(0));
 useEffect(()=>{let cancelled=false;setError(false);setReady(false);const paths=[...Array.from({length:4},(_,i)=>`person-${i}.webp`),'room-empty.webp','room-bed.webp','room-window.webp'];Promise.all(paths.map(path=>new Promise<void>((resolve,reject)=>{const image=new Image();image.onload=()=>image.decode().then(resolve,reject);image.onerror=reject;image.src=BASE+path;}))).then(()=>{if(!cancelled)setReady(true);},()=>{if(!cancelled)setError(true);});return()=>{cancelled=true;};},[retry]);
 // One restrained shiver, never a walk/jump. The amplitude eases to zero as the window closes.
 useEffect(()=>{const node=person.current;if(!node)return;const reduced=matchMedia('(prefers-reduced-motion: reduce)');let frame=0,last=performance.now(),phase=0;
  const tick=(now:number)=>{const dt=Math.min(.05,(now-last)/1000);last=now;if(active&&!document.hidden&&!reduced.matches){const target=shiverStrength(step);strength.current+=(target-strength.current)*(1-Math.exp(-dt*3.5));if(Math.abs(strength.current-target)<.002)strength.current=target;phase+=dt;const envelope=.45+.55*Math.pow(Math.sin(phase*2.2),2),x=Math.sin(phase*70)*1.35*strength.current*envelope,angle=Math.sin(phase*61)*.13*strength.current;node.style.transform=`translateX(${x.toFixed(3)}px) rotate(${angle.toFixed(3)}deg)`;node.dataset.shiverStrength=strength.current.toFixed(3);}else{node.style.transform='none';node.dataset.shiverStrength='0';}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>{cancelAnimationFrame(frame);node.style.transform='none';};
 },[step,active,ready]);
 return <main className="character-demo" data-step={step} aria-label="人物成长体验">
  <header className="character-heading"><span>TIME / 人物小样</span><h1>先过好，这一点点。</h1><p>一个人，一间房。从挡住这阵风开始。</p></header>
  <div className="character-scene" aria-label={`${current.title}：${current.detail}`}>
   {ready?<><img className="character-room" src={`${BASE}room-${current.room}.webp`} alt="简陋的房间" draggable={false}/><div ref={person} className="character-person"><img src={`${BASE}person-${current.person}.webp`} alt={['只穿内裤，抱臂发抖的成年男子','穿上破半袖的男子','穿上破半袖和破裤子的男子','穿好破半袖、破裤子和破鞋的男子'][current.person]} draggable={false}/></div></>:<div className="character-loading" role="status">{error?<><p>人物素材暂时没有加载完整。</p><button onClick={()=>setRetry(n=>n+1)}>重新加载</button></>:'正在打开这间小屋…'}</div>}
   <div className={`character-temperature ${step===5?'is-warm':''}`}>{step===5?'不再漏风':'秋风有点凉'}</div>
  </div>
  <section className="character-controls" aria-label="体验步骤">
   <div className="character-step-copy" aria-live="polite" aria-atomic="true"><span>{String(step).padStart(2,'0')} / 05</span><h2>{current.title}</h2><p>{current.detail}</p></div>
   <ol className="character-steps" aria-label="已获得的物品">{['半袖','裤子','鞋子','床','窗户'].map((label,i)=><li key={label} className={step>i?'is-complete':''}>{step>i?<Check size={12}/>:<span className="character-step-dot"/>}{label}</li>)}</ol>
   <div className="character-buttons"><button className="character-back" onClick={()=>dispatch('back')} disabled={step===0||!ready}><ArrowLeft size={17}/>上一步</button><button className="character-next" onClick={()=>dispatch('next')} disabled={!current.next||!ready}>{current.next?<>下一步：{current.next}<ArrowRight size={18}/></>:<><Check size={18}/>本轮体验完成</>}</button><button className="character-reset" onClick={()=>dispatch('reset')} disabled={step===0||!ready}><ArrowCounterClockwise size={15}/>重新开始</button></div>
   <small>独立演示 · 点击推进 · 不接入真实任务，也不改变小镇存档</small>
  </section>
 </main>;
}
