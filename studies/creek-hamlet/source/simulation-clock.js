import {calendar,seasons,weathers} from './calendar.js';

export const climateChoices={
  season:['auto','0','1','2','3'],weather:['auto','0','1','2','3','4'],
  speed:['1','2','5'],climateSpeed:['1','5','10']
};
export function climateControls(state,label,enabled=true){
  const {season,weather,speed,climateSpeed}=state;
  return {season,weather,speed,climateSpeed,label,enabled};
}
export function readClock(storage, initial){
  const state={time:0,env:0,offset:0,dragMode:'rotate',season:'auto',weather:'auto',speed:'2',climateSpeed:'5',
    paused:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false};
  if(!storage&&!initial)return state;
  try{
    const saved=initial??JSON.parse(localStorage.getItem(storage)||'{}');
    for(const key of ['time','env','offset'])if(Number.isFinite(saved[key])&&saved[key]>=0)state[key]=saved[key];
    for(const [key,values] of Object.entries({...climateChoices,dragMode:['rotate','pan']}))if(values.includes(saved[key]))state[key]=saved[key];
    if(typeof saved.paused==='boolean')state.paused=saved.paused;
  }catch{}
  return state;
}
export function saveClock(storage,state){if(!storage)return;try{localStorage.setItem(storage,JSON.stringify(state));}catch{}}
export function jumpTo(state,hour){state.offset=((hour-10.3-state.env*24/700)%24+24)%24;}
export function clockCalendar(state){
  const info=calendar(state.env,state,10.3+state.offset);
  info.day=Math.floor(((10.3+state.offset)%24+state.env*24/700)/24)+1;
  return info;
}
export function clockLabel({day,hour,season,weather}){
  const mins=Math.floor(hour*60+1e-7)%1440;
  return '第 '+day+' 天 · '+seasons[season]+' · '+weathers[weather]+' · '+String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
export function advanceClock(state,dt){
  if(!state.paused){state.time+=dt*Number(state.speed);state.env+=dt*Number(state.climateSpeed);}
}
