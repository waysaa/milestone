import {calendar,seasons,weathers} from './calendar.js';

export const climateChoices={
  season:['auto','0','1','2','3'],weather:['auto','0','1','2','3','4','5','6'],
  speed:['1','2','5'],climateSpeed:['1','2','4','5','10']
};
export function climateControls(state,label,enabled=true,seasonIndex,weatherIndex){
  const {season,weather,speed,climateSpeed}=state;
  const {day,hour,season:calendarSeason,weather:calendarWeather}=clockCalendar(state);
  return {season,weather,speed,climateSpeed,label,enabled,seasonIndex:seasonIndex??calendarSeason,weatherIndex:weatherIndex??calendarWeather,day,time:formatTime(hour)};
}
export function readClock(storage, initial){
  const state={time:0,env:0,offset:0,dayOffset:0,dragMode:'rotate',season:'auto',weather:'auto',speed:'2',climateSpeed:'5',
    paused:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false};
  const preferences=globalThis.window?.frameElement?.eraInitialPreferences;
  if(!storage&&!initial&&!preferences)return state;
  try{
    const remembered=initial??(storage?JSON.parse(localStorage.getItem(storage)||'{}'):{});
    const saved={...remembered,...preferences,dragMode:preferences?.drag??remembered.dragMode};
    for(const key of ['time','env','offset'])if(Number.isFinite(saved[key])&&saved[key]>=0)state[key]=saved[key];
    for(const [key,values] of Object.entries({...climateChoices,dragMode:['rotate','pan']}))if(values.includes(saved[key]))state[key]=saved[key];
    if(Number.isSafeInteger(saved.dayOffset))state.dayOffset=saved.dayOffset;
    if(typeof saved.paused==='boolean')state.paused=saved.paused;
  }catch{}
  return state;
}
export function saveClock(storage,state){if(!storage)return;try{localStorage.setItem(storage,JSON.stringify(state));}catch{}}
export function jumpTo(state,hour,day=clockCalendar(state).day){
  state.offset=((hour-10.3-state.env*24/700)%24+24)%24;
  state.dayOffset=(state.dayOffset??0)+day-clockCalendar(state).day;
}
export function clockCalendar(state){
  return calendar(state.env,state,(10.3+state.offset)%24);
}
function formatTime(hour){
  const mins=Math.floor(hour*60+1e-7)%1440;
  return String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
export function clockLabel({year,seasonDay,hour,season,weather}){
  return '第 '+year+' 年 · 第 '+seasonDay+' 天 · '+seasons[season]+' · '+weathers[weather]+' · '+formatTime(hour);
}
export function advanceClock(state,dt){
  if(!state.paused){state.time+=dt*Number(state.speed);state.env+=dt*Number(state.climateSpeed);}
}
