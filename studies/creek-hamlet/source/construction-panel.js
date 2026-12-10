import {openTownClock,recoverTownClocks} from './town-clock.js';
// Codex request text and town records are inserted as text, including search results.
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, action, className) {
  const node = element('button', text, className);
  node.type = 'button';
  node.onclick = action;
  return node;
}
const eraNames = {ancient:'远古', medieval:'中世纪', sailing:'大航海', industrial:'工业', modern:'现代'};
const api = '/api/construction/';
const pageSize = 10;
const listState = () => ({limits:{}, scroll:0});

const remainingTasks = lot => '还需完成 '+Math.max(0,lot.required-lot.earned)+' 个任务';
const tokens = count => Number.isSafeInteger(count) ? count.toLocaleString('zh-CN') : '暂无记录';
const usageText = usage => '输入 '+tokens(usage?.inputTokens)+' · 输出 '+tokens(usage?.outputTokens);

// Use the active town whenever possible. When browsing another town's records,
// load its saved plan once and park it after the first fully assembled frame.
function constructionPreviews(getScene, sceneUrl, host) {
  let targets = [], step, era, town, version, source, studio, archive, archiveKey, animation, lastDraw = 0;
  function clearStudio() {
    studio?.dispose();
    studio = source = null;
  }
  function clearArchive() {
    if (archive === source) clearStudio();
    archive?.remove(); archive = archiveKey = null;
  }
  function draw(now) {
    animation = requestAnimationFrame(draw);
    if (document.hidden || now-lastDraw < 50) return;
    lastDraw = now;
    let frame = step > town.progress ? null : getScene(era,town);
    if (frame === null) {
      const key = [era,town.seed,version,step].join(':');
      if (key !== archiveKey) {
        clearArchive();
        archiveKey = key;
        archive = element('iframe');
        archive.name = 'town-era-scene';
        archive.className = 'task-preview-source';
        archive.inert = true;
        archive.tabIndex = -1;
        archive.setAttribute('aria-hidden','true');
        archive.dataset.parked = 'true';
        archive.previewWork = {live:true,seed:town.seed,progress:step,sites:[]};
        const url = sceneUrl(era);
        for (const [key,value] of Object.entries({era,seed:town.seed,step,planVersion:version})) url.searchParams.set(key,value);
        archive.src = url.href;
        host.append(archive);
      }
      if (archive.previewReady) frame = archive;
    } else clearArchive();
    if (source !== frame) { clearStudio(); source = frame; }
    if (!frame?.createLotPortraits) return;
    studio ??= frame.createLotPortraits();
    const viewport = host.getElementById('construction-body').getBoundingClientRect();
    studio.draw(targets.filter(canvas => {
      const rect = canvas.getBoundingClientRect();
      return rect.bottom > viewport.top && rect.top < viewport.bottom;
    }));
  }
  return (nextEra, nextTown, nextVersion, canvases = []) => {
    [era,town,version,targets] = [nextEra,nextTown,nextVersion,canvases];
    if (targets.length) {
      step = Math.max(...targets.map(canvas => Number(canvas.dataset.step)));
      if (!animation) animation = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(animation); animation = null;
      clearStudio(); clearArchive();
    }
  };
}

