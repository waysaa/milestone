import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const hosts = {US:'https://us.i.posthog.com', EU:'https://eu.i.posthog.com'};
const eras = ['ancient','medieval','sailing','industrial','modern'];

export function openAnalytics({dataDir, token, region, version, send=fetch, now=Date.now}) {
  if (!/^phc_[a-zA-Z0-9_-]+$/.test(token ?? '') || !Object.hasOwn(hosts,region)) return null;
  const db = new DatabaseSync(join(dataDir,'construction.sqlite'));
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS analytics_preferences(id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS analytics_outbox(id TEXT PRIMARY KEY, body TEXT NOT NULL);`);
  const read = () => JSON.parse(db.prepare('SELECT state FROM analytics_preferences WHERE id=1').get()?.state ?? '{}');
  const write = db.prepare('INSERT OR REPLACE INTO analytics_preferences VALUES(1,?)');
  let inFlight, observedRevision, observedWorld;
  function transaction(change) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const state=read();
      const before=JSON.stringify(state);
      change(state);
      const json=JSON.stringify(state);
      if (json!==before) write.run(json);
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function enable(state) {
    state.enabled=true;
    state.install=randomUUID();
    state.since=now();
  }
  transaction(state => {
    if (state.enabled==null) enable(state);
  });
  function consent(value) {
    if (!value) inFlight?.abort();
    transaction(state => {
      if (state.enabled===value) return;
      db.exec('DELETE FROM analytics_outbox');
      for (const key of Object.keys(state)) delete state[key];
      if (value) enable(state);
      else state.enabled=false;
    });
  }
  function queue(state, event, properties, at) {
    const uuid=randomUUID();
    const body={uuid,event,timestamp:new Date(at).toISOString(),properties:{
      distinct_id:state.install,$process_person_profile:false,$geoip_disable:true,
      app_version:version,...properties,
    }};
    db.prepare('INSERT INTO analytics_outbox VALUES(?,?)').run(uuid,JSON.stringify(body));
  }
  function world() {
    const revision=db.prepare("SELECT value FROM settings WHERE key='revision'").get()?.value;
    if (!revision) return;
    if (revision!==observedRevision) {
      observedWorld=JSON.parse(db.prepare("SELECT value FROM settings WHERE key='world'").get()?.value ?? 'null');
      observedRevision=revision;
    }
    return observedWorld;
  }
  function observe(visit=false) {
    if (!read().enabled) return;
    transaction(state => {
      if (!state.enabled) return;
      const at=now(), record=world(), era=record?.activeEra;
      const city=eras.includes(era) && record.eras[era];
      const founder=city?.lots?.[0]?.initial ? 1 : 0;
      const progress=city && city.max>0 ? {era,built:city.progress+founder,capacity:city.max+founder,
        progress_percent:Math.floor(1000*(city.progress+founder)/(city.max+founder))/10} : {};
      if (visit) {
        const date=new Date(at);
        const day=[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
        if (state.day!==day) {
          queue(state,state.day ? 'town_returned' : 'town_first_opened',progress,at);
          state.day=day;
        }
      }
      if (!city || !state.day) return;
      const house=record.eras.ancient.lots[1];
      // A running task or a connected adapter alone has not contributed to a site.
      if (!state.task && house?.taskIds.length) {
        const first=db.prepare(`SELECT json_extract(body,'$.completedAt') AS at,
          json_extract(body,'$.source') AS source FROM roots
          WHERE id IN (SELECT value FROM json_each(?)) AND at IS NOT NULL ORDER BY at LIMIT 1`).get(JSON.stringify(house.taskIds));
        if (first) {
          if (first.at>=state.since) queue(state,'town_first_task_credited',{source:first.source==='agy'?'agy':'codex'},first.at);
          state.task=true;
        }
      }
      if (!state.house && house?.builtAt!=null) {
        if (house.builtAt>=state.since) queue(state,'town_first_house_built',{era:'ancient'},house.builtAt);
        state.house=true;
      }
      const stage=JSON.stringify(progress);
      if (state.stage!==stage) {
        queue(state,'town_progress',progress,at);
        state.stage=stage;
      }
    });
  }
  async function flush() {
    if (inFlight || !read().enabled) return;
    const rows=db.prepare('SELECT id,body FROM analytics_outbox ORDER BY rowid LIMIT 50').all();
    if (!rows.length) return;
    const controller=new AbortController();
    inFlight=controller;
    try {
      const response=await send(hosts[region]+'/batch/',{method:'POST',redirect:'error',
        headers:{'Content-Type':'application/json'},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]),
        body:JSON.stringify({api_key:token,batch:rows.map(row=>JSON.parse(row.body))})});
      if (response.ok && !controller.signal.aborted) {
        db.prepare('DELETE FROM analytics_outbox WHERE id IN (SELECT value FROM json_each(?))').run(JSON.stringify(rows.map(row=>row.id)));
      }
    } catch { /* The pending batch retains its original event IDs for retry. */ }
    finally {inFlight=null;}
  }
  return {enabled:()=>read().enabled ?? null,consent,observe,flush,close(){inFlight?.abort();db.close();}};
}
