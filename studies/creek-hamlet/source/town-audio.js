// Only the shell owns an AudioContext. Scene frames provide what the player
// sees and explicitly picks, including while a transition parks another frame.
// The summer recording plays its intro once. The author supplies the loop
// start and length in sample frames at 44.1 kHz in the original Ogg file.
const musicTracks = [
  {path:'music/spring.m4a'},
  {path:'music/summer.m4a', loopStart:1253805/44100, loopEnd:(1253805+3072599)/44100},
  {path:'music/autumn.m4a'},
  {path:'music/winter.m4a'},
];
const weatherBeds = ['clear','cloud','drizzle','rain','mist','flurry','snow'];
const preferencesKey = 'milestone.townAudio.v1';
const defaults = {music:.30, weather:.30, effects:.40, muted:false};
const animalCalls = [
  [/犬|狗/,'dog'], [/狼/,'wolf'], [/狐/,'fox'], [/牛/,'cow'], [/山羊/,'goat'],
  [/羊|羔/,'sheep'], [/驴|骡/,'donkey'], [/马/,'horse'], [/鹅|雁/,'goose'],
  [/鸭/,'duck'], [/鹿/,'deer'], [/兔/,'leaves'], [/鸽/,'dove'], [/鸡|雉/,'hen'], [/猪/,'pig'], [/猫/,'cat'],
];

export function objectSound(era, {name='',kind='',voice=''}) {
  if (kind==='施工中') return 'work';
  if (voice==='person' || /居民|人物|工人|船员|水手|职业/.test(kind)) return 'steps';
  if (voice==='animal' || /动物/.test(kind)) return animalCalls.find(([pattern])=>pattern.test(name))?.[1] ?? 'bird';
  if (voice==='vessel' || /船只|舰船|船舶/.test(kind)) {
    if (/独木|苇|桨|贡多拉|渔舟/.test(name)) return 'paddle';
    return era==='industrial' || era==='modern' && !/帆/.test(name) ? 'motorboat' : 'sail';
  }
  if (voice==='vehicle' || /运输|交通工具|运具|车辆|^汽车$/.test(kind)) {
    if (/飞机|客机|航空器/.test(name)) return 'plane';
    if (/蒸汽|蒸车/.test(name) || kind==='铁路运输' && era==='industrial') return 'steam';
    if (/铁路|轨|列车|地铁|机车|火车/.test(name)) return 'rail';
    if (/自行车|单车|脚踏车/.test(name)) return 'cycle';
    if (/手车|推车|独轮|木橇|运篓|木辊|滑车/.test(name)) return 'wheel';
    return ['ancient','medieval','sailing'].includes(era) ? 'cart' : 'car';
  }
  if (/锻|铁匠|铸|钢铁|机修|锅炉/.test(name)) return 'forge';
  if (/钟楼|教堂/.test(name)) return 'bell';
  if (/工坊|作坊|工厂|工场|船坞|锯场|修船/.test(name+kind)) return 'work';
  if (/绿地|果园|植被|花园|树木|林地|农田|种植/.test(kind+name)) return 'leaves';
  if (/住宅|民居|村屋|公寓|宅院|住屋/.test(kind+name)) return 'home';
  if (/货物|物产|货栈|仓库|货箱/.test(kind+name)) return 'cargo';
  if (/木|棚|码头|家具|营地/.test(name+kind)) return 'wood';
  return 'stone';
}

function readPreferences() {
  const prefs={...defaults};
  try {
    const saved=JSON.parse(localStorage.getItem(preferencesKey));
    for (const channel of ['music','weather','effects']) {
      if (Number.isFinite(saved?.[channel])) prefs[channel]=Math.max(0,Math.min(1,saved[channel]));
    }
    prefs.muted=saved?.muted===true;
  } catch {}
  return prefs;
}

