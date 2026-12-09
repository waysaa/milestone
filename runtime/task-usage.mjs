import {createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {taskRequest} from './task-title.mjs';

const internalPrompt=/^(?:<codex_internal_context\b|<subagent_notification\b|<turn_aborted\b|<permissions instructions\b|<collaboration_mode\b|<user_instructions\b|<INSTRUCTIONS\b|This is an app-generated request|Message Type: (?:MESSAGE|NEW_TASK|FINAL_ANSWER))/i;
const toMs=value=>{
 if(Number.isFinite(value))return value<1e12?value*1000:value;
 if(typeof value==='string'&&value){const parsed=Date.parse(value);if(Number.isFinite(parsed))return parsed;}
 return null;
};

export function extractNativePrompt(raw){
 const text=typeof raw==='string'?raw.trim():'';
 if(!text||internalPrompt.test(text))return '';
 return taskRequest(text);
}

/** Recover only this root's human message, skipping context and continuations. */
export async function readTaskRequest(path,rootTurnId){
 if(typeof path!=='string'||!path)return;
 const input=createReadStream(path,{encoding:'utf8'}),lines=createInterface({input,crlfDelay:Infinity});let active;
 try{
  for await(const line of lines){
   let record;try{record=JSON.parse(line);}catch{continue;}const p=record.payload;
   if(record.type==='event_msg'&&p?.type==='task_started')active=p.turn_id??p.turn_attribution?.turn_id;
   if(active!==rootTurnId)continue;
   const text=record.type==='event_msg'&&p?.type==='user_message'?p.message:record.type==='response_item'&&p?.role==='user'?p.content?.filter(c=>c.type==='input_text').map(c=>c.text).join('\n'):undefined;
   const request=taskRequest(text);if(request)return request;
   if(record.type==='event_msg'&&['task_complete','turn_aborted'].includes(p?.type))break;
  }
 }catch{return;}finally{lines.close();input.destroy();}
}

/** Recover human prompts per turn from a rollout JSONL when app-server omits turn items. */
export async function readTaskRequests(path){
 if(typeof path!=='string'||!path)return;
 const input=createReadStream(path,{encoding:'utf8'}),lines=createInterface({input,crlfDelay:Infinity});
 const requests=new Map(),starts=new Map();let active;
 try{
  for await(const line of lines){
   let record;try{record=JSON.parse(line);}catch{continue;}const p=record.payload;
   if(record.type==='event_msg'&&p?.type==='task_started'){
    active=p.turn_id??p.turn_attribution?.turn_id;
    const at=toMs(p.started_at)??toMs(record.timestamp);
    if(active&&at!=null&&!starts.has(active))starts.set(active,at);
    continue;
   }
   if(!active)continue;
   if(record.type==='event_msg'&&p?.type==='user_message'){
    const text=extractNativePrompt(p.message);
    if(text&&!requests.get(active)?.fromEvent){
     requests.set(active,{text,startedAtMs:toMs(record.timestamp)??starts.get(active)??null,fromEvent:true});
    }
   }else if(record.type==='response_item'&&p?.role==='user'){
    if(!requests.has(active)){
     const raw=p.content?.filter(c=>c.type==='input_text'||c.type==='text').map(c=>c.text).join('\n');
     const text=extractNativePrompt(raw);
     if(text)requests.set(active,{text,startedAtMs:toMs(record.timestamp)??starts.get(active)??null,fromEvent:false});
    }
   }else if(record.type==='event_msg'&&['task_complete','turn_aborted'].includes(p?.type)){
    active=undefined;
   }
  }
  return requests;
 }catch{return;}finally{lines.close();input.destroy();}
}

const fields={totalTokens:'total_tokens',inputTokens:'input_tokens',outputTokens:'output_tokens',cachedInputTokens:'cached_input_tokens',reasoningOutputTokens:'reasoning_output_tokens'};
function usage(value){
 if(!value)return;
 const out={};for(const [key,native]of Object.entries(fields)){
  const n=value[native];if(n===undefined&&!['totalTokens','inputTokens','outputTokens'].includes(key))continue;
  if(!Number.isSafeInteger(n)||n<0)return;out[key]=n;
 }
 if(out.totalTokens!==out.inputTokens+out.outputTokens||(out.cachedInputTokens??0)>out.inputTokens||(out.reasoningOutputTokens??0)>out.outputTokens)return;
 return out;
}

/** Read the exact rollout path returned by thread/read. Cumulative deltas avoid
 * double-counting repeated token events and exclude work on other root requests.
 * Missing or reset counters stay unknown instead of becoming invented zeros. */
export async function readTaskUsages(path){
 if(typeof path!=='string'||!path)return;
 const input=createReadStream(path,{encoding:'utf8'}),lines=createInterface({input,crlfDelay:Infinity});
 const totals=new Map(),roots=new Map(),invalid=new Set();let active,previous;
 try{
  for await(const line of lines){
   let record;try{record=JSON.parse(line);}catch{continue;}
   if(record.type!=='event_msg')continue;const p=record.payload;
   if(p?.type==='task_started'){
    active=p.turn_id??p.turn_attribution?.turn_id;
    if(active)roots.set(active,p.root_turn_id??p.turn_attribution?.root_turn_id??active);
   }else if(p?.type==='token_count'){
    const next=usage(p.info?.total_token_usage),turn=p.turn_id??p.turn_attribution?.turn_id??active,root=roots.get(turn)??turn;
    if(!next){if(root&&p.info?.total_token_usage)invalid.add(root);continue;}
    if(previous&&Object.keys(next).some(k=>previous[k]!==undefined&&next[k]<previous[k])){if(root)invalid.add(root);previous=next;continue;}
    if(root){
     const delta=Object.fromEntries(Object.entries(next).filter(([k])=>!previous||previous[k]!==undefined).map(([k,v])=>[k,v-(previous?.[k]??0)])),old=totals.get(root);
     if(old){for(const k of Object.keys(old))if(delta[k]===undefined)delete old[k];else old[k]+=delta[k];}
     else totals.set(root,delta);
    }
    previous=next;
   }else if(p?.type==='task_complete'||p?.type==='turn_aborted')active=undefined;
  }
  for(const root of invalid)totals.delete(root);
  return totals;
 }catch{return;}finally{lines.close();input.destroy();}
}

export async function readTaskUsage(path,rootTurnId){
 return (await readTaskUsages(path))?.get(rootTurnId);
}
