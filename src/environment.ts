import {random} from './random.ts';
export const DAY_SECONDS=1200,SEASON_DAYS=7,YEAR_SECONDS=DAY_SECONDS*SEASON_DAYS*4;
export const SEASONS=['春','夏','秋','冬'] as const;
export const WEATHER=['clear','cloudy','rain','downpour','snow'] as const;
export type Weather=typeof WEATHER[number]|'mist';
export const WEATHER_NAMES:Record<Weather,string>={clear:'晴',cloudy:'多云',mist:'多云',rain:'细雨',downpour:'大雨',snow:'落雪'};
export const TIME_SPEEDS=[.5,1,2,4,5,10,20] as const;
export type EnvironmentState={elapsed:number;running:boolean;weatherOverride:Weather|null;speed?:number};
export function environmentSpeed(state:EnvironmentState){return TIME_SPEEDS.includes(state.speed as typeof TIME_SPEEDS[number])?state.speed!:1;}
export function initialEnvironment():EnvironmentState{return{elapsed:400,running:true,weatherOverride:null};}
export function environmentAt(state:EnvironmentState,seed:number){
 const day=Math.floor(state.elapsed/DAY_SECONDS),hour=(state.elapsed%DAY_SECONDS)/DAY_SECONDS*24,season=Math.floor(day/SEASON_DAYS)%4,year=Math.floor(day/(SEASON_DAYS*4))+1;
 const r=random(seed+Math.floor(state.elapsed/210)*673),v=r();const lists:Weather[][]=[['clear','cloudy','cloudy','rain','rain','downpour'],['clear','clear','cloudy','rain','downpour'],['clear','cloudy','cloudy','cloudy','rain'],['clear','cloudy','cloudy','snow','snow']];
 let weather=state.weatherOverride??lists[season][Math.floor(v*lists[season].length)];if(weather==='mist')weather='cloudy';if(weather==='snow'&&season!==3)weather='rain';if(state.elapsed<600&&state.weatherOverride===null)weather='clear';
 const daylight=Math.max(0,Math.sin((hour-6)/12*Math.PI)),night=hour<5.5||hour>19.5,rain=weather==='rain'?.38:weather==='downpour'?1:0,snow=weather==='snow'?1:0,fog=0;
 const progress=(state.elapsed%(DAY_SECONDS*SEASON_DAYS))/(DAY_SECONDS*SEASON_DAYS),seasonMix=season+Math.max(0,(progress-.93)/.07);
 return{day,hour,season,seasonMix,year,weather,daylight,night,rain,snow,fog,wind:.18+(weather==='downpour'?.7:weather==='cloudy'?.35:.1)+Math.sin(state.elapsed/83)*.08,dayInSeason:day%SEASON_DAYS+1};
}
export type EnvironmentSnapshot=ReturnType<typeof environmentAt>;
export function advanceEnvironment(state:EnvironmentState,seconds:number,visible:boolean){if(state.running&&visible&&Number.isFinite(seconds)&&seconds>0)state.elapsed+=Math.min(seconds,2)*environmentSpeed(state);}
export function setSeason(state:EnvironmentState,season:number){const year=Math.floor(state.elapsed/YEAR_SECONDS),time=state.elapsed%DAY_SECONDS;state.elapsed=year*YEAR_SECONDS+Math.max(0,Math.min(3,season))*SEASON_DAYS*DAY_SECONDS+time;state.running=false;if(state.weatherOverride==='snow'&&season!==3)state.weatherOverride=null;}
export function setHour(state:EnvironmentState,hour:number){state.elapsed=Math.floor(state.elapsed/DAY_SECONDS)*DAY_SECONDS+Math.max(0,Math.min(23.99,hour))/24*DAY_SECONDS;state.running=false;}
export function validEnvironment(value:EnvironmentState){return value&&Number.isFinite(value.elapsed)&&value.elapsed>=0&&typeof value.running==='boolean'&&(value.weatherOverride===null||(value.weatherOverride==='mist'||WEATHER.includes(value.weatherOverride)))&&(value.speed===undefined||TIME_SPEEDS.includes(value.speed as typeof TIME_SPEEDS[number]));}
