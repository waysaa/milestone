import {TownIcon} from './TownIcons';
import {TIME_SPEEDS} from './environment';

export function TownSpeedControl({label,ariaLabel,title,value,onChange}:{label:string;ariaLabel:string;title?:string;value:number;onChange:(value:number)=>void}){
 const index=TIME_SPEEDS.findIndex(speed=>speed===value);
 return <label className="town-speed-row" title={title}><span>{label}</span><span className="town-stepper">
  <button type="button" aria-label={'减慢'+label} disabled={index<=0} onClick={()=>onChange(TIME_SPEEDS[index-1])}><TownIcon kind="minus"/></button>
  <select aria-label={ariaLabel} value={value} onChange={event=>onChange(Number(event.target.value))}>{TIME_SPEEDS.map(speed=><option key={speed} value={speed}>{speed}×</option>)}</select>
  <button type="button" aria-label={'加快'+label} disabled={index>=TIME_SPEEDS.length-1} onClick={()=>onChange(TIME_SPEEDS[index+1])}><TownIcon kind="plus"/></button>
 </span></label>;
}
