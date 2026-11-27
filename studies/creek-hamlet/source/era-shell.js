// Also inlined in the standalone scene exports so file:// bookmarks work offline.
(()=>{
  if(window.parent!==window && window.name==='town-era-scene')return;
  window.townEraShell=true;
  const script=document.currentScript;
  const home=new URL(script.dataset.home||'index.html',location.href);
  const entryEra=script.dataset.scene;
  const cleanup=document.createElement('script');cleanup.type='module';
  cleanup.src=new URL('source/clear-preview-seeds.js',home);document.head.append(cleanup);
  const eras={
    ancient:['远古','溪湾村','../era-growth/index.html'],medieval:['中世纪','河港镇','../era-growth/index.html'],
    sailing:['大航海时代','晴帆港','../sail-harbor/port/index.html'],industrial:['工业时代','灰湾工业城','../ironworks/index.html'],
    modern:['现代','海岬市','../modern-harbor/index.html'],
  };
  const origin=location.protocol==='file:'?'*':location.origin;
  const key='milestone.townReview.era';
  const shell=document.createElement('div');
  // Isolate the fixed chrome from the individual scene styles in offline exports.
  shell.style.cssText='position:fixed;inset:0;z-index:10;background:#f7f4eb';
  const root=shell.attachShadow({mode:'open'});
  root.innerHTML=`
    <style>
      :host{color-scheme:light;color:#303b34;font:14px/1.4 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
      *{box-sizing:border-box}
      .layout{height:100%;display:grid;grid-template-rows:auto auto auto minmax(0,1fr)}
      header{background:#f7f4eb;border-bottom:1px solid #cecbbd;display:flex;align-items:center;gap:clamp(14px,3vw,50px);padding:0 clamp(14px,2.8vw,48px);min-height:59px}
      h1{font:650 clamp(20px,2vw,27px)/1.2 "Songti SC",Georgia,serif;letter-spacing:.08em;margin:0;white-space:nowrap}
      nav,.controls,.drag,.zoom{display:flex;align-items:center}
      nav{align-self:stretch;gap:clamp(8px,1.4vw,25px);overflow-x:auto;scrollbar-width:none}
      [hidden]{display:none!important}a{display:grid;align-items:center;white-space:nowrap;padding:0 2px;border-bottom:3px solid transparent;color:#62675d;font-size:13px;text-decoration:none}
      a[aria-current=page]{color:#365c4f;border-color:#4e7764;font-weight:650}
      .controls{margin-left:auto;gap:9px;flex-shrink:0}
      .drag,.zoom{padding:2px;border:1px solid #d4d0c2;border-radius:5px;gap:1px}
      button{cursor:pointer;font:inherit;font-size:13px;color:inherit;border:0;border-radius:3px;background:transparent;padding:5px 10px;white-space:nowrap}
      button[aria-pressed=true]{background:#466654;color:white}button:disabled{opacity:.42;cursor:default}
      button:enabled:hover:not([aria-pressed=true]),a:hover{background:#e8e6da}
      :is(button,a):focus-visible{outline:2px solid #ac7546;outline-offset:-2px}
      .zoom button{width:31px;font-size:18px;line-height:19px;padding:4px}iframe{display:block;width:100%;height:100%;border:0;background:#f7f4eb}
      @media(max-width:850px){header{gap:14px;padding-inline:12px}nav{gap:8px}.controls{gap:4px}button{padding:5px 7px}}
      @media(max-width:685px){header{display:grid;grid-template-columns:1fr auto;gap:3px 6px;padding:7px 10px 0}nav{grid-column:1/-1;grid-row:2;gap:clamp(10px,4vw,22px)}nav a{padding:5px 2px}.controls{grid-column:2;grid-row:1}h1{font-size:19px}.controls button{font-size:12px}.zoom button{font-size:16px;width:25px}}
      .climate-bar{display:flex;align-items:center;justify-content:flex-end;gap:clamp(10px,2vw,28px);padding:4px clamp(14px,2.8vw,48px);background:#f7f4eb;border-bottom:1px solid #d7d4c8;font-size:12px}
      .climate-bar output{margin-right:auto;color:#466654;font-variant-numeric:tabular-nums;white-space:nowrap}
      .climate-bar label{display:flex;align-items:center;gap:5px;white-space:nowrap}
      .climate-bar select{font:inherit;color:inherit;background:#fffdf7;border:1px solid #d4d0c2;border-radius:3px;padding:2px}
      @media(max-width:660px){.climate-bar{justify-content:flex-start;gap:3px 8px;flex-wrap:wrap;padding:3px 10px}.climate-bar output{flex-basis:100%}.climate-bar label{gap:2px}}
      .scene-menu{min-height:41px;display:flex;align-items:center;gap:12px;min-width:0;padding:5px clamp(14px,2.8vw,48px);background:#faf8ef;border-bottom:1px solid #d4d0c2;font-size:13px}
      .scene-menu label{display:flex;align-items:center;gap:5px;white-space:nowrap}
      .scene-menu :is(select,input){color:inherit;font:inherit;border:1px solid #c9cbbc;background:#fffdf7;border-radius:4px;padding:3px 5px;max-width:100%;min-width:0}
      .scene-menu select{max-width:14em}#view{width:12em}.scene-menu button,.scene-menu summary{background:#efeee3;border:1px solid #ced0bf;border-radius:4px;padding:4px 9px}
      .scene-menu summary{cursor:pointer;white-space:nowrap}.scene-menu details{position:relative}
      .popover{position:absolute;z-index:2;top:calc(100% + 6px);left:0;width:max-content;max-width:calc(100vw - 24px);padding:12px;display:grid;gap:9px;color:#303b34;background:#faf8ef;border:1px solid #c4c7b7;border-radius:5px;box-shadow:0 4px 16px #28382b24}
      .popover .row{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.popover input[type=number]{width:9em}.popover input[type=range]{accent-color:#466654;flex:1}
      #construction{margin-left:auto}#construction .popover{left:auto;right:0;width:min(355px,calc(100vw - 24px))}
      .scene-menu output{color:#566951}.scene-menu #time{width:7em}.scene-menu #extra .popover{left:auto;right:0}
      .clock-popover{position:relative;align-self:stretch;width:0}.clock-popover input{position:absolute;z-index:2;top:100%;right:0;min-width:8em}
      header h1{width:7em;flex:none;overflow:hidden;text-overflow:ellipsis}
      @media(max-width:685px){header h1{width:auto;min-width:0}}
      .scene-menu #upcoming,.scene-menu #insideUpcoming{color:#315646;background:#e9eee4;border-color:#aebcaa;font-weight:550}
      #upcoming{max-width:23em;overflow:hidden;text-overflow:ellipsis}#insideUpcoming{display:none}
      #growthState{font-weight:600}#event:empty{display:none}
      #construction .popover{max-height:65vh;overflow:auto}
      @media(max-width:950px){#upcoming{display:none}#insideUpcoming{display:block}}
      #compactCount{display:none}
      @media(max-width:360px){.scene-menu #count{display:none}#compactCount{display:inline}}
      @media(max-width:685px){.scene-menu{gap:4px;padding:4px 8px;font-size:12px}.scene-menu select{max-width:9em}.scene-menu label{gap:3px}.scene-menu summary{padding:4px}.scene-menu #time{width:5em}#view{width:clamp(5em,19vw,9em)}.scene-menu .popover{position:fixed;inset:auto 8px auto auto;margin-top:5px}.scene-menu .popover select{max-width:100%}#construction .popover,#extra .popover{right:8px}}
    </style>
    <div class="layout"><header><h1></h1><nav aria-label="切换时代"></nav>
      <div class="controls" role="group" aria-label="场景控制">
        <button type="button" id="task-toggle" aria-expanded="false" aria-controls="town-tasks" hidden>任务</button>
        <div class="drag" role="group" aria-label="拖动方式"><button data-action="rotate">旋转</button><button data-action="pan">平移</button></div>
        <button data-action="pause">暂停</button>
        <div class="zoom" role="group" aria-label="缩放"><button data-action="out" aria-label="缩小" title="缩小">−</button><button data-action="in" aria-label="放大" title="放大">＋</button></div>
      </div></header><div class="climate-bar" role="group" aria-label="天气与速度"><output aria-live="off"></output></div>
      <div class="scene-menu" role="group" aria-label="时代场景菜单">
        <label>机位 <select id="view" aria-label="机位"></select></label>
        <label>时刻 <select id="time" aria-label="时刻"><option value="">选择</option><option value="6">日出</option><option value="13">午后</option><option value="18">日落</option><option value="19.5">薄暮</option><option value="23">深夜</option><option value="custom">自定…</option></select></label>
        <div id="customClock" class="clock-popover" hidden><input type="time" id="chosenTime" aria-label="自定时刻"></div>
        <button id="upcoming" hidden></button>
        <details id="construction" hidden><summary><span id="buildLabel">建设</span> <span id="count"></span></summary><div class="popover">
          <div class="row"><label>种子 <input id="seed" type="number" min="0" max="4294967295" step="1" required></label><button id="changeSeed">随机换种</button></div>
          <label>对照种子 <select id="samples"></select></label>
          <output id="land"></output><label>建设进程 <input type="range" id="step" min="0" step="1"><span id="compactCount"></span></label>
          <div><span id="growthState"></span><output id="event" aria-live="off"></output></div>
          <select id="stage" aria-label="成长阶段"></select><button id="insideUpcoming" hidden></button>
          <div class="row"><button id="master">满建预览</button><button id="resume">返回建设进度</button><button id="next">建设下一项</button></div>
        </div></details>
        <details id="extra" hidden><summary>场景工具</summary><div class="popover"><div class="row" id="scene-actions"></div><label id="tracking">跟随 <select id="follow"></select></label></div></details>
      </div></div><section id="town-tasks" role="region" aria-label="任务与建设" hidden></section>`;
  document.body.replaceChildren(shell);
  const layout=root.querySelector('.layout'),nav=root.querySelector('nav'),buttons=root.querySelectorAll('[data-action]');
  const climate=root.querySelector('.climate-bar');
  const el=id=>root.getElementById(id);
  const dev=Boolean(document.querySelector('script[src$="/@vite/client"]'));
  let townState, taskPanel, sceneBuild, sceneMenuState, previewStage=false, workSignature='', focusLot=null, previewLot=null;
  const seenOpeningSites=new Set();
  const opened=new URL(location.href).searchParams;
  let autoTown=!entryEra&&!['era','seed','step','develop','view','camera','town'].some(k=>opened.has(k));
  const official=()=>new URL(location.href).searchParams.get('town')==='live'&&townState?.world.eras[active];
  function send(action,value){frame?.contentWindow.postMessage({type:'era-menu-command',action,value},origin);}
  function command(action,value){
    let city=official();
    if(['milestone','step','stage','master','seed','changeSeed','next'].includes(action)){
      autoTown=false;
      if(city){
        previewStage=true;workSignature='';focusLot=null;
        send('workState',{live:false,seed:city.seed,progress:city.progress,sites:[]});
        if(action==='seed'||action==='changeSeed'){
          const url=new URL(location.href);url.searchParams.set('town','preview');history.replaceState(null,'',url);
        }
        if(action==='next')return;
      }
    }
    if(action==='resume'&&city){
      previewStage=false;workSignature='';syncWork();return;
    }
    send(action,value);
  }
  function syncWork(){
    const city=official();
    if(!city||!sceneBuild||sceneBuild.busy||sceneBuild.seed!==city.seed)return;
    if(previewLot!=null){
      const step=previewLot;previewLot=null;command('milestone',step);return;
    }
    if(previewStage)return;
    const sites=city.sites.map(s=>({...s,cost:s.required}));
    const signature=JSON.stringify([city.seed,city.progress,sites]);
    if(signature!==workSignature){
      workSignature=signature;
      send('workState',{live:true,seed:city.seed,progress:city.progress,sites});
    }
    if(city.progress===0&&sites.length&&active===townState.world.activeEra){
      const opening=active+'/'+city.seed;
      if(!seenOpeningSites.has(opening)){
        seenOpeningSites.add(opening);
        if(focusLot==null)focusLot=sites[0].step;
      }
    }
    if(focusLot!=null&&sceneBuild.step===city.progress){
      send('workLocate',{seed:city.seed,step:focusLot});focusLot=null;
    }
  }
  function openTown(era,step=null){
    if(!townState?.world.eras[era])return;
    autoTown=false;
    const city=official();
    if(city&&active===era&&frame?.townLive&&(!sceneBuild||sceneBuild.seed===city.seed)){
      focusLot=step;previewStage=false;workSignature='';syncWork();return;
    }
    const url=eraUrl(era);url.searchParams.delete('develop');url.searchParams.set('town','live');
    history.pushState(null,'',url);show({resumeTown:true});focusLot=step;
  }
  function options(control,choices,value){
    const key=JSON.stringify(choices);
    if(control.dataset.choices!==key){
      control.replaceChildren(...choices.map(([id,label])=>new Option(label,id)));
      control.dataset.choices=key;
    }
    control.value=value;
  }
  let upcomingAction=null;
  function menu(state={}){
    sceneMenuState=state;
    const {build,views=[],actions=[],follow}=state;
    sceneBuild=build;
    options(el('view'),[['',views.length?'当前视角':'选择机位'],...views],views.some(([id])=>id===state.view)?state.view:'');
    el('view').disabled=!views.length;el('time').disabled=!views.length||state.time===false;
    el('construction').hidden=!build;
    el('upcoming').hidden=el('insideUpcoming').hidden=!build;
    upcomingAction=null;
    if(build){
      updatePreview(build.seed);
      const samples=build.seeds??[];
      options(el('samples'),[['','选择样本'],...samples.map(([seed,name])=>[seed,name+' · '+seed])],
        samples.some(([seed])=>seed===build.seed)?build.seed:'');
      el('compactCount').textContent=el('count').textContent=(build.step+1)+' / '+(build.max+1);
      if(root.activeElement!==el('seed'))el('seed').value=build.seed;
      el('step').max=build.max;el('step').value=build.step;
      el('land').textContent=build.land;
      const previewing=build.step!==build.progress;
      el('buildLabel').textContent=previewing?'预览':'建设';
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
      const nextEra=Object.keys(eras)[Object.keys(eras).indexOf(active)+1];
      if(next)upcomingAction={step:next[0],label:'预览 · '+next[1],title:'预览'+stageTitle(...next)};
      else if(nextEra&&build.step===build.max)upcomingAction={era:nextEra,label:'前往'+eras[nextEra][0],title:'查看下一时代的城镇'};
      const city=official();
      if(city&&!previewStage&&build.seed===city.seed){
        const site=city.sites[0],project=site||city.lots[city.progress+1];
        if(project){
          const label=site?'施工 · '+site.name+' '+site.earned+'/'+site.required:'下一项 · '+project.name;
          upcomingAction={work:project.step,locate:!!site,label,title:project.name+' · 需要 '+project.required+' 条任务线'};
        }else if(townState.world.activeEra!==active){
          const onward=townState.world.activeEra,finale=city.lots[city.progress]?.name??'城镇';
          upcomingAction={town:onward,label:finale+'已落成 · 前往'+eras[onward][0],title:'前往正在建设的城镇'};
        }
      }
      for(const id of ['upcoming','insideUpcoming']){
        const b=el(id);b.hidden=!upcomingAction;b.disabled=!!build.busy;
        if(upcomingAction){b.textContent=upcomingAction.label+' →';b.title=upcomingAction.title;}
      }
      for(const c of el('construction').querySelectorAll('input,select,button:not(#next)'))c.disabled=!!build.busy;
    }
    const actionsBar=el('scene-actions'),key=JSON.stringify(actions);
    if(actionsBar.dataset.choices!==key){
      actionsBar.replaceChildren(...actions.map(([id,label])=>{
        const b=document.createElement('button');b.textContent=label;
        b.onclick=()=>{command(id);el('extra').open=false;};return b;
      }));actionsBar.dataset.choices=key;
    }
    el('tracking').hidden=!follow;
    if(follow)options(el('follow'),follow.choices,follow.value);
    el('extra').hidden=!actions.length&&!follow;
    syncWork();
  }
  function previewStop(step){
    command('milestone',step);
    el('construction').open=false;
    if(root.activeElement?.closest('#construction'))el('construction').querySelector('summary').focus();
  }
  for(const id of ['upcoming','insideUpcoming'])el(id).onclick=()=>{
    if(upcomingAction?.work!=null){
      el('construction').open=false;
      if(upcomingAction.locate)openTown(active,upcomingAction.work);
      taskPanel?.showLot(active,upcomingAction.work);
    }else if(upcomingAction?.town)openTown(upcomingAction.town);
    else if(upcomingAction?.era)nav.querySelector('[data-era="'+upcomingAction.era+'"]').click();
    else if(upcomingAction)previewStop(upcomingAction.step);
  };
  el('stage').onchange=()=>{if(el('stage').value!=='')previewStop(Number(el('stage').value));};
  for(const id of ['changeSeed','master','resume','next'])el(id).onclick=()=>command(id);
  for(const id of ['view','follow','step'])el(id).onchange=()=>{
    if(el(id).value!=='')command(id,el(id).value);else if(id==='follow')command(id,'');
  };
  el('samples').onchange=()=>{if(el('samples').value!=='')command('seed',Number(el('samples').value));};
  el('seed').onchange=()=>{if(el('seed').reportValidity()){command('seed',el('seed').value);el('seed').blur();}};
  el('time').onchange=()=>{
    const custom=el('time').value==='custom';el('customClock').hidden=!custom;
    if(custom){el('chosenTime').focus();return;}
    if(el('time').value)command('hour',Number(el('time').value));el('time').value='';
  };
  el('chosenTime').onchange=()=>{
    const value=el('chosenTime').valueAsNumber;if(!Number.isFinite(value))return;
    command('hour',value/3600000);el('time').value='';el('customClock').hidden=true;
  };
  const panels=[el('construction'),el('extra')];
  for(const panel of panels)panel.addEventListener('toggle',()=>{if(panel.open)for(const other of panels)if(other!==panel)other.open=false;});
  root.addEventListener('pointerdown',e=>{for(const p of panels)if(!p.contains(e.target))p.open=false;});
  window.addEventListener('blur',()=>{if(root.activeElement===frame)for(const p of panels)p.open=false;});
  root.addEventListener('keydown',e=>{if(e.key==='Escape')for(const p of panels)if(p.open){p.open=false;p.querySelector('summary').focus();}});
  const preview=dev?document.createElement('a'):null;
  if(preview){preview.textContent='开发预览';el('construction').querySelector('.popover').append(preview);}
  function updatePreview(seed){
    if(!preview)return;
    const url=new URL(location.href);preview.hidden=url.searchParams.get('develop')==='1';
    if(seed!=null)url.searchParams.set('seed',String(seed));
    url.searchParams.set('develop','1');preview.href=url.href;
  }
  const preferences={};
  const fields={season:['季节','自动','春','夏','秋','冬'],weather:['天气','自动','晴天','多云','小雨','大雨','雾天'],
    speed:['生活','1×','2×','5×'],climateSpeed:['天时','1×','5×','10×']};
  for(const [key,[title,...items]] of Object.entries(fields)){
    const label=document.createElement('label'),select=document.createElement('select');
    label.append(title,select);climate.append(label);select.id=key;
    items.forEach((item,i)=>select.add(new Option(item,item.endsWith('×')?item.slice(0,-1):i===0?'auto':String(i-1))));
    select.onchange=()=>{preferences[key]=select.value;applyPreferences();};
  }
  let active,frame,ready=false;
  function selected(){
    const choice=new URL(location.href).searchParams.get('era');
    if(Object.hasOwn(eras,choice))return choice;
    if(entryEra)return entryEra;
    try{const saved=localStorage.getItem(key);if(Object.hasOwn(eras,saved))return saved;}catch{}
    return 'ancient';
  }
  function eraUrl(era){
    const url=new URL(location.href);
    const develop=dev&&url.searchParams.get('develop')==='1';
    url.search='';url.hash='';url.searchParams.set('era',era);if(develop)url.searchParams.set('develop','1');return url;
  }
  for(const [era,[label]] of Object.entries(eras)){
    const a=document.createElement('a');a.textContent=label;a.href=eraUrl(era);a.dataset.era=era;
    a.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();if(era===active)return;
      autoTown=false;
      const url=new URL(a.href);
      if(townState?.world.eras[era]&&(official()||visits.has('live:'+era)))url.searchParams.set('town','live');
      history.pushState(null,'',url);show();
    };
    nav.append(a);
  }
  function update(state={}){
    const values=state.climate;
    const output=climate.querySelector('output'),label=values?.label||'';
    if(output.textContent!==label)output.textContent=label;
    for(const select of climate.querySelectorAll('select')){
      select.disabled=!ready||!values?.enabled||state.live===false;
      if(values)select.value=values[select.id];
    }
    for(const b of buttons){
      const action=b.dataset.action;
      b.disabled=!ready||state.live===false||action==='in'&&state.atNear||action==='out'&&state.atFar;
      if(action==='rotate'||action==='pan')b.setAttribute('aria-pressed',String(action===state.drag));
      if(action==='pause'){
        b.setAttribute('aria-pressed',String(!!state.paused));b.textContent=state.paused?'继续':'暂停';
      }
    }
  }
  const visits=new Map();
  function show({resumeTown=false}={}){
    const visit=frame?.captureVisit?.();
    if(visit)visits.set((frame.townLive?'live:':'')+active,{...visit,previewStage});
    active=selected();
    sceneBuild=null;workSignature='';previewStage=false;focusLot=null;previewLot=null;
    const canonical=new URL(location.href);
    const params=canonical.searchParams;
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
    if(canonical.href!==location.href)history.replaceState(null,'',canonical);
    const [,town,path]=eras[active],url=new URL(path,home);
    url.search=location.search;url.hash=location.hash;url.searchParams.set('era',active);
    const city=official();
    if(city){url.searchParams.set('seed',city.seed);url.searchParams.delete('step');url.searchParams.delete('develop');}
    if(city&&active===townState.world.activeEra){
      try{localStorage.setItem('milestone.formalVisit',JSON.stringify([townState.boundAt,active]));}catch{}
    }
    try{localStorage.setItem(key,active);}catch{}
    root.querySelector('h1').textContent=town;document.title=town+' · 三维时代';
    for(const a of nav.children){if(a.dataset.era===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
    ready=false;updatePreview();update();menu();for(const p of panels)p.open=false;el('customClock').hidden=true;el('time').value='';
    const next=document.createElement('iframe');next.name='town-era-scene';next.title=town+'场景';next.src=url.href;
    next.townLive=Boolean(city);
    const remembered=visits.get((city?'live:':'')+active),seed=params.get('seed');
    const explicitView=['step','view','camera','item','line','map'].some(k=>params.has(k));
    if(city){
      previewStage=!!(!resumeTown&&remembered?.previewStage&&remembered.seed===city.seed);
      next.eraVisit={...(previewStage?remembered:{}),seed:city.seed,progress:city.progress,step:previewStage?remembered.step:city.progress,clock:remembered?.clock};
    }else if(remembered&&(seed==null||Number(seed)===remembered.seed)){
      // A seed alone identifies a city, including on browser Back. Keep its
      // construction progress. An explicitly requested scene supplies its own
      // preview and camera instead of reopening a previously focused milestone.
      next.eraVisit=explicitView?{seed:remembered.seed,progress:remembered.progress,clock:remembered.clock}:remembered;
    }
    if(frame)frame.replaceWith(next);else layout.append(next);
    frame=next;
  }
  function applyPreferences(){frame.contentWindow.postMessage({type:'era-command',action:'preferences',value:preferences},origin);}
  for(const b of buttons)b.onclick=()=>{
    const action=b.dataset.action;
    if(action==='pause'){preferences.paused=b.getAttribute('aria-pressed')!=='true';applyPreferences();}
    else if(action==='rotate'||action==='pan'){preferences.drag=action;applyPreferences();}
    else frame.contentWindow.postMessage({type:'era-command',action},origin);
  };
  addEventListener('message',e=>{
    if(e.source!==frame?.contentWindow||e.origin!==(origin==='*'?'null':origin))return;
    if(e.data?.type==='era-menu'){menu(e.data.menu);return;}
    if(e.data?.type==='era-work-select'){
      const city=official();
      if(city&&!previewStage&&city.seed===e.data.seed&&Number.isInteger(e.data.step))
        taskPanel?.showLot(active,e.data.step);
      return;
    }
    if(e.data?.type==='era-location'){
      if(typeof e.data.townName==='string'){root.querySelector('h1').textContent=e.data.townName;document.title=e.data.townName+' · 三维时代';}
      const url=new URL(location.href);
      for(const field of ['seed','step','edition']){
        if(!official()&&e.data[field]!=null)url.searchParams.set(field,String(e.data[field]));else url.searchParams.delete(field);
      }
      history.replaceState(null,'',url);
      return;
    }
    if(e.data?.type!=='era-controls')return;
    ready=true;update(e.data);
    if(e.data.live!==false&&e.data.climate?.enabled&&Object.keys(preferences).some(key=>
      preferences[key]!==((key==='drag'||key==='paused')?e.data[key]:e.data.climate[key])))applyPreferences();
  });
  addEventListener('popstate',show);
  // Keep the original history entry independent of subsequent remembered choices.
  const initial=new URL(location.href);
  if(!Object.hasOwn(eras,initial.searchParams.get('era'))){
    initial.searchParams.set('era',selected());history.replaceState(null,'',initial);
  }
  if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
    import('./construction-panel.js').then(({mountConstructionPanel})=>{
      taskPanel=mountConstructionPanel({root,home,onReturn:openTown,onLocate:openTown,
        onPreview(era,step){openTown(era);previewLot=step;syncWork();},onState(next){
        const first=!townState;townState=next;
        if(first&&(autoTown||new URL(location.href).searchParams.get('town')==='live')){
          let era=autoTown?next.world.activeEra:active;
          if(autoTown){
            try{
              const [binding,last]=JSON.parse(localStorage.getItem('milestone.formalVisit')||'[]');
              const previous=next.world.eras[last];
              if(binding===next.boundAt&&previous&&previous.progress===previous.max)era=last;
            }catch{}
          }
          if(next.world.eras[era]){
            const url=eraUrl(era);url.searchParams.set('town','live');
            history.replaceState(null,'',url);autoTown=false;show();return;
          }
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
