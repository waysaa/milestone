import test from 'node:test';
import assert from 'node:assert/strict';
import {solarLighting} from './solarLighting.ts';
import {environmentAt,type Weather} from './environment.ts';
const light=(hour:number,weather:Weather='clear')=>solarLighting(environmentAt({elapsed:hour/24*1200,running:false,weatherOverride:weather},1200006179));

test('clear sunrise and sunset retain golden illumination at the exact manual-preview horizon',()=>{
 for(const hour of[6,6.5,17.5,18]){const sun=light(hour);assert.ok(sun.golden>.8);assert.ok(sun.direct>.4,'horizon cannot lose its warm lit surfaces');assert.ok(sun.night<.15,'night blue cannot dominate the golden horizon');assert.ok(sun.rgb[0]>sun.rgb[1]&&sun.rgb[1]>sun.rgb[2]*1.8,'gold has a distinctly lower blue component');}
 const noon=light(12),night=light(22);assert.ok(noon.direct>.95&&noon.golden<.01);assert.equal(noon.night,0);assert.equal(night.direct,0);assert.equal(night.golden,0);assert.equal(night.night,1);
});
test('golden-hour light fades continuously into morning daylight and evening blue hour',()=>{
 for(const [start,end]of[[4.5,9],[15,20]])for(let hour=start;hour<end;hour+=.01){const a=light(hour),b=light(hour+.01);for(const property of['golden','night','direct'] as const)assert.ok(Math.abs(a[property]-b[property])<.025,property+' jumped at '+hour);}
 assert.ok(light(5.5).night>light(6).night);assert.ok(light(18.5).night>light(18).night);assert.ok(light(19.5).night>.99);
});
test('clouds and heavy rain suppress the golden effect rather than coloring every weather orange',()=>{
 for(const hour of[6,18]){const clear=light(hour),cloudy=light(hour,'cloudy'),rain=light(hour,'downpour');assert.ok(clear.golden>cloudy.golden*2);assert.ok(cloudy.golden>rain.golden*2);assert.ok(clear.direct>rain.direct*5);}
});
