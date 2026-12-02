import {climateChoices,clockCalendar} from '../studies/creek-hamlet/source/simulation-clock.js';

// A clock write belongs to one binding, era and seed. Sequence numbers allow
// the final pagehide checkpoint to arrive before an earlier periodic write.
export function storeTownClock(input, current, boundAt, seeds) {
  if (!input || typeof input.era!=='string' || !Object.hasOwn(seeds,input.era) || typeof input.writer !== 'string' ||
      !/^[\da-f-]{36}$/i.test(input.writer) || !Number.isSafeInteger(input.sequence) || input.sequence < 1 ||
      !(input.base === null || typeof input.base === 'string')) return {status:400};
  if (input.boundAt !== boundAt || input.seed !== seeds[input.era]) return {status:409};
  const clock = input.clock;
  if (!clock || !['time','env','offset'].every(key => Number.isFinite(clock[key]) && clock[key]>=0 && clock[key]<=Number.MAX_SAFE_INTEGER) ||
      !Number.isSafeInteger(clock.dayOffset) || typeof clock.paused !== 'boolean' ||
      !Object.entries(climateChoices).every(([field,choices])=>choices.includes(clock[field]))) return {status:400};
  const {day}=clockCalendar(clock);
  if (!Number.isSafeInteger(day) || day<1) return {status:400};
  const {writer,sequence} = input;
  if (current?.writer === writer && sequence <= current.sequence) return {status:200,record:current};
  if (current?.writer !== writer && input.base !== (current?.version ?? null)) return {status:409,record:current};
  const {time,env,offset,dayOffset,paused,speed,climateSpeed,season,weather} = clock;
  return {status:200,record:{version:writer+'/'+sequence,writer,sequence,
    clock:{time,env,offset,dayOffset,paused,speed,climateSpeed,season,weather}}};
}
