import {useEffect,useState} from 'react';
import {VISUAL_STYLE_KEY,VISUAL_STYLE_TABS,resolveVisualStyle,type VisualStyle} from './visualStyleState';
export {VISUAL_STYLE_KEY,resolveVisualStyle,type VisualStyle} from './visualStyleState';
export function useVisualStyle(){
 const[style,setStyle]=useState<VisualStyle>(()=>{try{return resolveVisualStyle(new URLSearchParams(location.search).get('style'),localStorage.getItem(VISUAL_STYLE_KEY));}catch{return'pixel';}});
 useEffect(()=>{try{localStorage.setItem(VISUAL_STYLE_KEY,style);}catch{}const url=new URL(location.href);url.searchParams.set('style',style);history.replaceState(null,'',url);},[style]);
 return[style,setStyle]as const;
}
export function StyleSwitcher({style,onChange}:{style:VisualStyle;onChange:(style:VisualStyle)=>void}){
 const tabs=VISUAL_STYLE_TABS;
 return <div className="style-switcher" role="tablist" aria-label="世界与画面">{tabs.map(([value,label],index)=><button key={value} role="tab" aria-selected={style===value} aria-pressed={style===value} tabIndex={style===value?0:-1} onClick={()=>onChange(value)} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;onChange(tabs[next][0]);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.style-switcher [aria-selected=true]')?.focus());}}>{label}</button>)}</div>;
}
