export const seasons=['春','夏','秋','冬'],weathers=['晴天','多云','小雨','大雨','雾天','小雪','大雪'];
export const daysPerSeason=30;
const weatherCycle=['0','1','2','0','3','1','0','2','4'];
const wrap=(n,length)=>((n%length)+length)%length;

export function seasonalWeather(value,season){
  if(season===3){
    if(value==='2')return '5';
    if(value==='3')return '6';
    return value;
  }
  return value==='5'||value==='6'?'auto':value;
}

export const rainIntensity=weather=>[0,0,.31,1,0,0,0][weather];
export const snowIntensity=weather=>weather===5?.28:weather===6?1:0;

export function calendar(env,settings,startHour){
  const elapsed=startHour+env*24/700,midnight=Math.round(elapsed/24)*24;
  const hours=Math.abs(elapsed-midnight)<1e-9?midnight:elapsed,hour=hours%24;
  const day=1+Math.floor(hours/24)+(settings.dayOffset??0);
  const season=settings.season==='auto'?wrap(Math.floor((day-1)/daysPerSeason),seasons.length):Number(settings.season);
  const override=seasonalWeather(settings.weather,season);
  const daily=weatherCycle[wrap(day-1,weatherCycle.length)];
  return {
    day, year:1+Math.floor((day-1)/(daysPerSeason*seasons.length)),
    seasonDay:1+wrap(day-1,daysPerSeason),
    hour:hour<0?hour+24:hour,
    season,
    weather:Number(override==='auto'?seasonalWeather(daily,season):override)
  };
}
