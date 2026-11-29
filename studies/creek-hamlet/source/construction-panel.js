// Local task text is always rendered through textContent, including search results.
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(text, action, className) {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
const eraNames = {ancient:'远古', medieval:'中世纪', sailing:'大航海', industrial:'工业', modern:'现代'};
const stamp = time => time ? new Date(time).toLocaleString('zh-CN', {month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '';
const api = '/api/construction/';
const chunk = 15;

export function mountConstructionPanel({root, home, onOpen, onClose, onState, onLocate, onReturn, onPreview, getEnteredEra}) {
  const toggle = root.getElementById('task-toggle');
  const panel = root.getElementById('town-tasks');
  const css = element('link');
  css.rel = 'stylesheet';
  css.href = new URL('source/construction-panel.css', home).href;
  root.append(css);
  toggle.hidden = false;
  panel.innerHTML = `
    <div class="task-head"><h2>任务与建设</h2><button type="button" data-close aria-label="关闭任务详情">×</button></div>
    <div class="task-status" role="status"></div>
    <div class="task-site"></div>
    <div class="task-body"></div>`;
  const body = panel.querySelector('.task-body'), status = panel.querySelector('.task-status');
  const site = panel.querySelector('.task-site');
  const search = element('input');
  search.type = 'search'; search.placeholder = '搜索任务线或请求'; search.setAttribute('aria-label', search.placeholder);
  let snapshot, token, timer, refreshing, binding = false, bindError = '', disconnected = false;
  let selected, selectedLot, catalogEra, limit = chunk, query = '', byTask = new Map();

  function open(show = true) {
    panel.hidden = !show;
    toggle.setAttribute('aria-expanded', String(show));
    if (show) { onOpen(); render(); }
    else { onClose(); root.getElementById('status-switch').focus({preventScroll:true}); }
  }
  toggle.addEventListener('click', () => open(panel.hidden));
  panel.querySelector('[data-close]').onclick = () => open(false);
  function taskRow(task) {
    const row = button('', () => { selected = task.id; selectedLot = null; render(); }, 'task-row');
    row.append(element('span', task.title || '任务详情'), element('small', stamp(task.completedAt || task.startedAt)));
    return row;
  }
  function showLot(era, step) {
    selected = null; selectedLot = {era, step};
    open();
  }
  function locate(era, lot) {
    open(false);
    onLocate(era, lot.step);
    selected = null; selectedLot = {era,step:lot.step};
    render();

  }
  function lotButton(era, lot) {
    const world = snapshot.world.eras[era], built = lot.step <= world.progress;
    const onsite = world.sites.some(s => s.step === lot.step);
    const row = button('', () => built || onsite ? locate(era,lot) : showLot(era,lot.step), 'task-row');
    row.append(element('span', lot.name), element('small', built ? '已建成 · 定位' : onsite ? '施工中 · 定位' : '备料 · 详情'));
    return row;
  }
  function bindButton() {
    const action = button(binding ? '正在绑定…' : '绑定本地 Codex', bind, 'task-primary');
    action.disabled = binding; return action;
  }
  async function request(path, options = {}) {
    const response = await fetch(api + path, {
      cache:'no-store', signal:AbortSignal.timeout(10000), ...options,
      headers:{...(token ? {Authorization:'Bearer ' + token} : {}), ...options.headers}
    });
    if (!response.ok) {
      if (response.status === 401) token = null;
      const detail=await response.json().catch(()=>null);
      throw Error(detail?.error || '本机服务返回 ' + response.status);
    }
    return response.json();
  }
  async function bind() {
    if (binding) return;
    binding = true; bindError = ''; render();
    try {
      const response = await fetch('/api/construction/bind', {method:'POST',headers:{'X-Town-Bind':'local'},signal:AbortSignal.timeout(30000)});
      if (!response.ok) {
        const info = await response.json().catch(()=>null);
        throw Error(info?.error || '无法启动采集器，请通过项目的本地开发或预览服务打开城镇。');
      }
      if (refreshing) await refreshing;
      await refresh(true);
      if (!snapshot) throw Error('采集器尚未响应，请重新连接。');
      onReturn(snapshot.world.activeEra);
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
          snapshot = next; byTask = new Map();
          for (const [era, built] of Object.entries(next.world.eras)) {
            for (const lot of built.lots) for (const id of lot.taskIds || []) {
              if (!byTask.has(id)) byTask.set(id, []);
              byTask.get(id).push([era, lot]);
            }
          }
          onState(next); render();
        } else if (recovered) render();
      } catch {
        disconnected = true;
        if (!panel.hidden) render();
      }
    })().finally(() => { refreshing = null; });
    return refreshing;
  }
  async function assign(turn, target, control, note) {
    control.disabled = true;
    try {
      await request('assign', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({turnId:turn.id,taskId:target || null})});
      if (refreshing) await refreshing;
      await refresh(true);
    } catch (error) { note.textContent = '调整失败 · ' + error.message; control.disabled = false; }
  }
  function grouping(turn, task) {
    const box = element('details', null, 'task-grouping');
    box.append(element('summary', '调整任务归属'));
    const control = element('select'); control.setAttribute('aria-label', '选择任务线');
    control.add(new Option('选择目标任务线', ''));
    if (task.turns.length > 1) control.add(new Option('作为一条独立任务', '__new'));
    for (const other of snapshot.tasks.filter(t => t.id !== task.id && t.project === task.project)) {
      control.add(new Option(other.title || '未命名任务', other.id));
    }
    if (control.options.length === 1) return null;
    const note = element('small');
    const save = button('保存归属', () => assign(turn, control.value === '__new' ? null : control.value, save, note));
    save.disabled = true;
    control.onchange = () => { save.disabled = !control.value; };
    note.textContent = '保存后按新的任务归属重新核算建设。';
    box.append(control, save, note); return box;
  }
  function taskDetail(task) {
    body.append(button('‹ 所有任务', back, 'task-back'), element('h3', task.title || '任务详情'));
    const info = [task.state === 'running' ? '进行中' : '已完成', task.project, stamp(task.startedAt), stamp(task.completedAt)].filter(Boolean);
    body.append(element('p', info.join(' · '), 'task-meta'));
    if (Number.isFinite(task.usage?.totalTokens)) body.append(element('p', task.usage.totalTokens.toLocaleString() + ' tokens', 'task-meta'));
    body.append(element('h4', '原始请求'));
    for (const turn of task.turns || [task]) {
      const entry = element('div', null, 'task-turn');
      const info = [stamp(turn.startedAt)];
      if (turn.completedAt) info.push('完成于 ' + stamp(turn.completedAt));
      if (Number.isFinite(turn.usage?.totalTokens)) info.push(turn.usage.totalTokens.toLocaleString() + ' tokens');
      entry.append(element('small', info.filter(Boolean).join(' · ')), element('p', turn.requestText || turn.title || '请求正文待读取'));
      const controls = grouping(turn, task); if (controls) entry.append(controls);
      body.append(entry);
    }
    const projects = byTask.get(task.id) || [];
    body.append(element('h4', '参与建设 · ' + projects.length));
    if (!projects.length) body.append(element('p', task.state === 'running' ? '完成核实后，这里会列出参与的工程。' : '暂无关联实物。', 'task-meta'));
    for (const [era, lot] of projects) body.append(lotButton(era, lot));
  }
  function lotDetail(era, step) {
    const world = snapshot.world.eras[era], lot = world?.lots.find(l => l.step === step);
    if (!lot) { back(); return; }
    const listName = catalogEra ? '‹ 建设清单' : '‹ 所有任务';
    body.append(button(listName, () => { selected = selectedLot = null; render(); }, 'task-back'), element('h3', lot.name));
    const done = step <= world.progress, onsite = world.sites.some(s => s.step === step);
    const phase = done ? '已建成' : onsite ? '施工中' : lot.taskIds.length ? '备料中' : '待开工';
    body.append(element('p', eraNames[era] + ' · ' + phase + ' · ' + lot.taskIds.length + '/' + lot.required + ' 条任务线', 'task-meta'));
    if (onsite && lot.required > lot.earned) {
      body.append(element('p', '还需 ' + (lot.required - lot.earned) + ' 条不同任务线完成。', 'task-meta'));
    }
    body.append(button(done || onsite ? '在地图中查看' : '预览建成样式', () => {
      open(false);
      if (done || onsite) onLocate(era,step); else onPreview(era,step);

    }));
    body.append(element('h4', '贡献任务'));
    for (const id of lot.taskIds) {
      const task = snapshot.tasks.find(t => t.id === id);
      if (task) body.append(taskRow(task));
    }
    if (!lot.taskIds.length) body.append(element('p', step === 0 ? '开局随居民抵达。' : '等待第一条任务线完成。', 'task-meta'));
  }
  const groups = element('div');
  const eraSelect = element('select');
  eraSelect.setAttribute('aria-label', '查看建设清单的时代');
  eraSelect.onchange = () => {
    catalogEra = eraSelect.value; query = search.value = ''; limit = chunk; render();
  };
  function listGroups() {
    groups.replaceChildren();
    const needle = query.trim().toLocaleLowerCase();
    if (catalogEra) {
      const world = snapshot.world.eras[catalogEra];
      const lots = world.lots.filter(l => !needle || l.name.toLocaleLowerCase().includes(needle));
      groups.append(element('h4', eraNames[catalogEra] + '建设清单 · ' + lots.length));
      for (const lot of lots.slice(0,limit)) {
        const row = button('', () => showLot(catalogEra,lot.step), 'task-row');
        const cost = lot.earned + '/' + lot.required + ' 条任务线';
        const tally = lot.required === 0 ? '开局' : lot.step <= world.progress ? '已建成 · ' + cost : cost;
        row.append(element('span', (lot.step+1) + ' · ' + lot.name), element('small', tally));
        groups.append(row);
      }
      if (lots.length > limit) groups.append(button('查看更多', () => { limit += chunk; listGroups(); }));
      return;
    }
    const matches = snapshot.tasks.filter(t => !needle || [t.title,t.project,...(t.turns || []).map(r=>r.requestText)].join(' ').toLocaleLowerCase().includes(needle));
    for (const state of ['running', 'completed']) {
      const tasks = matches.filter(t => t.state === state).sort((a,b)=>(b.completedAt || b.startedAt) - (a.completedAt || a.startedAt));
      groups.append(element('h4', (state === 'running' ? '进行中' : '已完成') + ' · ' + tasks.length));
      for (const task of tasks.slice(0,limit)) groups.append(taskRow(task));
      if (tasks.length > limit) groups.append(button('查看更多', () => { limit += chunk; listGroups(); }));
      if (!tasks.length) groups.append(element('p', needle ? '没有匹配的任务线' : state === 'running' ? '当前没有进行中的任务' : '完成的任务线会出现在这里', 'task-meta'));
    }
  }
  search.oninput = () => { query = search.value; limit = chunk; listGroups(); };
  function back() { selected = selectedLot = catalogEra = null; render(); }
  function render() {
    if (panel.hidden) return;
    if (!snapshot) {
      status.textContent = bindError || '绑定后，本机各项目完成的任务线会共同建设这座城镇。';
      site.replaceChildren(); body.replaceChildren(bindButton()); return;
    }
    status.textContent = disconnected ? '本机服务连接中断 · 正在重连' : snapshot.connected ? '本地 Codex 已连接' : (snapshot.issue || '等待本地 Codex 连接');
    const era = snapshot.world.activeEra, city = snapshot.world.eras[era], target = city?.sites?.[0] || city?.lots?.[city.progress + 1];
    site.replaceChildren();
    const entered = getEnteredEra?.() ?? era;
    site.append(button(eraNames[entered] + ' · 返回正式城镇', () => { onReturn(entered); back(); }));
    if (target) site.append(button((city.sites.length ? '查看工地 · ' : '下一项 · ') + target.name,
      () => city.sites.length ? locate(era,target) : showLot(era,target.step)));
    site.append(button(catalogEra ? '任务列表' : '建设清单', () => {
      catalogEra = catalogEra ? null : era; selected = selectedLot = null;
      query = search.value = ''; limit = chunk; render();
    }));
    search.placeholder = catalogEra ? '搜索本时代实物' : '搜索任务线或请求'; search.setAttribute('aria-label',search.placeholder);
    const task = selected && snapshot.tasks.find(t => t.id === selected);
    if (task || selectedLot || !body.contains(search)) {
      body.replaceChildren();
      if (task) { taskDetail(task); return; }
      if (selectedLot) { lotDetail(selectedLot.era,selectedLot.step); return; }
      body.append(search, groups);
    }
    if (catalogEra) {
      const eras = Object.keys(eraNames).filter(era => snapshot.world.eras[era]);
      if (eras.join() !== eraSelect.dataset.eras) {
        eraSelect.replaceChildren(...eras.map(era => new Option(eraNames[era], era)));
        eraSelect.dataset.eras = eras.join();
      }
      eraSelect.value = catalogEra;
      if (eras.length > 1 && !body.contains(eraSelect)) body.prepend(eraSelect);
    } else eraSelect.remove();
    listGroups();
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!document.hidden && snapshot) await refresh();
      else if (!document.hidden && (!panel.hidden || new URL(location.href).searchParams.get('town') === 'live') && !binding) {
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
  return {refresh,showLot,render,open,close(){if(!panel.hidden)open(false);},showTask(id){selected=id;selectedLot=null;open();}};
}
