import * as T from 'three';
import {readClock,saveClock,advanceClock,clockCalendar,clockLabel,climateControls,jumpTo} from './simulation-clock.js';
import {rainField} from './rain-field.js';

export function outdoorClimate(world,key,applyLighting,initial){
  const state=readClock(key,initial),rain=rainField(world),save=()=>saveClock(key,state);
  let info,label='',lightingKey='',lastSave=0;
  const onHidden=()=>{if(document.hidden)save();};
  const climate={
    dispose(){save();removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onHidden);},
    state,sync:()=>{},controls:(enabled=true)=>climateControls(state,label,enabled),
    set(field,value){state[field]=value;save();refresh();},
    pause(){state.paused=!state.paused;save();},
    jump(hour){jumpTo(state,hour);save();refresh();},
    advance(dt){advanceClock(state,dt);refresh();if(state.env-lastSave>=25){lastSave=state.env;save();}},
  };
  function refresh(){
    info=clockCalendar(state);
    const rainfall=[0,0,.31,1,0][info.weather];
    rain(state.time,rainfall);
    const signature=[Math.floor(info.hour*12),info.season,info.weather].join('/');
    if(signature!==lightingKey){
      lightingKey=signature;
      const altitude=Math.sin((info.hour-6)*Math.PI/12);
      const dusk=1-T.MathUtils.smoothstep(altitude,-.19,.34);
      const night=1-T.MathUtils.smoothstep(altitude,-.44,-.04);
      applyLighting({...info,altitude,dusk,night,rainfall,foggy:info.weather===4,cloud:[0,.48,.72,.94,.82][info.weather]});
    }
    const next=clockLabel(info);if(label!==next){label=next;climate.sync();}
  }
  addEventListener('pagehide',save);document.addEventListener('visibilitychange',onHidden);
  refresh();return climate;
}
