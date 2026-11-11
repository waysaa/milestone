import {random} from './random.ts';
export const DAY_SECONDS=1200,SEASON_DAYS=7,YEAR_SECONDS=DAY_SECONDS*SEASON_DAYS*4;
export const SEASONS=['春','夏','秋','冬'] as const;
export const WEATHER=['clear','cloudy','rain','downpour'] as const;
export type ActiveWeather=typeof WEATHER[number];
/** Retired values remain readable so an old save never loses its village. */
export type Weather=ActiveWeather|'mist'|'snow';
export const WEATHER_NAMES:Record<Weather,string>={clear:'晴',cloudy:'多云',mist:'多云',rain:'细雨',downpour:'大雨',snow:'多云'};
export const TIME_SPEEDS=[.5,1,2,4,5,10,20] as const;
export const DEFAULT_LIFE_SPEED=2,DEFAULT_ENVIRONMENT_SPEED=5;
export type EnvironmentState={elapsed:number;running:boolean;weatherOverride:Weather|null;speed?:number;lifeSpeed?:number};
export const normalizeWeather=(weather:Weather|null):ActiveWeather|null=>weather==='snow'||weather==='mist'?'cloudy':weather;
export function normalizeEnvironment(state:EnvironmentState):EnvironmentState{const weatherOverride=normalizeWeather(state.weatherOverride);return weatherOverride===state.weatherOverride?state:{...state,weatherOverride};}
const validSpeed=(speed:number|undefined)=>TIME_SPEEDS.includes(speed as typeof TIME_SPEEDS[number]);
// Missing lifeSpeed identifies a save made with the old, shared speed control.
// Adopt the new defaults without changing its world, clock position or pause.
export function environmentSpeed(state:EnvironmentState){return state.lifeSpeed!==undefined&&validSpeed(state.speed)?state.speed!:DEFAULT_ENVIRONMENT_SPEED;}
export function lifeSpeed(state:EnvironmentState){return validSpeed(state.lifeSpeed)?state.lifeSpeed!:DEFAULT_LIFE_SPEED;}
export function separateTimeSpeeds(state:EnvironmentState){state.speed=environmentSpeed(state);state.lifeSpeed=lifeSpeed(state);}
export function initialEnvironment():EnvironmentState{return{elapsed:400,running:true,weatherOverride:null,speed:DEFAULT_ENVIRONMENT_SPEED,lifeSpeed:DEFAULT_LIFE_SPEED};}
export function environmentAt(state:EnvironmentState,seed:number){
 const day=Math.floor(state.elapsed/DAY_SECONDS),hour=(state.elapsed%DAY_SECONDS)/DAY_SECONDS*24,season=Math.floor(day/SEASON_DAYS)%4,year=Math.floor(day/(SEASON_DAYS*4))+1;
 const r=random(seed+day*673),v=r();const lists:ActiveWeather[][]=[['clear','cloudy','cloudy','rain','rain','downpour'],['clear','clear','cloudy','rain','downpour'],['clear','cloudy','cloudy','cloudy','rain'],['clear','cloudy','cloudy','cloudy','rain']];
 let weather=normalizeWeather(state.weatherOverride)??lists[season][Math.floor(v*lists[season].length)];if(day===0&&state.weatherOverride===null)weather='clear';
 const daylight=Math.max(0,Math.sin((hour-6)/12*Math.PI)),night=hour<5.5||hour>19.5,rain=weather==='rain'?.38:weather==='downpour'?1:0,snow=0,fog=0;
 const progress=(state.elapsed%(DAY_SECONDS*SEASON_DAYS))/(DAY_SECONDS*SEASON_DAYS),seasonMix=season+Math.max(0,(progress-.93)/.07);
 const visualSeason=season===3?2:season,visualSeasonMix=season===3?2:Math.min(2,seasonMix);
 return{day,hour,season,seasonMix,visualSeason,visualSeasonMix,year,weather,daylight,night,rain,snow,fog,wind:.18+(weather==='downpour'?.7:weather==='cloudy'?.35:.1)+Math.sin(state.elapsed/83)*.08,dayInSeason:day%SEASON_DAYS+1};
}
export type EnvironmentSnapshot=ReturnType<typeof environmentAt>;
export function advanceEnvironment(state:EnvironmentState,seconds:number,visible:boolean){if(state.running&&visible&&Number.isFinite(seconds)&&seconds>0)state.elapsed+=Math.min(seconds,2)*environmentSpeed(state);}
export function setSeason(state:EnvironmentState,season:number){const year=Math.floor(state.elapsed/YEAR_SECONDS),time=state.elapsed%DAY_SECONDS;state.elapsed=year*YEAR_SECONDS+Math.max(0,Math.min(3,season))*SEASON_DAYS*DAY_SECONDS+time;state.running=false;state.weatherOverride=normalizeWeather(state.weatherOverride);}
export function setHour(state:EnvironmentState,hour:number){state.elapsed=Math.floor(state.elapsed/DAY_SECONDS)*DAY_SECONDS+Math.max(0,Math.min(23.99,hour))/24*DAY_SECONDS;state.running=false;}
export function validEnvironment(value:EnvironmentState){return value&&Number.isFinite(value.elapsed)&&value.elapsed>=0&&typeof value.running==='boolean'&&(value.weatherOverride===null||value.weatherOverride==='mist'||value.weatherOverride==='snow'||WEATHER.includes(value.weatherOverride))&&(value.speed===undefined||validSpeed(value.speed))&&(value.lifeSpeed===undefined||validSpeed(value.lifeSpeed));}
