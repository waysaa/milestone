// Also inlined in the standalone scene exports so file:// bookmarks work offline.
(()=>{
  // The production build compiles out the local review controls.
  const includeDebug = typeof __TOWN_PRODUCTION__ === 'undefined';
  if(window.parent!==window && window.name==='town-era-scene')return;
  window.townEraShell=true;
  const script=document.currentScript;
  const home=new URL(script.dataset.home||'index.html',location.href);
  const productHome=new URL('../../',home);
  const entryEra=script.dataset.scene;
  const cleanup=document.createElement('script');cleanup.type='module';
  cleanup.src=new URL('source/clear-preview-seeds.js',home);document.head.append(cleanup);
  const eras={
    ancient:['远古','溪湾村','../era-growth/index.html'],medieval:['中世纪','河港镇','../era-growth/index.html'],
    sailing:['大航海时代','晴帆港','../sail-harbor/port/index.html'],industrial:['工业时代','灰湾工业城','../ironworks/index.html'],
    modern:['现代','海岬市','../modern-harbor/index.html'],
  };
  const eraOrder=Object.keys(eras);
  const foundingStep=99; // The founding dog occupies step zero.
  const nextEra=era=>eraOrder[eraOrder.indexOf(era)+1];
  const currentPlans={ancient:3,medieval:5,sailing:4,industrial:7,modern:6};
  const reviewSeeds={ancient:4,medieval:137,sailing:9,industrial:2979798718,modern:2};
  const origin=location.protocol==='file:'?'*':location.origin;
  const key='milestone.townReview.era';
  const shell=document.createElement('div');
  // Isolate the fixed chrome from the individual scene styles in offline exports.
  shell.style.cssText='position:fixed;inset:0;z-index:10;background:#f7f4eb';
  const root=shell.attachShadow({mode:'open'});
  root.innerHTML=`
    <link rel="stylesheet" href="${new URL('source/era-hud.css',home)}">
    ${includeDebug ? `<link rel="stylesheet" href="${new URL('source/era-debug.css',home)}">` : ''}
    <div class="layout">
      <section class="glass town-status" id="town-status" aria-label="小镇信息">
        <div class="status-line"><h1><button type="button" id="town-name" title="修改镇名"></button></h1><span id="period"></span><select id="era-history" aria-label="查看已解锁时代" hidden></select></div>
        <form id="rename-form" hidden><input id="name-input" aria-label="城镇名称" required autocomplete="off"><button type="submit">保存</button><button type="button" id="rename-cancel">取消</button></form>
        <div id="building-progress" hidden><div id="token-usage" class="progress-caption"><span>已消耗 token 数</span><span id="token-count">—</span></div><div class="progress-caption"><label id="progress-label" for="prosperity">本世代建设进度</label><span id="progress-percent" aria-hidden="true"></span></div><progress id="prosperity"></progress></div>
        <div id="world-clock"><span id="town-year"></span><span id="season-day"></span><span id="season-name" aria-live="polite"></span><span class="weather"><span id="weather-icon" aria-hidden="true"></span><span id="weather-name"></span></span><time></time></div>
        <button type="button" id="task-toggle" aria-expanded="false" aria-controls="town-tasks" hidden>任务与建设</button>
      </section>
      <div class="scene-options">
        ${includeDebug ? `<details class="glass" id="debug" hidden><summary>调试</summary><div class="debug-body glass">
          <label>切换时代 <select id="debug-era"></select></label>
          <form id="debug-clock">
            <label>日期 <input id="clock-day" type="number" min="1" step="1" required aria-label="日期（游戏内天数）"><span aria-hidden="true">天</span></label>
            <label>时间 <input id="clock-time" type="time" required></label>
            <button type="submit">设置</button>
          </form>
          <div class="climate-bar"></div>
          <details id="construction" hidden><summary>建设预览 <span id="count"></span></summary><div class="popover">
            <div class="row"><label>种子 <input id="seed" type="number" min="0" max="4294967295" step="1" required></label><button id="changeSeed">随机换种</button></div>
            <label>对照种子 <select id="samples"></select></label>
            <output id="land"></output><label>建设进程 <input type="range" id="step" min="0" step="1"></label>
            <div><span id="growthState"></span><output id="event" aria-live="off"></output></div>
            <select id="stage" aria-label="成长阶段"></select><button id="requested-preview" hidden></button><button id="insideUpcoming" hidden></button>
            <div class="row"><button id="master">满建预览</button><button id="resume">返回建设进度</button><button id="next">建设下一项</button></div>
          </div></details>
        </div></details>` : ''}
        <div id="camera-view"><button type="button" class="glass" id="view" aria-haspopup="menu" aria-expanded="false" aria-controls="view-menu" disabled>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 6.5h3l1.6-2.2h5.8l1.6 2.2h3v9.3h-15z"/><circle cx="10" cy="10.7" r="2.7"/></svg>
          <span>机位</span><strong id="view-name">选择机位</strong><i class="caret"></i></button>
          <div id="view-menu" class="glass" role="menu" aria-label="机位" hidden></div></div>
      </div>
      <div class="hud-actions">
        <div class="button-group glass" id="sound-controls" role="group" aria-label="声音控制">
          <button type="button" id="town-mute" aria-label="静音" aria-pressed="false" title="静音">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="icon-off" d="M15 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/><path class="icon-on" d="m16 9 5 6m0-6-5 6"/></svg>
          </button>
          <button type="button" id="sound-options" title="音量设置" aria-label="音量设置" aria-expanded="false" aria-controls="sound-panel"><i class="caret"></i></button>
        </div>
        <div class="button-group glass" role="group" aria-label="地图操作">
          <button disabled data-action="drag" type="button" aria-pressed="false" aria-label="拖动方式：旋转" title="切换为平移">
            <svg class="icon-off" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 6 3.2v6.5l-6 3.3-6-3.3V5.2zM6 5.2 12 8.5l6-3.3M12 8.5V15M4 12.6c-1.5.7-2.3 1.6-2.3 2.6 0 2 4.6 3.7 10.3 3.7s10.3-1.7 10.3-3.7c0-1-.8-1.9-2.3-2.6M9.2 16.6l3 2.3-3 2.2"/></svg>
            <svg class="icon-on" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/></svg>
          </button>
          <button disabled data-action="pause" type="button" aria-pressed="false" aria-label="暂停" title="暂停">
            <svg class="icon-off" viewBox="0 0 24 24" aria-hidden="true"><path class="icon-fill" d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z"/></svg>
            <svg class="icon-on" viewBox="0 0 24 24" aria-hidden="true"><path class="icon-fill" d="M8 5v14l11-7z"/></svg>
          </button>
          <button disabled data-action="out" aria-label="缩小" title="缩小">−</button><button disabled data-action="in" aria-label="放大" title="放大">＋</button>
          <button id="immersion" aria-label="沉浸模式" aria-pressed="false" title="沉浸模式">
            <svg class="icon-off" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M4 4l5 5m11-5-5 5m5 11-5-5M4 20l5-5"/></svg>
            <svg class="icon-on" viewBox="0 0 24 24" aria-hidden="true"><path d="m21 3-7 7m0-6v6h6M3 21l7-7m-6 0h6v6"/></svg>
          </button>
        </div>
        <section class="glass" id="sound-panel" aria-label="音量设置" hidden>
          <label>背景音乐<input type="range" min="0" max="100" name="music"></label>
          <label>天气环境<input type="range" min="0" max="100" name="weather"></label>
          <label>点击音效<input type="range" min="0" max="100" name="effects"></label>
        </section>
      </div>
      <section class="inspect glass" id="object-detail" aria-labelledby="detail-name" hidden>
        <header><h2 id="detail-name"></h2><button id="detail-close" aria-label="关闭实物详情">×</button></header>
        <div class="model-plate" hidden></div>
        <div class="detail-line"><strong id="detail-state"></strong><span class="detail-note" id="detail-note"></span></div>
        <div class="detail-actions">
          <button id="detail-follow" aria-pressed="false">视野跟随</button><button id="detail-town" hidden>返回正式城镇</button>
        </div>
        <details id="sources" hidden><summary>参与建设的任务<span></span><i class="caret"></i></summary><div id="source-list"></div></details>
        <div class="provenance" hidden></div>
      </section>
      <section id="town-tasks" role="region" aria-label="任务与建设" hidden></section>
      ${includeDebug ? '<button type="button" class="glass" id="end-rehearsal" hidden>返回原城镇</button>' : ''}
      <dialog id="evolution" aria-labelledby="evolution-title">
        <canvas class="evolution-art" aria-hidden="true"></canvas>
        <div class="evolution-content">
          <p id="evolution-origin"></p>
          <h2 id="evolution-title" tabindex="-1"></h2>
          <p id="evolution-destination"></p>
          <button type="button" id="evolution-enter" hidden>进入下一时代</button>
          <p id="evolution-message" role="status"></p>
        </div>
        <button type="button" id="evolution-return" hidden>返回原城镇</button>
      </dialog>
    </div>`;
  document.body.replaceChildren(shell);
  const layout=root.querySelector('.layout'),buttons=root.querySelectorAll('[data-action]');
  const el=id=>root.getElementById(id);
  let audio;
  const audioBase=new URL('source/',home);
  import('../source/town-audio.js').then(({mountTownAudio})=>{
    audio=mountTownAudio(root,audioBase);
    if (lastControls?.climate) updateAudio(lastControls.climate);
    if (navigator.userActivation?.hasBeenActive) audio.wake();
  }).catch(error=>console.warn('小镇声音初始化失败',error));
  function updateAudio(climate) {
    audio?.setClimate(active,climate.seasonIndex,climate.weatherIndex);
  }
  const localHost=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const dev=includeDebug&&localHost&&Boolean(document.querySelector('script[src$="/@vite/client"]'));
  const debug=includeDebug ? el('debug') : null;
  const debugTitle=debug?.querySelector('summary');
  if(debug)debug.hidden=!localHost;
  function closeDebug(){if(debug)debug.open=false;}
  let townState, taskPanel, sceneBuild, sceneMenuState, previewStage=false, workSignature='', focusLot=null, requestedPreview=null;
  const seenOpeningSites=new Set();
  const previewFields=['era','town','seed','step','view','camera','planVersion','item','line','map'];
  function townRoute(){
    const url=new URL(location.href),params=url.searchParams;
    if(!includeDebug)params.delete('develop');
    const shellHome=!entryEra||url.pathname===productHome.pathname;
    const live=params.get('town')==='live'||(shellHome&&!previewFields.some(field=>params.has(field))&&!params.has('develop'));
    return {url,live,era:params.get('era')??(live?history.state?.townEra:undefined)};
  }
  function writeTownUrl(era,{push=false}={}){
    if(!push&&location.href===productHome.href&&history.state?.townEra===era)return;
    history[push?'pushState':'replaceState'](era?{townEra:era}:null,'',productHome);
  }
  const official=()=>frame?.townLive&&frame.era===active&&townState?.world.eras[active];
  let detail=null;
  const townName=el('town-name'),renameForm=el('rename-form'),nameInput=el('name-input');
  const namePrefix='milestone.townName.';
  const nameKey=()=>namePrefix+active;
  let sceneTownName='';
  function nameTown(name){
    sceneTownName=name;
    let alias;
    try{alias=localStorage.getItem(nameKey());}catch{}
    townName.textContent=alias||name.split(' · ')[0];
    document.title=(alias||name)+' · 三维时代';
    if(frame?.era===active)frame.title=townName.textContent+'场景';
  }
  function finishRename(focus=false){
    renameForm.hidden=true;root.querySelector('.status-line').hidden=false;
    if(focus)townName.focus();
  }
  townName.onclick=()=>{
    root.querySelector('.status-line').hidden=true;renameForm.hidden=false;
    nameInput.value=townName.textContent;nameInput.setCustomValidity('');
    nameInput.focus();nameInput.select();
  };
  nameInput.oninput=()=>nameInput.setCustomValidity('');
  el('rename-cancel').onclick=()=>finishRename(true);
  renameForm.onsubmit=event=>{
    event.preventDefault();
    const name=nameInput.value.trim();
    if(!name){nameInput.setCustomValidity('请输入镇名');nameInput.reportValidity();return;}
    try{localStorage.setItem(nameKey(),name);}
    catch{nameInput.setCustomValidity('浏览器未能保存镇名，请检查本地存储权限');nameInput.reportValidity();return;}
    nameTown(sceneTownName);finishRename(true);
  };
  addEventListener('storage',event=>{if(active&&(event.key===null||event.key===nameKey()))nameTown(sceneTownName);});
  function clearDetail(notify=false){
    const selection=detail?.selection;
    detail=null;el('object-detail').hidden=true;el('sources').open=false;
    root.querySelector('.model-plate').hidden=true;
    if(notify)frame?.contentWindow.postMessage({type:'era-detail-close',selection},origin);
  }
  function showDetail(data){
    if(!data?.name){clearDetail();return;}
    detail=data;
    if(!el('town-tasks').hidden)taskPanel?.close();
    const plate=root.querySelector('.model-plate');
    el('detail-name').textContent=data.name;
    plate.hidden=!data.hasModel;
    el('detail-follow').hidden=!data.hasModel;
    showFollowing(false);
    el('sources').open=false;el('object-detail').hidden=false;refreshDetail();
  }
  const stamp=time=>new Date(time).toLocaleString('zh-CN',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  function refreshDetail(){
    if(!detail)return;
    const city=official(),local=city&&!previewStage&&detail.seed===city.seed;
    const lot=local&&Number.isInteger(detail.step)?city.lots[detail.step]:null;
    const tasks=lot?.taskIds||[],sources=el('sources'),empty=root.querySelector('.provenance');
    const built=lot&&lot.step<=city.progress;
    el('detail-state').textContent=lot&&lot.step>0?(built?(detail.kind==='施工中'?'施工收尾':'已建成'):city.sites.some(s=>s.step===lot.step)?'施工中':'备料中'):detail.kind||'实物';
    el('detail-note').textContent=[detail.note,lot?.builtAt?'建成于 '+stamp(lot.builtAt):''].filter(Boolean).join(' · ');
    sources.hidden=!tasks.length;sources.querySelector('summary span').textContent=tasks.length+' 条';
    empty.hidden=!!tasks.length;
    empty.textContent=local?(lot?.initial?'时代初始建设':lot?.step===0?'随先行居民抵达':lot?'暂无贡献任务':'没有关联的建设任务'):'场景预览 · 无关联任务';
    el('detail-town').hidden=!townState||local&&active===townState.world.activeEra||!(detail.step>0);
    const rows=el('source-list');rows.replaceChildren();
    for(const id of tasks){
      const task=townState.tasks.find(t=>t.id===id);
      if(!task)continue;
      const row=document.createElement('button'),title=document.createElement('span'),when=document.createElement('small');
      row.className='source-row';title.textContent=task.title||'查看原始请求';
      when.textContent=task.completedAt?'完成于 '+stamp(task.completedAt):'进行中';
      row.append(title,when);row.onclick=()=>taskPanel?.showTask(id);rows.append(row);
    }
  }
  el('detail-town').onclick=()=>{
    const era=enteredEra??townState.world.activeEra,city=townState.world.eras[era];
    const sameLot=era===active&&city.seed===detail.seed&&frame.planVersion===townState.planVersions[era]&&detail.step<=city.progress;
    const step=sameLot?detail.step:null;
    clearDetail(true);openTown(era,step);
  };
  function showFollowing(enabled){
    el('detail-follow').setAttribute('aria-pressed',String(enabled));
    el('detail-follow').textContent=enabled?'停止跟随':'视野跟随';
  }
  el('detail-follow').onclick=()=>{
    if(!detail)return;
    const button=el('detail-follow'),enabled=button.getAttribute('aria-pressed')!=='true';
    showFollowing(enabled);
    frame.contentWindow.postMessage({type:'era-detail-follow',selection:detail.selection,enabled},origin);
  };
  el('detail-close').onclick=()=>{clearDetail(true);el('immersion').focus({preventScroll:true});};
  function immerse(on){
    if(on){closeViews();finishRename();closeDebug();taskPanel?.close();clearDetail(true);}
    layout.classList.toggle('quiet',on);el('immersion').setAttribute('aria-pressed',String(on));
    el('immersion').title=on?'退出沉浸模式':'沉浸模式';
    el('immersion').setAttribute('aria-label',el('immersion').title);
    try{frame?.contentDocument?.documentElement.toggleAttribute('data-immersed',on);}catch{}
  }
  el('immersion').onclick=()=>immerse(!layout.classList.contains('quiet'));
  function escape(){
    if(el('evolution').open)return;
    if(!viewMenu.hidden){closeViews(true);return;}
    if(!renameForm.hidden){finishRename(true);return;}
    if(rehearsal){endRehearsal();return;}
    if(layout.classList.contains('quiet'))immerse(false);
    else if(!el('town-tasks').hidden)taskPanel?.close();
    else if(debug?.open){closeDebug();debugTitle.focus({preventScroll:true});}
    else if(detail)clearDetail(true);
  }
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.isComposing)escape();});
  root.addEventListener('pointerdown',event=>{
    if(!event.target.closest('#camera-view'))closeViews();
    if(includeDebug&&!event.target.closest('#debug'))closeDebug();
  });
  function send(action,value){frame?.contentWindow.postMessage({type:'era-menu-command',action,value},origin);}
  function command(action,value){
    let city=official();
    if(action!=='workState')clearDetail(true);
    if(includeDebug&&requestedPreview&&(action==='seed'||action==='changeSeed')){
      requestedPreview=null;el('requested-preview').hidden=true;
    }
    if(['milestone','step','stage','master','seed','changeSeed','next'].includes(action)){
      if(townRoute().live&&!city){
        const url=eraUrl(active);url.searchParams.set('town','preview');history.replaceState(null,'',url);
      }
      if(city){
        if(!previewStage)saveTownClock();
        previewStage=true;workSignature='';focusLot=null;taskPanel?.render();
        send('workState',{live:false,seed:city.seed});
        if(action==='seed'||action==='changeSeed'){
          const url=eraUrl(active);url.searchParams.set('town','preview');history.replaceState(null,'',url);
          if(frame.planVersion<currentPlans[active]){
            const seed=action==='seed'?Number(value):crypto.getRandomValues(new Uint32Array(1))[0];
            url.searchParams.set('seed',String(seed));url.searchParams.set('step','0');url.searchParams.delete('planVersion');
            history.replaceState(null,'',url);show();return;
          }
        }
        if(action==='next')return;
      }
    }
    if(action==='resume'&&city){
      openTown(active);return;
    }
    send(action,value);
  }
  function syncWork(){
    const city=official();
    if(!sceneBuild||sceneBuild.busy||city&&sceneBuild.seed!==city.seed)return;
    if(!city||previewStage){
      const seed=sceneBuild.seed,signature='preview/'+active+'/'+seed;
      if(workSignature!==signature){
        workSignature=signature;send('workState',{live:false,seed});
      }
      return;
    }
    const sites=city.sites.map(s=>({...s,cost:s.required}));
    const signature=JSON.stringify([city.seed,city.progress,sites,active===townState.world.activeEra]);
    if(signature!==workSignature){
      workSignature=signature;
      send('workState',{live:true,seed:city.seed,progress:city.progress,sites});
    }
    if(city.progress===0&&sites.length&&active===townState.world.activeEra){
      const opening=active+'/'+city.seed;
      if(!seenOpeningSites.has(opening)){
        seenOpeningSites.add(opening);
        if(focusLot==null)focusLot={step:sites[0].step,inspect:false};
      }
    }
    if(focusLot!=null&&sceneBuild.step===city.progress){
      send('workLocate',{seed:city.seed,...focusLot});focusLot=null;
    }
  }
  function openTown(era,step=null){
    if(!townState?.world.eras[era])return;
    if(rehearsal)endRehearsal();
    const city=official();
    if(city&&!previewStage&&active===era&&frame?.townLive&&(!sceneBuild||sceneBuild.seed===city.seed)){
      focusLot=step==null?null:{step};previewStage=false;workSignature='';syncWork();taskPanel?.render();return;
    }
    writeTownUrl(era,{push:location.href!==productHome.href||active!==era});
    show({resumeTown:true});focusLot=step==null?null:{step};
  }
  const evolution=el('evolution'),enterButton=el('evolution-enter');
  const returnButton=el('evolution-return'),evolutionMessage=el('evolution-message');
  const formalVisitKey='milestone.formalVisit';
  const townResetKey='milestone.townReset';
  let ceremony,rehearsal,enteredEra,dismissedEra,scenePaused=false,paintToken=0,lastControls;
  let evolutionArt;
  function savedEntry(){
    try{
      const [binding,last]=JSON.parse(localStorage.getItem(formalVisitKey)||'[]');
      if(binding===townState.boundAt&&Object.hasOwn(eras,last)&&
        eraOrder.indexOf(last)<=eraOrder.indexOf(townState.world.activeEra))return last;
    }catch{}
  }
  function rememberEntry(era){
    const last=savedEntry();
    enteredEra=eraOrder.indexOf(last)>eraOrder.indexOf(era)?last:era;
    try{
      localStorage.setItem(formalVisitKey,JSON.stringify([townState.boundAt,enteredEra]));
    }catch{}
  }
  function pendingPromotion(){
    const city=official();
    return !!city&&active===enteredEra&&eraOrder.indexOf(active)<eraOrder.indexOf(townState.world.activeEra)&&
      city.progress===city.max&&!previewStage;
  }
  function parkScene(){
    saveTownClock();
    const saved={frame,active,ready,detail,sceneBuild,sceneMenuState,previewStage,workSignature,focusLot,scenePaused,
      controls:lastControls,town:sceneTownName,following:el('detail-follow').getAttribute('aria-pressed')==='true',preferences};
    frame.dataset.parked='true';frame.inert=true;frame=null;
    return saved;
  }
  function restoreScene(saved){
    frame?.remove();
    ({frame,active,ready,sceneBuild,sceneMenuState,previewStage,workSignature,focusLot,scenePaused,preferences}=saved);
    delete frame.dataset.parked;delete frame.dataset.ceremony;frame.inert=false;
    showEraIdentity(saved.town);
    root.querySelector('.model-plate').replaceChildren(frame.detailCanvas);
    if(saved.detail){showDetail(saved.detail);showFollowing(saved.following);}
    else clearDetail();
    lastControls=saved.controls;update(saved.controls);
    if(sceneMenuState)menu(sceneMenuState);
  }
  function endRehearsal(){
    if(includeDebug&&rehearsal){
      const original=rehearsal;
      rehearsal=null;el('end-rehearsal').hidden=true;restoreScene(original);
      if(!ceremony)debugTitle.focus({preventScroll:true});
    }
  }
  function closeEvolution(played,cancel=false){
    if(ceremony!==played)return;
    clearTimeout(played.timer);clearTimeout(played.fallback);played.stopArt?.();
    if(cancel){
      if(played.debug)endRehearsal();
      else {
        dismissedEra=played.from;
        if(played.source)restoreScene(played.source);
      }
    }
    if(frame)delete frame.dataset.ceremony;
    ceremony=null;layout.classList.remove('celebrating');evolution.close();
    (includeDebug&&played.debug ? (cancel?debugTitle:el('end-rehearsal')) : el('task-toggle'))?.focus({preventScroll:true});
    if(sceneMenuState)menu(sceneMenuState);
  }
  function waitForScene(played,arrival){
    clearTimeout(played.fallback);
    played.fallback=setTimeout(()=>{
      if(ceremony!==played)return;
      played.phase='failed';played.token=null;evolution.dataset.phase='failed';
      evolutionMessage.textContent=arrival?'下一座城镇暂时无法打开。':'收官场景暂时无法打开。';
      enterButton.textContent='重试';enterButton.hidden=false;returnButton.hidden=false;
      enterButton.onclick=()=>loadEvolutionScene(played,arrival);
      enterButton.focus({preventScroll:true});
    },24000);
  }
  function loadEvolutionScene(played,arrival){
    played.phase=arrival?'loading':'framing';played.token=null;
    evolution.dataset.phase=played.phase;
    evolution.classList.toggle('evolution-covered',arrival||played.debug);
    enterButton.hidden=true;returnButton.hidden=true;
    evolutionMessage.textContent=arrival?'正在进入'+eras[played.to][0]+'…':'正在取景…';
    if(arrival||played.debug){
      const era=arrival?played.to:played.from;
      show({resumeTown:true,staged:{era,live:!played.debug,seed:arrival?reviewSeeds[era]:played.seed,
        step:arrival?String(foundingStep):'full',planVersion:arrival?undefined:played.planVersion}});
    }
    frame.dataset.ceremony='true';
    waitForScene(played,arrival);
    checkEvolution();
  }
  const arrivalStep=played=>played.debug?foundingStep:official()?.progress??0;
  function checkEvolution(){
    const played=ceremony;
    if(!played||played.token!=null||!ready||!sceneBuild||sceneBuild.busy||document.hidden)return;
    if(played.phase!=='framing'&&played.phase!=='loading')return;
    const finale=played.phase==='framing';
    const expected=finale?sceneBuild.max:arrivalStep(played);
    if(sceneBuild.step!==expected||sceneBuild.settledStep!==expected&&!(finale&&scenePaused))return;
    played.token=++paintToken;
    send('present',{token:played.token,finale,settle:scenePaused});
  }
  function showCelebration(played){
    played.phase='celebration';evolution.dataset.phase='celebration';
    evolution.classList.remove('evolution-covered');
    el('evolution-origin').textContent=sceneBuild.event+' · 落成';
    evolutionMessage.textContent='';
    const begin=art=>{
      if(ceremony!==played)return;
      const route=art?.evolutionRoutes[played.from];
      if(route){
        for(const name of ['accent','bright','color','dark'])evolution.style.setProperty('--celebration-'+name,route[name]);
        el('evolution-title').textContent=route.title;
        played.stopArt=art.drawEvolution(evolution.querySelector('canvas'),played.from,played.reduced,played.illustration);
      }
      const presentButton=()=>{
        if(ceremony!==played)return;
        played.phase='waiting';evolution.dataset.phase='waiting';
        enterButton.textContent='进入下一时代';enterButton.hidden=false;
        enterButton.onclick=()=>{
          if(played.phase!=='waiting')return;
          if(!played.debug)played.source=parkScene();
          loadEvolutionScene(played,true);
        };
        enterButton.focus({preventScroll:true});
      };
      if(played.reduced)presentButton();
      else played.timer=setTimeout(presentButton,route?.duration??3900);
    };
    evolutionArt??=import('../source/era-evolution.js').catch(error=>{
      console.error('庆祝画面载入失败',error);evolutionArt=undefined;
    });
    evolutionArt.then(begin);
  }
  function paintedEvolution(token){
    const played=ceremony;if(!played||token!==played.token)return;
    played.token=null;
    if(played.phase==='framing'){
      clearTimeout(played.fallback);showCelebration(played);return;
    }
    if(played.phase!=='loading')return;
    // A newer construction snapshot can arrive while the first frame is drawing.
    if(sceneBuild?.settledStep!==arrivalStep(played)){checkEvolution();return;}
    clearTimeout(played.fallback);
    if(includeDebug&&played.debug)el('end-rehearsal').hidden=false;
    else {
      writeTownUrl(played.to,{push:true});frame.transient=false;
      rememberEntry(played.to);updateEraHistory();dismissedEra=null;
      try{localStorage.setItem(key,active);}catch{}
      saveVisit(played.source.frame,played.source.active,played.source.previewStage);
      played.source.frame.remove();played.source=null;
    }
    played.phase='reveal';evolution.dataset.phase='reveal';
    evolutionMessage.textContent='';
    played.timer=setTimeout(()=>closeEvolution(played),played.reduced?35:730);
  }
  function playEvolution(from,debugPreview=false){
    const to=nextEra(from);
    if(ceremony||rehearsal||!to)return;
    const played=ceremony={from,to,debug:includeDebug&&debugPreview,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
    played.illustration=new Image();
    played.illustration.src=new URL('source/evolution-art/'+from+'.webp',home).href;
    if(includeDebug&&debugPreview){
      played.seed=from===active&&sceneBuild?sceneBuild.seed:reviewSeeds[from];
      played.planVersion=from===active?frame.planVersion:currentPlans[from];
      rehearsal=parkScene();
      preferences={...preferences};
    }
    closeDebug();taskPanel?.close();
    if(!debugPreview)clearDetail(true);
    evolution.dataset.era=to;
    for(const name of ['accent','bright','color','dark'])evolution.style.removeProperty('--celebration-'+name);
    evolution.toggleAttribute('data-reduced',played.reduced);
    el('evolution-origin').textContent=eras[from][0];
    el('evolution-title').textContent=eras[to][0];
    el('evolution-destination').textContent=eras[from][0]+' → '+eras[to][0];
    layout.classList.add('celebrating');
    evolution.showModal();el('evolution-title').focus({preventScroll:true});
    loadEvolutionScene(played,false);
  }
  evolution.oncancel=event=>{
    event.preventDefault();
    if(ceremony&&ceremony.phase!=='reveal')closeEvolution(ceremony,true);
  };
  returnButton.onclick=()=>{if(ceremony)closeEvolution(ceremony,true);};
  if(includeDebug)el('end-rehearsal').onclick=endRehearsal;
  function maybeCelebrate(){
    if(!ready||ceremony||rehearsal||dismissedEra===active||document.hidden||!pendingPromotion())return;
    if(sceneBuild&&sceneBuild.step===sceneBuild.max&&!sceneBuild.busy&&(scenePaused||sceneBuild.settledStep===sceneBuild.max))
      playEvolution(active);
  }
  document.addEventListener('visibilitychange',()=>{checkEvolution();maybeCelebrate();});
  function options(control,choices,value){
    const key=JSON.stringify(choices);
    if(control.dataset.choices!==key){
      control.replaceChildren(...choices.map(([id,label,disabled])=>Object.assign(new Option(label,id),{disabled:Boolean(disabled)})));
      control.dataset.choices=key;
    }
    control.value=value;
  }
  const viewButton=el('view'),viewMenu=el('view-menu');
  function closeViews(focus=false){
    viewMenu.hidden=true;viewButton.setAttribute('aria-expanded','false');
    if(focus)viewButton.focus();
  }
  function openViews(){
    closeDebug();viewMenu.hidden=false;viewButton.setAttribute('aria-expanded','true');
    (viewMenu.querySelector('[aria-checked=true]')||viewMenu.firstElementChild)?.focus();
  }
  viewButton.onclick=()=>viewMenu.hidden?openViews():closeViews(true);
  viewButton.onkeydown=event=>{
    if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();openViews();}
  };
  viewMenu.onkeydown=event=>{
    const rows=[...viewMenu.children],index=rows.indexOf(root.activeElement);
    const next={ArrowDown:(index+1)%rows.length,ArrowUp:(index+rows.length-1)%rows.length,Home:0,End:rows.length-1}[event.key];
    if(next!==undefined){event.preventDefault();rows[next].focus();}
  };
  el('camera-view').addEventListener('focusout',event=>{
    if(!el('camera-view').contains(event.relatedTarget))closeViews();
  });
  function updateViews(views,current,busy){
    const signature=JSON.stringify(views),selected=views.find(([id])=>id===current);
    viewButton.disabled=!views.length||Boolean(busy);
    el('view-name').textContent=selected?.[1]||(views.length?'当前视角':'选择机位');
    if(viewButton.disabled)closeViews();
    if(viewMenu.dataset.choices!==signature){
      closeViews();
      viewMenu.replaceChildren(...views.map(([id,label])=>{
        const row=document.createElement('button');
        row.type='button';row.tabIndex=-1;row.setAttribute('role','menuitemradio');row.textContent=label;
        row.onclick=()=>{closeViews(true);command('view',id);};return row;
      }));
      viewMenu.dataset.choices=signature;
    }
    views.forEach(([id],i)=>viewMenu.children[i].setAttribute('aria-checked',String(id===current)));
  }
  let upcomingAction=null;
  function menu(state={}){
    sceneMenuState=state;
    const {build}=state;
    const views=(state.views??[]).filter(([,,unbuilt])=>!unbuilt);
    const previous=sceneBuild;
    sceneBuild=build;
    if(detail&&(previous?.step!==build?.step||previous?.seed!==build?.seed||previous?.busy!==build?.busy))refreshDetail();
    updateViews(views,state.view,build?.busy);
    const prosperity=el('prosperity');
    el('building-progress').hidden=!build;
    if(build){
      const countedFounder=(frame?.foundingArrival && build.seed===frame.eraVisit?.seed) || official()?.lots?.[0]?.initial ? 1 : 0;
      const percent=Math.floor(1000*(build.step+countedFounder)/Math.max(1,build.max+countedFounder))/10;
      prosperity.max=100;prosperity.value=percent;
      const percentText=percent+'%';
      el('progress-percent').textContent=percentText;
      prosperity.setAttribute('aria-valuetext',percentText);
      const previewing=build.step!==build.progress;
      el('progress-label').textContent=previewing||previewStage?'本世代建设进度 · 预览':'本世代建设进度';
    }
    if(includeDebug)updateConstructionDebug(build);
    syncWork();checkEvolution();maybeCelebrate();
  }
  const updateConstructionDebug = includeDebug ? function(build){
    el('construction').hidden=!build;
    el('insideUpcoming').hidden=true;
    el('requested-preview').disabled=!build||!!build.busy;
    upcomingAction=null;
    if(build){
      const previewing=build.step!==build.progress;
      el('count').textContent=el('progress-percent').textContent;
      updatePreview(build.seed);
      const samples=build.seeds??[];
      options(el('samples'),[['','选择样本'],...samples.map(([seed,name])=>[seed,name+' · '+seed])],
        samples.some(([seed])=>seed===build.seed)?build.seed:'');
      if(root.activeElement!==el('seed'))el('seed').value=build.seed;
      el('step').max=build.max;el('step').value=build.step;
      el('land').textContent=build.land;
      el('growthState').textContent=previewing?'预览中 · ':'';
      el('event').textContent=build.event;
      el('step').setAttribute('aria-valuetext','第 '+(build.step+1)+' 项 · '+build.event);
      el('resume').hidden=build.step===build.progress&&!(official()&&previewStage);el('master').hidden=build.step===build.max;
      el('next').textContent=build.nextLabel??'建设下一项';el('next').hidden=!!official()||!dev||!build.develop||previewing;
      el('next').disabled=!!build.busy||build.progress>=build.max&&(!build.nextLabel||build.step===build.progress);
      const stops=build.milestones??[];
      const stageTitle=(s,name)=>s===0?'开局 · '+name:(s===build.max?'满建':'第 '+(s+1)+' 项')+' · '+name;
      options(el('stage'),[['','选择成长阶段'],...stops.map(([s,name])=>[s,stageTitle(s,name)])],
        stops.some(([s])=>s===build.step)?build.step:'');
      const next=stops.find(([s])=>s>build.step);
      const following=nextEra(active);
      if(next)upcomingAction={step:next[0],label:'预览 · '+next[1],title:'预览'+stageTitle(...next)};
      else if(following&&build.step===build.max)upcomingAction={era:following,label:'前往'+eras[following][0],title:'查看下一时代的城镇'};
      const city=official();
      if(city&&!previewStage&&build.seed===city.seed){
        const site=city.sites[0],project=site||city.lots[city.progress+1];
        if(project){
          const label=site?'施工 · '+site.name+' '+site.earned+'/'+site.required:'下一项 · '+project.name;
          upcomingAction={work:project.step,locate:!!site,label,title:project.name+' · 需要 '+project.required+' 个任务'};
        }else if(pendingPromotion()){
          upcomingAction={celebrate:true,label:'观看落成庆祝',title:'观看庆祝并确认进入下一时代'};
        }else if(following&&eraOrder.indexOf(following)<=eraOrder.indexOf(enteredEra)){
          const onward=following,finale=city.lots[city.progress]?.name??'城镇';
          upcomingAction={town:onward,label:finale+'已落成 · 前往'+eras[onward][0],title:'前往正在建设的城镇'};
        }
      }
      const upcoming=el('insideUpcoming');
      upcoming.hidden=!upcomingAction;
      if(upcomingAction){upcoming.textContent=upcomingAction.label+' →';upcoming.title=upcomingAction.title;}
      for(const c of el('construction').querySelectorAll('input,select,button:not(#next)'))c.disabled=!!build.busy;
    }
  } : null;
  function previewStop(step){
    command('milestone',step);
    closeDebug();
    debugTitle.focus({preventScroll:true});
  }
  if(includeDebug){
    el('insideUpcoming').onclick=()=>{
      if(upcomingAction?.work!=null){
        el('construction').open=false;
        if(upcomingAction.locate)openTown(active,upcomingAction.work);
        taskPanel?.showLot(active,upcomingAction.work);
      }else if(upcomingAction?.celebrate){dismissedEra=null;playEvolution(active);}
      else if(upcomingAction?.town)openTown(upcomingAction.town);
      else if(upcomingAction?.era)browseEra(upcomingAction.era);
      else if(upcomingAction)previewStop(upcomingAction.step);
    };
    el('stage').onchange=()=>{if(el('stage').value!=='')previewStop(Number(el('stage').value));};
    for(const id of ['changeSeed','master','resume','next'])el(id).onclick=()=>command(id);
    el('step').onchange=()=>command('step',el('step').value);
    el('samples').onchange=()=>{if(el('samples').value!=='')command('seed',Number(el('samples').value));};
    el('seed').onchange=()=>{if(el('seed').reportValidity()){command('seed',el('seed').value);el('seed').blur();}};
    el('requested-preview').onclick=()=>{
      if(!requestedPreview)return;
      const {step}=requestedPreview;
      requestedPreview=null;el('requested-preview').hidden=true;
      previewStop(step);
    };
  }
  window.addEventListener('blur',()=>{if(root.activeElement===frame){closeDebug();closeViews();}});
  const preview=dev?document.createElement('a'):null;
  if(includeDebug&&preview){preview.textContent='开发预览';el('construction').querySelector('.popover').append(preview);}
  function updatePreview(seed){
    if(!preview)return;
    const url=new URL(location.href);preview.hidden=url.searchParams.get('develop')==='1';
    if(seed!=null)url.searchParams.set('seed',String(seed));
    url.searchParams.set('develop','1');preview.href=url.href;
  }
  let preferences={};
  let clockDraft=false, updateDebugClock;
  if(includeDebug){
    const fields={season:['季节','自动','春','夏','秋','冬'],weather:['天气'],
      speed:['生活','1×','2×','5×'],climateSpeed:['天时','1×','2×','4×','5×','10×']};
    const mildChoices=[['auto','自动'],['0','晴天'],['1','多云'],['2','小雨'],['3','大雨'],['4','雾天']];
    const winterChoices=mildChoices.map(choice=>{
      if(choice[0]==='2')return ['5','小雪'];
      if(choice[0]==='3')return ['6','大雪'];
      return choice;
    });
    const climate=root.querySelector('.climate-bar'),clockForm=el('debug-clock');
    const clockDay=el('clock-day'),clockTime=el('clock-time');
    clockForm.oninput=()=>{clockDraft=true;};
    clockForm.onsubmit=event=>{
      event.preventDefault();
      const day=clockDay.valueAsNumber,hour=clockTime.valueAsNumber/3600000;
      if(!Number.isSafeInteger(day)||!Number.isFinite(hour))return;
      clockDraft=false;
      frame?.contentWindow.postMessage({type:'era-command',action:'clock',value:{day,hour}},origin);
    };
    debug.addEventListener('toggle',()=>{if(!debug.open){clockDraft=false;update(lastControls);}});
    const debugEra=el('debug-era');
    let debugRoute,debugPlay,debugSeason;
    if(localHost){
      debugSeason=document.createElement('fieldset');debugSeason.id='debug-season';
      const legend=document.createElement('legend');legend.textContent='切换季节';debugSeason.append(legend);
      for(const [season,label] of ['入春 · 花开','入夏 · 艳阳','入秋 · 落叶','入冬 · 降雪'].entries()){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        button.onclick=()=>{
          closeDebug();debugTitle.focus({preventScroll:true});
          preferences.season=String(season);
          frame?.contentWindow.postMessage({type:'era-command',action:'switch-season',value:season},origin);
        };
        debugSeason.append(button);
      }
      const player=document.createElement('div');player.className='evolution-player';
      for(const era of eraOrder)debugEra.add(new Option(eras[era][0],era));
      debugEra.onchange=()=>browseEra(debugEra.value);
      debugRoute=document.createElement('select');debugRoute.setAttribute('aria-label','预演升代路线');
      for(const from of eraOrder.slice(0,-1))debugRoute.add(new Option(eras[from][0]+' → '+eras[nextEra(from)][0],from));
      debugPlay=document.createElement('button');debugPlay.type='button';debugPlay.textContent='预演进化';
      debugPlay.onclick=()=>{closeDebug();playEvolution(debugRoute.value,true);};
      player.append(debugRoute,debugPlay);el('construction').after(player);
    }
    for(const [key,[title,...items]] of Object.entries(localHost?fields:{})){
      const label=document.createElement('label'),select=document.createElement('select');
      label.append(title,select);climate.append(label);select.id=key;
      select.setAttribute('aria-label',title);
      items.forEach((item,i)=>select.add(new Option(item,item.endsWith('×')?item.slice(0,-1):i===0?'auto':String(i-1))));
      select.onchange=()=>{preferences[key]=select.value;applyPreferences();};
    }
    if(debugSeason)climate.append(debugSeason);
    updateDebugClock=state=>{
      const values=state.climate;
      if(localHost){
        const disabled=!ready||!values?.enabled||state.live===false;
        for(const input of clockForm.elements)input.disabled=disabled;
        if(!clockDraft){
          clockDay.value=values?.day??'';
          clockTime.value=values?.time??'';
        }
      }
      for(const select of climate.querySelectorAll('select')){
        select.disabled=!ready||!values?.enabled||state.live===false;
        if(select.id==='weather'){
          const winter=values?.seasonIndex===3,choices=winter?winterChoices:mildChoices;
          const value=winter?({'2':'5','3':'6'}[values.weather]??values.weather):values?.weather;
          options(select,choices,choices.some(([id])=>id===value)?value:'auto');
        }else if(values)select.value=values[select.id];
      }
      if(debugPlay){
        debugEra.value=active;
        debugRoute.disabled=debugPlay.disabled=!ready||!!rehearsal;
        debugSeason.disabled=!ready||!values?.enabled||state.live===false;
      }
    };
  }
  let active,frame,ready=false;
  let visitDay='';
  async function reportVisit(){
    if (includeDebug || !localHost || !ready || !official() || previewStage || document.hidden) return;
    const day=new Date().toDateString();
    if (visitDay===day) return;
    visitDay=day;
    try{
      const response=await fetch('/api/construction/analytics/visit',{method:'POST'});
      if (!response.ok) visitDay='';
    }catch{visitDay='';}
  }
  if(localHost && !includeDebug){
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void reportVisit();});
  }
  function selected(choice){
    if(Object.hasOwn(eras,choice))return choice;
    if(entryEra)return entryEra;
    try{const saved=localStorage.getItem(key);if(Object.hasOwn(eras,saved))return saved;}catch{}
    return 'ancient';
  }
  function eraUrl(era){
    const url=entryEra?new URL(location.href):new URL(productHome);
    const develop=dev&&new URL(location.href).searchParams.get('develop')==='1';
    url.search='';url.hash='';url.searchParams.set('era',era);if(develop)url.searchParams.set('develop','1');return url;
  }
  function browseEra(era){
    if(rehearsal)endRehearsal();
    closeDebug();if(era===active)return;
    if(townState?.world.eras[era]&&eraOrder.indexOf(era)<=eraOrder.indexOf(enteredEra)&&
      (official()||visits.has('live:'+era)))writeTownUrl(era,{push:true});
    else history.pushState(null,'',eraUrl(era));
    show();
  }
  // Weather symbols from the installed Phosphor regular icon set.
  const weatherPaths=[
  "M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm72,88a64,64,0,1,1-64-64A64.07,64.07,0,0,1,192,128Zm-16,0a48,48,0,1,0-48,48A48.05,48.05,0,0,0,176,128ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z",
  "M164,72a76.2,76.2,0,0,0-20.26,2.73,55.63,55.63,0,0,0-9.41-11.54l9.51-13.57a8,8,0,1,0-13.11-9.18L121.22,54A55.9,55.9,0,0,0,96,48c-.58,0-1.16,0-1.74,0L91.37,31.71a8,8,0,1,0-15.75,2.77L78.5,50.82A56.1,56.1,0,0,0,55.23,65.67L41.61,56.14a8,8,0,1,0-9.17,13.11L46,78.77A55.55,55.55,0,0,0,40,104c0,.57,0,1.15,0,1.72L23.71,108.6a8,8,0,0,0,1.38,15.88,8.24,8.24,0,0,0,1.39-.12l16.32-2.88a55.74,55.74,0,0,0,5.86,12.42A52,52,0,0,0,84,224h80a76,76,0,0,0,0-152ZM56,104a40,40,0,0,1,72.54-23.24,76.26,76.26,0,0,0-35.62,40,52.14,52.14,0,0,0-31,4.17A40,40,0,0,1,56,104ZM164,208H84a36,36,0,1,1,4.78-71.69c-.37,2.37-.63,4.79-.77,7.23a8,8,0,0,0,16,.92,58.91,58.91,0,0,1,1.88-11.81c0-.16.09-.32.12-.48A60.06,60.06,0,1,1,164,208Z",
  "M158.66,196.44l-32,48a8,8,0,1,1-13.32-8.88l32-48a8,8,0,0,1,13.32,8.88ZM232,92a76.08,76.08,0,0,1-76,76H132.28l-29.62,44.44a8,8,0,1,1-13.32-8.88L113.05,168H76A52,52,0,0,1,76,64a53.26,53.26,0,0,1,8.92.76A76.08,76.08,0,0,1,232,92Zm-16,0A60.06,60.06,0,0,0,96,88.46a8,8,0,0,1-16-.92q.21-3.66.77-7.23A38.11,38.11,0,0,0,76,80a36,36,0,0,0,0,72h80A60.07,60.07,0,0,0,216,92Z",
  "M120,208H72a8,8,0,0,1,0-16h48a8,8,0,0,1,0,16Zm64-16H160a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Zm-24,32H104a8,8,0,0,0,0,16h56a8,8,0,0,0,0-16Zm72-124a76.08,76.08,0,0,1-76,76H76A52,52,0,0,1,76,72a53.26,53.26,0,0,1,8.92.76A76.08,76.08,0,0,1,232,100Zm-16,0A60.06,60.06,0,0,0,96,96.46a8,8,0,0,1-16-.92q.21-3.66.77-7.23A38.11,38.11,0,0,0,76,88a36,36,0,0,0,0,72h80A60.07,60.07,0,0,0,216,100Z"
];
  function update(state={}){
    const values=state.climate;
    if(values)updateAudio(values);
    // Round only the HUD's HH:MM suffix. The debug controls use the exact minute.
    const label=(values?.label||'').replace(/(:[0-5])\d$/,(_,tens)=>tens+'0');
    const clock=el('world-clock');
    if(clock.title!==label){
      clock.title=label;
      const [year,day,season,weather,time]=label.split(/\s*·\s*/);
      el('season-name').textContent=season||'';el('weather-name').textContent=weather||'';
      el('town-year').textContent=year||'';el('season-day').textContent=day||'';
      const symbol={'晴天':0,'多云':1,'小雨':2,'大雨':2,'雾天':3}[weather],icon=el('weather-icon');
      if(icon.dataset.weather!==weather){
        icon.dataset.weather=weather||'';
        const snow=weather==='小雪'||weather==='大雪';
        icon.innerHTML=snow?'<svg viewBox="0 0 24 24" class="snow-icon"><path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M3.5 10.6l4.1-1.1-1.1-4.1m14 8-4.1 1.1 1.1 4.1M3.5 13.4l4.1 1.1-1.1 4.1m14-8-4.1-1.1 1.1-4.1"/></svg>':
          symbol==null?'':'<svg viewBox="0 0 256 256"><path d="'+weatherPaths[symbol]+'"/></svg>';
      }
      clock.querySelector('time').textContent=time||'';
    }
    updateDebugClock?.(state);
    for(const b of buttons){
      const action=b.dataset.action;
      b.disabled=!ready||state.live===false||action==='in'&&state.atNear||action==='out'&&state.atFar;
      if(action==='drag'){
        const panning=state.drag==='pan';
        b.setAttribute('aria-pressed',String(panning));
        b.setAttribute('aria-label',panning?'拖动方式：平移':'拖动方式：旋转');
        b.title=panning?'切换为旋转':'切换为平移';
      }
      if(action==='pause'){
        b.setAttribute('aria-pressed',String(!!state.paused));
        b.title=state.paused?'继续':'暂停';
        b.setAttribute('aria-label',b.title);
      }
    }
  }
  const visits=new Map();
  function saveTownClock(){
    if(!frame?.townClock||frame.transient||previewStage||frame.binding!==townState?.boundAt)return;
    const clock=frame.sceneClock?.();
    if(clock)frame.townClock.save(clock);
  }
  addEventListener('pagehide',saveTownClock);
  document.addEventListener('visibilitychange',async ()=>{
    if(document.hidden){saveTownClock();return;}
    const source=frame;
    if(!source?.townClock||source.transient||previewStage||ceremony)return;
    await taskPanel.refresh(true);
    if(source===frame&&!document.hidden&&source.townClock.stale(townState.clocks?.[active]))show({resumeTown:true});
  });
  setInterval(()=>{if(!document.hidden)saveTownClock();},5000);
  function saveVisit(source,era,preview){
    if(!source||source.transient||source.townLive&&source.binding!==townState?.boundAt)return;
    const visit=source.captureVisit?.();
    if(visit)visits.set((source.townLive?'live:':'')+era,{...visit,planVersion:source.planVersion,previewStage:preview,
      foundingArrival:source.foundingArrival && visit.seed===source.eraVisit?.seed});
  }
  const eraHistory=el('era-history');
  function updateEraHistory(){
    const unlocked=eraOrder.slice(0,eraOrder.indexOf(enteredEra)+1).filter(era=>{
      const city=townState?.world.eras[era];
      return city&&(era===enteredEra||city.progress===city.max);
    });
    const available=unlocked.length>1&&unlocked.includes(active)&&!rehearsal;
    eraHistory.hidden=!available;el('period').hidden=available;
    if(!available)return;
    if(eraHistory.dataset.eras!==unlocked.join()){
      eraHistory.replaceChildren(...unlocked.map(era=>new Option(eras[era][0],era)));
      eraHistory.dataset.eras=unlocked.join();
    }
    eraHistory.value=active;
  }
  eraHistory.onchange=()=>{
    taskPanel?.close();
    openTown(eraHistory.value);
  };
  function showEraIdentity(town){
    finishRename();nameTown(town);el('period').textContent=eras[active][0];updateEraHistory();
  }
  function show({resumeTown=false,staged}={}){
    saveTownClock();
    saveVisit(frame,active,previewStage);
    const route=townRoute();
    const requestedEra=eraOrder.indexOf(route.era);
    const unlocked=requestedEra>=0&&requestedEra<=eraOrder.indexOf(enteredEra);
    active=staged?.era??(route.live&&townState?(unlocked?route.era:enteredEra):selected(route.era));
    clearDetail();closeDebug();
    sceneBuild=sceneMenuState=null;workSignature='';previewStage=false;focusLot=null;scenePaused=false;
    if(includeDebug){requestedPreview=null;el('requested-preview').hidden=true;}
    const canonical=staged?eraUrl(active):route.url;
    const params=canonical.searchParams;
    if(!includeDebug)params.delete('develop');
    if(staged){
      params.delete('develop');
      if(staged.live)params.set('town','live');
      else {params.set('seed',staged.seed);params.set('step',staged.step);}
    }
    if(['ancient','medieval'].includes(active)){
      if(params.has('view')&&!params.has('camera'))params.set('camera',params.get('view'));
      params.delete('view');
    }else if(params.has('camera')&&!params.has('view')){
      params.set('view',params.get('camera'));params.delete('camera');
    }
    for(const flag of ['mode','scene','edition'])params.delete(flag);
    if(location.protocol==='file:'){
      const local=new URL('http://127.0.0.1:5173/');local.search=canonical.search;local.searchParams.set('era',active);
      location.replace(local);return;
    }
    const [,town,path]=eras[active],url=new URL(path,home);
    const live=staged?staged.live:route.live;
    const city=live&&townState?.world.eras[active];
    const previous=(!staged||city)&&visits.get((city?'live:':'')+active);
    const previewVersion=staged?.planVersion??(params.has('planVersion') ? Number(params.get('planVersion'))
      : !params.has('seed') ? previous?.planVersion : undefined);
    const latest=currentPlans[active];
    const planVersion=city?(townState.planVersions?.[active]??1):previewVersion>=1&&previewVersion<=latest?previewVersion:latest;
    if(!city&&planVersion<latest)params.set('planVersion',String(planVersion));
    else params.delete('planVersion');
    if(!staged){
      if(city)writeTownUrl(active);
      else if(route.live&&!route.era&&!canonical.search&&!canonical.hash)writeTownUrl();
      else if(!route.live){
        if(!entryEra)canonical.pathname=productHome.pathname;
        params.set('era',active);
        if(canonical.href!==location.href)history.replaceState(null,'',canonical);
      }
    }
    url.search=canonical.search;url.hash=canonical.hash;url.searchParams.set('era',active);
    url.searchParams.set('planVersion',planVersion);
    if(city){url.searchParams.set('seed',city.seed);url.searchParams.delete('step');url.searchParams.delete('develop');}
    if(!staged)try{localStorage.setItem(key,active);}catch{}
    showEraIdentity(town);
    ready=false;lastControls=undefined;
    if(includeDebug){clockDraft=false;updatePreview();el('construction').open=false;}
    update();menu();
    const next=document.createElement('iframe');next.name='town-era-scene';next.title=el('town-name').textContent+'场景';next.src=url.href;
    next.townGesture=event=>{if(frame===next)audio?.sceneGesture(event);};
    next.detailCanvas=document.createElement('canvas');
    next.detailCanvas.setAttribute('aria-label','实物预览，可拖动旋转');
    next.detailCanvas.title='拖动旋转';
    root.querySelector('.model-plate').replaceChildren(next.detailCanvas);
    next.townLive=Boolean(city);
    next.era=active;next.transient=!!staged;
    next.eraInitialPreferences=preferences;
    if(staged)next.dataset.ceremony='true';
    next.planVersion=planVersion;
    const remembered=previous?.planVersion===planVersion?previous:null,seed=params.get('seed');
    const explicitView=['step','view','camera','item','line','map'].some(k=>params.has(k));
    if(city){
      previewStage=!!(!resumeTown&&remembered?.previewStage&&remembered.seed===city.seed);
      next.binding=townState.boundAt;
      next.townClock=taskPanel.clock(active);
      const clock=next.townClock.initial ?? (remembered?.seed===city.seed&&!remembered.previewStage?remembered.clock:undefined);
      if(clock&&!previewStage){
        preferences={...preferences};
        for(const field of ['paused','speed','climateSpeed','season','weather']){
          if(clock[field]!=null)preferences[field]=clock[field];
        }
        next.eraInitialPreferences=preferences;
      }
      next.eraVisit={...(previewStage?remembered:{}),seed:city.seed,progress:city.progress,
        step:previewStage?remembered.step:city.progress,clock:previewStage?remembered.clock:clock};
    }else if(remembered&&(seed==null||Number(seed)===remembered.seed)){
      // A seed alone identifies a city, including on browser Back. Keep its
      // construction progress. An explicitly requested scene supplies its own
      // preview and camera instead of reopening a previously focused milestone.
      next.foundingArrival=remembered.foundingArrival;
      next.eraVisit=explicitView?{seed:remembered.seed,progress:remembered.progress,clock:remembered.clock}:remembered;
    }else if(staged ? staged.step===String(foundingStep) : active!=='ancient' && seed==null && !explicitView){
      // A new era preview has built all founding lots, so construction can
      // continue from the displayed stage just as it does after an evolution.
      const foundingSeed=staged?Number(staged.seed):crypto.getRandomValues(new Uint32Array(1))[0];
      next.foundingArrival=true;
      next.eraVisit={seed:foundingSeed,step:foundingStep,progress:foundingStep};
    }
    if(frame)frame.replaceWith(next);else layout.append(next);
    frame=next;
  }
  function applyPreferences(){frame.contentWindow.postMessage({type:'era-command',action:'preferences',value:preferences},origin);}
  for(const b of buttons)b.onclick=()=>{
    const action=b.dataset.action;
    if(action==='pause'){preferences.paused=b.getAttribute('aria-pressed')!=='true';applyPreferences();}
    else if(action==='drag'){preferences.drag=b.getAttribute('aria-pressed')==='true'?'rotate':'pan';applyPreferences();}
    else frame.contentWindow.postMessage({type:'era-command',action},origin);
  };
  addEventListener('message',e=>{
    if(e.source!==frame?.contentWindow||e.origin!==(origin==='*'?'null':origin))return;
    if(e.data?.type==='era-object-sound'){
      if(!ceremony&&!layout.classList.contains('quiet'))void audio?.pick(active,e.data.detail);
      return;
    }
    if(e.data?.type==='era-painted'){paintedEvolution(e.data.token);return;}
    if(e.data?.type==='era-object-detail'){if(!ceremony&&!layout.classList.contains('quiet'))showDetail(e.data.detail);return;}
    if(e.data?.type==='era-detail-follow-state'&&detail?.selection===e.data.selection){showFollowing(e.data.enabled);return;}
    if(e.data?.type==='era-object-activity'&&detail?.selection===e.data.selection){
      detail.note=e.data.note;refreshDetail();return;
    }
    if(e.data?.type==='era-escape'){escape();return;}
    if(e.data?.type==='era-menu'){menu(e.data.menu);return;}
    if(e.data?.type==='era-work-select'){
      const city=official();
      if(city&&!previewStage&&city.seed===e.data.seed&&Number.isInteger(e.data.step))
        taskPanel?.showLot(active,e.data.step);
      return;
    }
    if(e.data?.type==='era-location'){
      if(typeof e.data.townName==='string')nameTown(e.data.townName);
      if(frame.transient||townRoute().live)return;
      const url=new URL(location.href);
      for(const field of ['seed','step','edition']){
        if(e.data[field]!=null)url.searchParams.set(field,String(e.data[field]));else url.searchParams.delete(field);
      }
      history.replaceState(null,'',url);
      return;
    }
    if(e.data?.type!=='era-controls')return;
    const justReady=!ready;ready=true;scenePaused=!!e.data.paused||e.data.live===false;lastControls=e.data;update(e.data);if(justReady)taskPanel?.render();
    if(justReady)void reportVisit();
    checkEvolution();maybeCelebrate();
    if(e.data.live!==false&&e.data.climate?.enabled&&Object.keys(preferences).some(key=>
      preferences[key]!==((key==='drag'||key==='paused')?e.data[key]:e.data.climate[key])))applyPreferences();
  });
  addEventListener('popstate',()=>{
    if(ceremony)closeEvolution(ceremony,ceremony.phase!=='reveal');
    if(rehearsal)endRehearsal();
    show();
  });
  if(localHost){
    // Shared by the external script in source/ and the inlined era exports one level below home.
    import('../source/construction-panel.js').then(({mountConstructionPanel})=>{
      taskPanel=mountConstructionPanel({root,home,onReturn:()=>openTown(enteredEra),onLocate:openTown,
        isPreview:()=>!official()||previewStage,
        wantsTown:()=>townRoute().live,
        viewedEra:()=>active,
        sceneUrl:era=>new URL(eras[era][2],home),
        getPreviewScene(era,city){
          if(active!==era||!official()||previewStage)return null;
          if(!sceneBuild||sceneBuild.busy||sceneBuild.seed!==city.seed||sceneBuild.step!==city.progress)return;
          return sceneBuild.settledStep < city.progress ? null : frame;
        },
        onOpen(){closeDebug();el('object-detail').hidden=true;},
        onClose(){el('object-detail').hidden=!detail;},
        onPreview:includeDebug ? (era,lot)=>{
          openTown(era);requestedPreview=lot;
          const button=el('requested-preview');
          button.textContent='预览 · '+lot.name;button.hidden=false;button.disabled=!sceneBuild||!!sceneBuild.busy;
          el('construction').open=true;debug.open=true;debugTitle.focus({preventScroll:true});
        } : undefined,onState(next){
        const first=townState?.boundAt!==next.boundAt;
        if(first&&townState&&ceremony&&!ceremony.debug&&ceremony.phase!=='reveal')closeEvolution(ceremony,true);
          let reset=first&&!!townState&&next.resetAt===next.boundAt;
          if(first&&next.resetAt){
            try{
              if(localStorage.getItem(townResetKey)!==String(next.resetAt)){
                for(const era of eraOrder)localStorage.removeItem(namePrefix+era);
                localStorage.removeItem(formalVisitKey);localStorage.removeItem(key);
                localStorage.setItem(townResetKey,String(next.resetAt));reset=true;
              }
            }catch{}
          }
          if(reset&&rehearsal){
            if(ceremony)closeEvolution(ceremony,true);
            else endRehearsal();
          }
        townState=next;
        el('token-count').textContent=next.tokenUsage?.total?.toLocaleString('zh-CN') ?? '—';
        refreshDetail();
        if(first){dismissedEra=null;rememberEntry(savedEntry()??next.world.activeEra);}
          if(reset){
            visits.clear();seenOpeningSites.clear();
            if(townRoute().live){
              writeTownUrl(enteredEra);show({resumeTown:true});return;
            }
            if(frame)nameTown(sceneTownName);
          }
        updateEraHistory();
        if(rehearsal)return;
        if(first&&townRoute().live){
          show();return;
        }
        if(frame?.townLive && frame.planVersion!==(next.planVersions?.[active] ?? 1)&&!ceremony){
          show({resumeTown:true});return;
        }
        if(sceneMenuState)menu(sceneMenuState);
      }});
      // Preview-only development servers have no collector to contact.
      return fetch('/api/construction/presence',{cache:'no-store',signal:AbortSignal.timeout(8000)})
        .then(r=>r.ok?r.json():null).then(result=>result?.available?taskPanel.refresh():null)
        .catch(()=>{});
    }).catch(error=>console.error('任务面板载入失败',error))
      .finally(()=>{if(!frame)show();});
  }else show();
})();
