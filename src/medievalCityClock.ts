import {advanceEnvironment,lifeSpeed,type EnvironmentState} from './environment.ts';
/** Only nonvisual saved clocks are shared with other eras. City camera and
 * traffic remain independent; comparison and background views never write time. */
export function stepCityClock(environment:EnvironmentState,lifeSeconds:number,dt:number,state:{paused:boolean;visible:boolean;compare:boolean}){
 if(state.paused||!state.visible||state.compare||!Number.isFinite(dt)||dt<=0)return lifeSeconds;
 const seconds=Math.min(dt,2);advanceEnvironment(environment,seconds,true);return lifeSeconds+seconds*lifeSpeed(environment);
}
