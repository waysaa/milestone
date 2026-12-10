import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {objectSound} from '../studies/creek-hamlet/source/town-audio.js';

test('real objects use their own era, transport and material sounds',()=>{
  const cases=[
    ['ancient','运输独木舟','运输工具','vessel','paddle'],
    ['medieval','青篷面粉马车','运输工具','vehicle','cart'],
    ['medieval','驿使鞍马','动物','animal','horse'],
    ['medieval','栗色马驹','动物','animal','horse'],
    ['sailing','北海运木船','货船','vessel','sail'],
    ['industrial','敞顶双层公共汽车','汽车','','car'],
    ['industrial','矿列','铁路运输','','steam'],
    ['modern','跨海地铁列车','城市设施','vehicle','rail'],
    ['modern','公共汽车','交通工具','','car'],
    ['modern','双体帆船','城镇设施','vessel','sail'],
    ['modern','民航客机','城镇设施','vehicle','plane'],
    ['modern','到站旅客','人物','','steps'],
    ['medieval','河埠白鹅','动物','animal','goose'],
    ['ancient','公共谷仓','施工中','','work'],
    ['ancient','陶工作坊','作坊与仓储','','work'],
    ['ancient','村犬','动物','animal','dog'],
    ['modern','港边村屋','住宅','','home'],
  ];
  for(const [era,name,kind,voice,cue] of cases){
    assert.equal(objectSound(era,{name,kind,voice}),cue,name);
    const wav=readFileSync(new URL('../studies/creek-hamlet/source/sounds/'+cue+'.wav',import.meta.url));
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.ok(wav.length>4096);
  }
});
