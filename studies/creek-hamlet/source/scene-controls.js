import {climateChoices} from './simulation-clock.js';
import {MOUSE,TOUCH} from 'three';
import './season-transition.css';

export function setReviewDragMode(controls,mode){
  if(!controls)return;
  controls.mouseButtons.LEFT=mode==='pan'?MOUSE.PAN:MOUSE.ROTATE;
  controls.touches.ONE=mode==='pan'?TOUCH.PAN:TOUCH.ROTATE;
}

export function connectSceneControls(state,actions){
  const origin=location.protocol==='file:'?'*':location.origin;
  function sync(){parent.postMessage({type:'era-controls',...state()},origin);}
  addEventListener('message',event=>{
    if(event.source!==parent||event.origin!==(origin==='*'?'null':origin)||event.data?.type!=='era-command')return;
    const action=event.data.action,current=state();
    if(current.live===false)return;
    if(action==='preferences'){
      const prefs=event.data.value;
      if(!prefs)return;
      if(['pan','rotate'].includes(prefs.drag)&&prefs.drag!==current.drag)actions.drag(prefs.drag);
      if(typeof prefs.paused==='boolean'&&prefs.paused!==current.paused)actions.pause();
      if(typeof __TOWN_PRODUCTION__ === 'undefined'){
        for(const [field,allowed] of Object.entries(climateChoices)){
          if(current.climate?.enabled&&allowed.includes(prefs[field])&&prefs[field]!==current.climate[field])actions.climate(field,prefs[field]);
        }
      }
      sync();return;
    }
    if(action==='pan'||action==='rotate')actions.drag(action);
    else if(action==='pause')actions.pause();
    else if(action==='in'||action==='out')actions.zoom(action==='in');
    else if(typeof __TOWN_PRODUCTION__ === 'undefined'){
      if(action==='climate'){
        const {field,value}=event.data;
        if(state().climate?.enabled&&Object.hasOwn(climateChoices,field)&&climateChoices[field].includes(value))actions.climate(field,value);
      }else if(action==='clock'){
        const {day,hour}=event.data.value??{};
        if(current.climate?.enabled&&Number.isSafeInteger(day)&&day>=1&&Number.isFinite(hour)&&hour>=0&&hour<24)actions.jump(hour,day);
      }else if(action==='season-preview'){
        const season=event.data.value;
        if(current.climate?.enabled&&Number.isInteger(season)&&season>=0&&season<4)actions.previewSeason(season);
      }
    }
    sync();
  });
  sync();return sync;
}
