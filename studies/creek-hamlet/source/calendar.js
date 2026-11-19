export const seasons=['春','夏','秋','冬'],weathers=['晴天','多云','小雨','大雨'];

export function calendar(env,settings,startHour){
  return {
    day:Math.floor(env/700),
    hour:(startHour+env*24/700)%24,
    season:settings.season==='auto'?Math.floor(env/370)%4:Number(settings.season),
    weather:settings.weather==='auto'?[0,1,2,0,3,1,0,2][Math.floor(env/147)%8]:Number(settings.weather)
  };
}