export function mountConstructionPanel({root, home, onOpen, onClose, onState, onLocate, onReturn, onPreview, isPreview, wantsTown, getPreviewScene, viewedEra, sceneUrl}) {
  const toggle = root.getElementById('task-toggle');
  const panel = root.getElementById('town-tasks');
  const css = element('link');
  css.rel = 'stylesheet';
  css.href = new URL('source/construction-panel.css', home).href;
  root.append(css);
  toggle.hidden = false;
  panel.innerHTML = `
    <header class="task-head"><h2>任务与建设</h2><button type="button" data-close aria-label="关闭任务与建设">×</button></header>
    <div class="task-status" role="status" hidden></div>
    <div class="task-tabs" role="tablist" aria-label="任务与建设" hidden>
      <button type="button" id="construction-tab" role="tab" aria-controls="construction-body" data-tab="construction">建设</button>
      <button type="button" id="tasks-tab" role="tab" aria-controls="construction-body" data-tab="tasks">任务</button>
    </div>
    <div class="task-body" id="construction-body" role="tabpanel"></div>`;

  const body = panel.querySelector('.task-body');
  const status = panel.querySelector('.task-status');
  const tabs = panel.querySelector('.task-tabs');
  const closeButton = panel.querySelector('[data-close]');
  const groups = element('div', null, 'task-groups');
  const townClocks=new Map();
  let snapshot, token, timer, refreshing, binding = false, bindError = '', disconnected = false;
  let tab = 'construction', detailSignature, lastList, connectionPage;
  let calendar, calendarZone;
  let lists = {construction:listState(), tasks:listState()};
  let byTask = new Map(), tasksById = new Map(), trail = [];

  const updatePreviews = constructionPreviews(getPreviewScene,sceneUrl,root);
  const plates = new Map();
  function clearPreviews() {
    plates.clear(); updatePreviews();
  }
  function preview(era,lot,phase) {
    const key = [snapshot.boundAt,era,city().seed,lot.step,phase].join('/');
    if (!plates.has(key)) {
      const plate = element('div',null,'model-plate task-model');
      const canvas = element('canvas');
      canvas.dataset.step = lot.step;
      canvas.setAttribute('aria-label',lot.name+'模型预览，可拖动旋转');
      plate.append(canvas); plates.set(key,plate);
    }
    return plates.get(key);
  }
  function stamp(time) {
    if (!time) return '';
    if (!calendar || calendarZone !== snapshot.timeZone) {
      calendarZone = snapshot.timeZone;
      calendar = new Intl.DateTimeFormat('zh-CN', {
        timeZone:calendarZone, month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'
      });
    }
    return calendar.format(time);
  }
  const taskLabel = task => task.state === 'running' ? '进行中' : '已完成';
  const sourceName = task => task?.source === 'agy' ? 'agy' : 'codex';
  const sourceBadge = task => {
    const name = sourceName(task);
    return element('span', name, 'task-source source-' + name);
  };
  const city = () => snapshot.world.eras[viewedEra() || snapshot.world.activeEra];
  const list = () => lists[tab];


  function open(show = true, restorePosition = false) {
    const wasHidden = panel.hidden;
    panel.hidden = !show;
    toggle.setAttribute('aria-expanded', String(show));
    if (show) {
      onOpen();
      render(restorePosition);
      if (wasHidden) {
        const heading = body.querySelector('h3');
        (heading || tabs.querySelector('[aria-selected=true]:not([hidden])') || closeButton).focus({preventScroll:true});
      }
    } else {
      clearPreviews(); onClose();
      toggle.focus({preventScroll:true});
    }
  }
  toggle.onclick = () => open(panel.hidden);
  closeButton.onclick = () => open(false);
  function rememberPosition() {
    const screen = trail.at(-1) || list();
    screen.scroll = body.scrollTop;
    screen.focus = root.activeElement?.dataset.focus;
  }
  function switchTab(next, focus = false) {
    if (next !== tab || trail.length) {
      if (!trail.length) rememberPosition();
      trail = [];
      tab = next;
      render(true);
    }
    if (focus) tabs.querySelector('[aria-selected=true]').focus();
  }
  for (const control of tabs.querySelectorAll('button')) control.onclick = () => switchTab(control.dataset.tab, true);
  tabs.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'construction' : event.key === 'End' ? 'tasks'
      : tab === 'construction' ? 'tasks' : 'construction';
    switchTab(next, true);
  };
  function showDetail(screen, external = false) {
    if (!snapshot) return;
    if (!panel.hidden) rememberPosition();
    if (external) trail = [];
    trail.push(screen);
    open(true,true);
    body.querySelector('h3')?.focus({preventScroll:true});
  }
  function back() {
    trail.pop();
    render(true);
    if (!restoreFocus((trail.at(-1) || list()).focus)) {
      (body.querySelector('h3') || tabs.querySelector('[aria-selected=true]')).focus({preventScroll:true});
    }
  }
  function restoreFocus(key) {
    if (!key) return false;
    const node = [...body.querySelectorAll('[data-focus]')].find(control => control.dataset.focus === key);
    if (!node) return false;
    node.focus({preventScroll:true});
    return true;
  }
  const showLot = (era, step, external) => showDetail({era, step}, external);
  const showTask = (id, external) => showDetail({id}, external);
  function locate(era, lot) {
    open(false);
    onLocate(era, lot.step);
  }
  function mapButton(era, lot, onsite, focus) {
    const label = (onsite ? '在地图中查看' : '预览地点')+' · '+lot.name;
    const control = button(null, () => {
      if (onsite) locate(era,lot);
      else { open(false); onPreview(era,lot); }
    }, 'task-map');
    control.title = label;
    control.setAttribute('aria-label',label);
    control.dataset.focus = focus;
    control.innerHTML = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M19.5 10c0 5-7.5 11.5-7.5 11.5S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Z"/>
      <circle cx="12" cy="10" r="2.5"/></svg>`;
    return control;
  }
  function lotState(era, lot) {
    const town = snapshot.world.eras[era];
    if (lot.initial) return ['时代初始建设','built'];
    if (lot.step === 0) return ['开局','opening'];
    if (lot.step <= town.progress) return ['已建成','built'];
    if (town.sites.some(site => site.step === lot.step)) return ['施工中','working'];
    return lot.earned ? ['备料中','working'] : ['待开工','pending'];
  }
  function row(title, caption, action, focusKey) {
    const control = action ? button(null,action,'task-row') : element('div',null,'task-row');
    if (focusKey) control.dataset.focus = focusKey;
    const copy = element('span', null, 'task-row-copy');
    copy.append(element('strong', title), element('small', caption));
    control.append(copy);
    if (action) control.append(element('i',null,'task-chevron'));
    return control;
  }
  function lotRow(era, lot, caption) {
    return row(lot.name, caption,
      () => showLot(era, lot.step), 'lot/'+era+'/'+lot.step);
  }
  function previewRow(era,lot,caption,phase) {
    const group = element('div',null,'task-lot-row');
    group.append(preview(era,lot,phase),lotRow(era,lot,caption));
    return group;
  }
  function taskRow(task) {
    const control = button(null, () => showTask(task.id), 'task-row');
    control.dataset.focus = 'task/' + task.id;
    const copy = element('span', null, 'task-row-copy');
    const meta = element('small', null, 'task-row-meta');
    const caption = [taskLabel(task), stamp(task.completedAt || task.startedAt)].filter(Boolean).join(' · ');
    meta.append(sourceBadge(task), element('span', caption));
    copy.append(element('strong', task.title || '任务详情'), meta);
    control.append(copy, element('i', null, 'task-chevron'));
    return control;
  }
  function heading(text) {
    const title = element('h3', text);
    title.tabIndex = -1;
    return title;
  }
  function subsection(parent, title, key, rows, makeRow, empty) {
    const section = element('section', null, 'task-section');
    section.append(element('h4', title));
    const limit = list().limits[key] || pageSize;
    for (const entry of rows.slice(0, limit)) section.append(makeRow(entry));
    if (!rows.length) section.append(element('p', empty, 'task-empty'));
    if (rows.length > limit) {
      const more = button('展开更多'+title, () => {
        list().limits[key] = limit+pageSize;
        renderList();
        const added = sectionFor(key)?.querySelectorAll('.task-row')[limit];
        added?.focus({preventScroll:true});
      }, 'task-more');
      section.append(more);
    }
    section.dataset.section = key;
    parent.append(section);
  }
  function sectionFor(key) {
    return [...groups.children].find(section => section.dataset.section === key);
  }
  function currentCard(era, town) {
    const lot = town.lots[town.progress+1];
    if (!lot) return null;
    const onsite = town.sites.some(site => site.step === lot.step);
    if (!onsite && !lot.earned) return null;
    const [phase,state] = lotState(era,lot);
    const card = element('section', null, 'task-current');
    const label = element('span', phase, 'task-phase '+state);
    const meter = element('progress');
    meter.max = lot.required; meter.value = lot.earned;
    meter.setAttribute('aria-label', '工地任务进度');
    const line = element('div', null, 'task-meter-line');
    line.append(meter, element('span', remainingTasks(lot)));
    const content = element('div',null,'task-current-copy');
    content.append(label,element('h3',lot.name));
    if(onsite||onPreview)content.append(mapButton(era,lot,onsite,'current-map'));
    content.append(line);
    if (onsite) card.append(preview(era,lot,'working'));
    card.append(content);
    return card;
  }
  function renderList() {
    groups.replaceChildren();
    if (tab === 'tasks') {
      clearPreviews();
      for (const [state, title] of [['running','进行中'], ['completed','已完成']]) {
        const rows = snapshot.tasks.filter(task => task.state === state).sort((a,b) =>
          (b.completedAt || b.startedAt) - (a.completedAt || a.startedAt));
        const empty = state === 'running' ? '当前没有进行中的任务' : '完成核实的任务会显示在这里';
        subsection(groups,title,state,rows,taskRow,empty);
      }
      return;
    }
    const era = viewedEra() || snapshot.world.activeEra, town = city();
    const card = currentCard(era,town);
    if (card) groups.append(card);
    const done = town.lots.slice(1,town.progress+1).reverse();
    const upcoming = town.lots.slice(town.progress+(card ? 2 : 1));
    const staged = upcoming.filter(lot => lot.earned || town.sites.some(site => site.step === lot.step));
    if (staged.length) subsection(groups,'其他工地与备料','staged',staged,
      lot => town.sites.some(site => site.step === lot.step)
        ? previewRow(era,lot,remainingTasks(lot),'working') : lotRow(era,lot,remainingTasks(lot)),'');
    subsection(groups,'最近建成','built',done.slice(0,3),lot => previewRow(era,lot,lot.initial?'时代初始建设':stamp(lot.builtAt),'built'),
      '已交付的实物会显示在这里');
    subsection(groups,'待开工','pending',upcoming.filter(lot => !staged.includes(lot)).slice(0,3),lot => row(lot.name,remainingTasks(lot)),
      '暂无后续待开工实物');
    for (const [key,plate] of plates) if (!groups.contains(plate)) plates.delete(key);
    updatePreviews(era,town,snapshot.planVersions?.[era]??1,[...groups.querySelectorAll('.task-model canvas')]);
  }
  async function request(path, options = {}) {
    const response = await fetch(api + path, {
      cache:'no-store', signal:AbortSignal.timeout(10000), ...options,
      headers:{...(token ? {Authorization:'Bearer ' + token} : {}), ...options.headers}
    });
    if (!response.ok) {
      if (response.status === 401) token = null;
      const info = await response.json().catch(()=>null);
      throw Error(info?.error || '本机服务返回 ' + response.status);
    }
    return response.json();
  }
  async function writeClock(packet) {
    const response=await fetch(api+'clock',{method:'POST',keepalive:true,signal:AbortSignal.timeout(8000),headers:{
      Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(packet)});
    if (!response.ok && response.status!==409) {
      if(response.status===401)token=null;
      throw Error('时钟保存失败');
    }
    return (await response.json()).record;
  }
  async function bind() {
    if (binding) return;
    binding = true; bindError = ''; render();
    try {
      const response = await fetch(api+'bind', {method:'POST', headers:{'X-Town-Bind':'local'}, signal:AbortSignal.timeout(30000)});
      if (!response.ok) {
        const info = await response.json().catch(()=>null);
        throw Error(info?.error || '无法连接本机采集器。');
      }
      if (refreshing) await refreshing;
      await refresh(true);
      if (!snapshot) throw Error('采集器尚未响应，请重新连接。');
      onReturn();
      tabs.querySelector('[aria-selected=true]').focus();
    } catch (error) { bindError = error.message; }
    finally { binding = false; render(); }
  }
  function refresh(force = false) {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      try {
        if (!token) token = (await request('session')).token;
        const next = await request('state' + (!force && snapshot ? '?since=' + encodeURIComponent(snapshot.revision) : ''));
        const recovered = disconnected; disconnected = false;
        if (next.world) {
          if (snapshot && next.boundAt !== snapshot.boundAt) {
            tab = 'construction'; trail = [];
            lists = {construction:listState(), tasks:listState()};
            lastList = null;
          }
          if (!snapshot || snapshot.boundAt!==next.boundAt) {
            townClocks.clear();
            await recoverTownClocks(next,writeClock);
          }
          snapshot = next;
          byTask = new Map();
          tasksById = new Map(next.tasks.map(task => [task.id,task]));
          for (const [era, town] of Object.entries(next.world.eras)) {
            for (const lot of town.lots) for (const id of lot.taskIds) {
              if (!byTask.has(id)) byTask.set(id, []);
              byTask.get(id).push({era,lot});
            }
          }
          onState(next); render();
        } else if (recovered) render();
      } catch {
        disconnected = true;
        render();
      }
    })().finally(() => { refreshing = null; });
    return refreshing;
  }
  function detailHeader(title, caption, badge) {
    const header = element('header', null, 'task-record-head');
    const up = button('返回', back, 'task-back');
    up.dataset.focus = 'back';
    const meta = element('p', null, 'task-meta');
    if (badge) {
      meta.classList.add('task-row-meta');
      meta.append(badge, element('span', caption));
    } else {
      meta.textContent = caption;
    }
    header.append(up, heading(title), meta);
    body.append(header);
  }
  function taskDetail(task, projects) {
    const project = task.project?.split('/').filter(Boolean).at(-1);
    const caption = [taskLabel(task), project, stamp(task.completedAt || task.startedAt)].filter(Boolean).join(' · ');
    detailHeader(task.title || '任务详情', caption, sourceBadge(task));
    body.append(element('p','Token 用量 · '+usageText(task.usage),'task-usage'));
    const contribution = element('section', null, 'task-section task-contribution');
    const label = projects.length > 1 ? '旧规则共享贡献'
      : projects.length ? '参与建设的实物' : task.completedAt ? '暂无建设贡献' : '任务完成后参与建设';
    contribution.append(element('h4', label));
    for (const {era,lot} of projects) {
      const [phase] = lotState(era,lot);
      const item = element('div',null,'task-contribution-row');
      item.append(lotRow(era,lot,eraNames[era]+' · '+phase));
      const town = snapshot.world.eras[era];
      if (lot.step <= town.progress || town.sites.some(site => site.step === lot.step)) {
        item.append(mapButton(era,lot,true,'task-map/'+era+'/'+lot.step));
      }
      contribution.append(item);
    }
    body.append(contribution);
    const requests = element('details', null, 'task-requests');
    requests.append(element('summary', '原始请求'));
    for (const turn of task.turns) {
      const entry = element('article', null, 'task-turn');
      const usage = 'Token · '+usageText(turn.usage)+(Number.isSafeInteger(turn.usage?.totalTokens) ? ' · 合计 '+tokens(turn.usage.totalTokens) : '');
      const times = [stamp(turn.startedAt), turn.completedAt ? '完成于 '+stamp(turn.completedAt) : '', usage].filter(Boolean).join(' · ');
      entry.append(element('small', times), element('p', turn.requestText || turn.title || '请求正文待读取'));
      requests.append(entry);
    }
    body.append(requests);
  }
  function lotDetail(era, lot, contributors) {
    const [label,state] = lotState(era,lot);
    const caption = [eraNames[era], label, lot.builtAt ? '建成于 '+stamp(lot.builtAt) : ''].filter(Boolean).join(' · ');
    detailHeader(lot.name, caption);
    const progress = element('section', null, 'task-section task-contribution');
    const onscreen = state === 'built' || state === 'opening' || snapshot.world.eras[era].sites.some(site => site.step === lot.step);
    if (lot.required) progress.append(element('h4', lot.earned >= lot.required ? '已完成 '+lot.required+' 个任务' : remainingTasks(lot)));
    progress.classList.add('task-contribution-row');
    if(onscreen||onPreview)progress.append(mapButton(era,lot,onscreen,'lot-map'));
    body.append(progress);
    if (lot.initial) return;
    const sources = element('section', null, 'task-section');
    sources.append(element('h4', '贡献任务'));
    for (const task of contributors) sources.append(taskRow(task));
    if (!contributors.length) sources.append(element('p', lot.step === 0 ? '随先行居民抵达。' : '尚无贡献记录。', 'task-empty'));
    body.append(sources);
  }
  function renderDetail(screen) {
    const task = tasksById.get(screen.id);
    const lot = snapshot.world.eras[screen.era]?.lots[screen.step];
    if (!task && !lot) {trail.pop(); render(true); return;}
    const projects = task ? byTask.get(task.id) || [] : null;
    const contributors = lot ? lot.taskIds.map(id => tasksById.get(id)).filter(Boolean) : null;
    // An unrelated sync leaves open requests and text selection intact.
    const signature = JSON.stringify(task
      ? [task,projects.map(({era,lot}) => [era,lot,lotState(era,lot)])]
      : [screen.era,lot,lotState(screen.era,lot),contributors]);
    if (signature === detailSignature) return;
    detailSignature = signature;
    const requestsOpen = body.querySelector('.task-requests')?.open;
    body.replaceChildren();
    if (task) {
      taskDetail(task,projects);
      if (requestsOpen) body.querySelector('.task-requests').open = true;
    } else lotDetail(screen.era,lot,contributors);
  }
  function render(forcePosition = false) {
    if (panel.hidden) return;
    const scrollTop = body.scrollTop, focused = root.activeElement?.dataset.focus;
    const note = snapshot ? (disconnected ? '本机连接中断，正在重连' : snapshot.issue || (!snapshot.connected ? '正在连接本机 agy / codex' : ''))
      : bindError || (disconnected ? '正在重连本机服务' : '');
    status.textContent = note;
    status.hidden = !note;
    tabs.hidden = !snapshot;
    if (!snapshot) {
      const connectState = binding ? 'binding' : 'start';
      if (connectionPage === connectState) return;
      connectionPage = connectState;
      body.removeAttribute('aria-labelledby');
      const bindButton = button(binding ? '正在绑定…' : '绑定本机 agy / codex', bind, 'task-primary');
      bindButton.disabled = binding;
      body.replaceChildren(element('p','绑定后，本机 agy 与 codex 已完成的任务会共同推进城镇建设。','task-meta'),bindButton);
      return;
    }
    const screen = trail.at(-1);
    for (const control of tabs.querySelectorAll('button')) {
      const selected = control.dataset.tab === tab;
      control.setAttribute('aria-selected', String(selected));
      control.tabIndex = selected ? 0 : -1;
    }
    body.setAttribute('aria-labelledby', tab === 'construction' ? 'construction-tab' : 'tasks-tab');
    if (screen) {
      clearPreviews();
      lastList = null;
      renderDetail(screen);
    } else {
      detailSignature = null;
      if (lastList !== tab) body.replaceChildren(groups);
      const returnToTown = body.querySelector('.task-return');
      if (isPreview() && !returnToTown) {
        body.append(button('返回正式城镇', () => { open(false); onReturn(); }, 'task-return task-secondary'));
      } else if (!isPreview()) returnToTown?.remove();
      renderList();
      if (lastList !== tab) forcePosition = true;
      lastList = tab;
    }
    body.scrollTop = forcePosition ? (screen || list()).scroll || 0 : scrollTop;
    if (!forcePosition && focused) restoreFocus(focused);
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!document.hidden && snapshot) await refresh();
      else if (!document.hidden && (!panel.hidden || wantsTown()) && !binding) {
        const presence = await fetch(api+'presence',{cache:'no-store',signal:AbortSignal.timeout(8000)})
          .then(r=>r.ok?r.json():null).catch(()=>null);
        if (presence?.available) await refresh();
      }
      schedule();
    }, 3500);
  }
  window.addEventListener('pageshow', schedule);
  window.addEventListener('pagehide', () => clearTimeout(timer));
  schedule();
  return {refresh,render,open,clock(era){
    let clock=townClocks.get(era);
    if(!clock || clock.stale(snapshot.clocks?.[era])){
      clock=openTownClock(snapshot,era,writeClock);
      townClocks.set(era,clock);
    }
    return clock;
  },close(){if(!panel.hidden)open(false);},
    showTask(id){showTask(id,true);},showLot(era,step){showLot(era,step,true);}};
}
