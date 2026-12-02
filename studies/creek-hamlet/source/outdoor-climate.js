import {setWinter} from './winter-surface.js';
import * as T from 'three';
import {readClock,saveClock,advanceClock,clockCalendar,clockLabel,climateControls,jumpTo} from './simulation-clock.js';
import {rainIntensity,snowIntensity} from './calendar.js';
import {rainField,snowField} from './rain-field.js';
import {seasonTransition} from './season-transition.js';

export function outdoorClimate(world,key,applyLighting,initial,insects){
  const state=readClock(key,initial),rain=rainField(world),snow=snowField(world),save=()=>saveClock(key,state);
  const seasons=seasonTransition();
  let info,visual,label='',lastSave=0;
  const onHidden=()=>{if(document.hidden)save();};
  const climate={
    dispose(){seasons.dispose();save();removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onHidden);},
    get hour(){return info.hour;},state,sync:()=>{},controls:(enabled=true)=>climateControls(state,label,enabled,visual.season),
    set(field,value){
      if(field==='season'||field==='weather')seasons.cancelPreview();
      state[field]=value;save();refresh();
    },
    previewSeason(season){seasons.previewSeason(state,season);refresh();},
    pause(){state.paused=!state.paused;save();},
    jump(hour,day){seasons.cancelPreview();jumpTo(state,hour,day);save();refresh();},
    advance(dt){advanceClock(state,dt);refresh();if(state.env-lastSave>=25){lastSave=state.env;save();}},
  };
  function refresh(){
    const previous=visual;
    info=clockCalendar(state);
    visual=seasons.sample(info);
    const {season,weather}=visual;
    const rainfall=rainIntensity(weather),snowfall=snowIntensity(weather);
    rain(state.time,rainfall);snow(state.time,snowfall);insects?.(state.time,info.hour,Math.max(rainfall,snowfall));
    if(!previous||previous.hour!==visual.hour||previous.season!==season||previous.weather!==weather){
      if(previous?.season!==season)setWinter(season);
      const altitude=Math.sin((info.hour-6)*Math.PI/12);
      const dusk=1-T.MathUtils.clamp((altitude+.19)/.53,0,1);
      const night=1-T.MathUtils.clamp((altitude+.44)/.40,0,1);
      applyLighting({...visual,altitude,dusk,night,rainfall,foggy:weather===4,cloud:[0,.48,.72,.94,.82,.56,.87][weather]});
    }
    const next=clockLabel(visual);if(label!==next){label=next;climate.sync();}
  }
  addEventListener('pagehide',save);document.addEventListener('visibilitychange',onHidden);
  refresh();return climate;
}
