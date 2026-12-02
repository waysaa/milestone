#!/usr/bin/env node
import {readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';

createInterface({input:process.stdin}).on('line',line=>{
  const {id,method,params}=JSON.parse(line);
  if(id==null)return;
  const times=JSON.parse(readFileSync(process.env.TOWN_FIXTURE_TURNS,'utf8'));
  let result={};
  if(method==='thread/list'){
    result={data:params.archived || !times.length ? [] : [{id:'install-test',source:'cli',cwd:'/test',updatedAt:times.at(-1)}]};
  }else if(method==='thread/turns/list'){
    result={data:times.map((at,i)=>({id:'request-'+i,startedAt:at,completedAt:at,status:'completed',
      items:[{type:'userMessage',startedAtMs:at,content:[{type:'text',text:'建造请求 '+i}]}]})).reverse()};
  }
  console.log(JSON.stringify({id,result}));
});
