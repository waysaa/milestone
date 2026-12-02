const keyFor = (state,era) => ['milestone.townClock',state.boundAt,era,state.world.eras[era].seed].join('.');
function readLocal(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

function canRecover(packet,current) {
  if (!packet) return false;
  if (current?.writer===packet.writer) return packet.sequence>current.sequence;
  return packet.base===(current?.version ?? null);
}

// Recover a final checkpoint when its HTTP acknowledgement was lost on close.
export async function recoverTownClocks(state,write) {
  if (!state.clocks) return;
  for (const era of Object.keys(state.world.eras)) {
    const pending=parse(readLocal(keyFor(state,era)))?.packet;
    const current=state.clocks[era];
    if (!canRecover(pending,current)) continue;
    const record=await write(pending).catch(()=>null);
    if (record) state.clocks[era]=record;
  }
}

export function openTownClock(state,era,write) {
  const seed=state.world.eras[era].seed, key=keyFor(state,era), writer=crypto.randomUUID();
  let raw=readLocal(key), local=parse(raw), record=state.clocks?.[era];
  // The original browser-only format contained the clock itself.
  const pending=local?.packet;
  let initial=canRecover(pending,record) ? pending.clock : record?.clock ?? pending?.clock ?? local;
  let sequence=0, lastClock=record ? JSON.stringify(record.clock) : null, blocked=false;
  return {
    get initial(){return initial;},
    stale:current=>blocked || readLocal(key)!==raw ||
      Boolean(current && current.writer!==writer && current.version!==record?.version),
    save(stateClock) {
      if (blocked || readLocal(key)!==raw) return;
      const {time,env,offset,dayOffset,paused,speed,climateSpeed,season,weather}=stateClock;
      const clock={time,env,offset,dayOffset,paused,speed,climateSpeed,season,weather};
      const value=JSON.stringify(clock);
      if (value===lastClock) return;
      const packet={boundAt:state.boundAt,era,seed,writer,sequence:++sequence,base:record?.version ?? null,clock};
      initial=clock;lastClock=value;
      const next=JSON.stringify({packet});
      try { localStorage.setItem(key,next);raw=next; } catch {}
      if (!state.clocks) return;
      write(packet).then(saved=>{
        if (!saved) return;
        if (saved.writer!==writer) {
          // A previous page's final keepalive can finish after the first read.
          if (pending && saved.writer===pending.writer && saved.sequence===pending.sequence) {
            record=saved;lastClock=null;
          } else blocked=true;
          return;
        }
        if (record?.writer!==writer || saved.sequence>=record.sequence) {
          record=saved;state.clocks[era]=saved;
        }
      }).catch(()=>{if (packet.sequence===sequence) lastClock=null;});
    }
  };
}