export function mountTownAudio(root, base) {
  const prefs=readPreferences(), mute=root.getElementById('town-mute');
  const panel=root.getElementById('sound-panel'), settings=root.getElementById('sound-options');
  const channels=['music','weather','effects'], buses={};
  const layers={music:{},weather:{}}, cache=new Map(), hits=new Set();
  let ctx, era, season, weather, armed=false, effectRequest=0, lastSound='', lastPick=-Infinity;
  function save() {
    try {localStorage.setItem(preferencesKey,JSON.stringify(prefs));} catch {}
  }
  function levels() {
    mute.setAttribute('aria-pressed',String(prefs.muted));
    mute.title=prefs.muted?'恢复声音':'静音';
    mute.setAttribute('aria-label',mute.title);
    if (ctx) for (const key of channels) {
      buses[key].gain.setTargetAtTime(prefs.muted?0:prefs[key],ctx.currentTime,.025);
    }
  }
  for (const channel of channels) {
    const slider=panel.querySelector('[name="'+channel+'"]');
    slider.value=String(Math.round(prefs[channel]*100));
    slider.oninput=()=>{prefs[channel]=Number(slider.value)/100;levels();save();};
  }
  function open(value) {
    panel.hidden=!value;
    settings.setAttribute('aria-expanded',String(value));
  }
  mute.onclick=()=>{prefs.muted=!prefs.muted;levels();save();wake();};
  settings.onclick=()=>open(panel.hidden);
  root.addEventListener('pointerdown',e=>{
    if (!e.target.closest('#sound-panel,#sound-options,#town-mute')) open(false);
  });
  panel.addEventListener('keydown',e=>{
    if (e.key==='Escape') {e.stopPropagation();open(false);settings.focus();}
  });
  levels();

  async function buffer(path) {
    let pending=cache.get(path);
    if (!pending) {
      pending=fetch(new URL(path,base)).then(response=>{
        if (!response.ok) throw Error(path+' '+response.status);
        return response.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes));
      cache.set(path,pending);
      // Each score decodes to several MB. Keep only the newest score in cache.
      if (path.startsWith('music/')) for (const old of cache.keys()) {
        if (old.startsWith('music/') && old!==path) cache.delete(old);
      }
      pending.catch(()=>{if (cache.get(path)===pending) cache.delete(path);});
    }
    return pending;
  }
  async function loop(channel,path,loopStart=0,loopEnd=0) {
    const layer=layers[channel];
    if (layer.wanted===path) return;
    layer.wanted=path;
    try {
      const decoded=await buffer(path);
      if (layer.wanted!==path || layer.path===path) return;
      const now=ctx.currentTime, fade=channel==='music'?1.4:.9;
      const gain=ctx.createGain(), source=ctx.createBufferSource();
      source.buffer=decoded;source.loop=true;
      source.loopStart=loopStart;source.loopEnd=loopEnd;
      source.connect(gain).connect(buses[channel]);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(1,now+fade);
      source.start(now);
      if (layer.source) {
        const volume=layer.gain.gain;
        // A second weather or season change can arrive halfway through the fade.
        const atFade=Math.max(0,Math.min(1,(now-layer.since)/fade));
        volume.cancelScheduledValues(now);
        volume.setValueAtTime(atFade,now);
        volume.linearRampToValueAtTime(0,now+fade);
        layer.source.stop(now+fade);
      }
      Object.assign(layer,{path,source,gain,since:now});
    } catch (error) {
      if (layer.wanted===path) layer.wanted=null;
      console.warn('小镇声音载入失败',error);
    }
  }
  function sync() {
    const track=musicTracks[season];
    if (!armed || !ctx || document.hidden || prefs.muted || !era || !track || !weatherBeds[weather]) return;
    void loop('music',track.path,track.loopStart,track.loopEnd);
    void loop('weather','sounds/'+weatherBeds[weather]+'.wav');
  }
  function wake() {
    armed=true;
    if (document.hidden || prefs.muted) return;
    if (!ctx) {
      const Audio=window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      ctx=new Audio();
      for (const key of channels) {
        buses[key]=ctx.createGain();buses[key].gain.value=prefs[key];buses[key].connect(ctx.destination);
      }
    }
    if (ctx.state!=='running') void ctx.resume().then(sync).catch(()=>{});
    sync();
  }
  function interact(event) {
    if (event.isTrusted) wake();
  }
  for (const type of ['click','keydown','pointerup']) root.addEventListener(type,interact,true);
  function silenceHits() {
    effectRequest++;
    for (const hit of hits) hit.stop();
    hits.clear();
  }
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {silenceHits();if (ctx) void ctx.suspend().catch(()=>{});}
    else if (armed) wake();
  });
  return {
    wake,
    sceneGesture(event) {open(false);interact(event);},
    setClimate(currentEra,seasonIndex,weatherIndex) {
      if (era!==currentEra) silenceHits();
      era=currentEra;season=seasonIndex;weather=weatherIndex;sync();
    },
    async pick(currentEra, detail) {
      if (!ctx || prefs.muted || document.hidden) return;
      const sound=objectSound(currentEra,detail), now=performance.now();
      if (lastSound===sound && now-lastPick<350) return;
      lastSound=sound;lastPick=now;
      const request=++effectRequest;
      try {
        const decoded=await buffer('sounds/'+sound+'.wav');
        if (request!==effectRequest || prefs.muted || document.hidden) return;
        if (hits.size>=3) hits.values().next().value.stop();
        const hit=ctx.createBufferSource();
        hit.buffer=decoded;hit.connect(buses.effects);
        hits.add(hit);hit.onended=()=>{hits.delete(hit);hit.disconnect();};hit.start();
      } catch (error) {console.warn('小镇音效载入失败',error);}
    }
  };
}
