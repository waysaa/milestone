import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowClockwise, ArrowUpRight, BookOpen, BugBeetle, Camera, Check, Code, GitBranch, Leaf, ShieldCheck, Shuffle, Sparkle, X, type Icon } from '@phosphor-icons/react';
import { Village } from './Village';
import { completeTask, counts, createSave, parseSave, placements, stageFor, STORAGE_KEY, TASKS, WORLD_PRESETS, type Save, type TaskType } from './world';

const ICONS: Record<TaskType, Icon> = { feature: Code, fix: BugBeetle, refactor: GitBranch, docs: BookOpen, test: ShieldCheck };
const TYPES = Object.keys(TASKS) as TaskType[];
function load() { try { return parseSave(localStorage.getItem(STORAGE_KEY)) ?? createSave(); } catch { return createSave(); } }

export function App() {
  const [save, setSave] = useState<Save>(load);
  const [recent, setRecent] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; detail: string; type?: TaskType } | null>(null);
  const [worldMenu, setWorldMenu] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [storageProblem, setStorageProblem] = useState(false);
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const world = save.worlds.find(w => w.id === save.activeId)!;
  const c = counts(world), total = world.events.length, stage = stageFor(total);
  const houseCount = Math.min(5 + c.feature, placements(world.seed).length);
  const preset = WORLD_PRESETS.find(p => p.seed === world.seed)!;
  const progress = stage.next ? (total - stage.start) / (stage.next - stage.start) : 1;

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); setStorageProblem(false); } catch { setStorageProblem(true); } }, [save]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 5000); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => { if (!recent) return; const timer = setTimeout(() => setRecent(null), 2200); return () => clearTimeout(timer); }, [recent]);
  useEffect(() => { const close = (e: KeyboardEvent) => { if (e.key === 'Escape') { setWorldMenu(false); setResetConfirm(false); setToast(null); } }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, []);

  function simulate(type: TaskType) {
    const id = crypto.randomUUID(), next = completeTask(world, type, id);
    setSave(prev => ({ ...prev, worlds: prev.worlds.map(w => w.id === world.id ? completeTask(w, type, id) : w) }));
    setRecent(id);
    setToast({ title: next.events.at(-1)!.message, detail: TASKS[type].hint + '。一次完成，变成一点新生活。', type });
  }
  function fastForward() {
    const events = TYPES.map(type => ({ type, id: crypto.randomUUID() }));
    setSave(prev => ({ ...prev, worlds: prev.worlds.map(w => w.id === world.id ? events.reduce((next, e) => completeTask(next, e.type, e.id), w) : w) }));
    setRecent(events[0].id); setToast({ title: '五次完成，五种新的变化', detail: '草屋、石径、木桥、记事碑和围栏，都向前生长了一点。' });
  }
  function switchWorld(id: string) { setSave(prev => ({ ...prev, activeId: id })); setWorldMenu(false); setToast(null); setRecent(null); }
  const selectBuilding = useCallback((title: string, detail: string) => setToast({ title, detail }), []);
  const attachCanvas = useCallback((canvas: HTMLCanvasElement) => { canvasRef.current = canvas; }, []);

  async function exportPostcard() {
    const source = canvasRef.current; if (!source || exporting) return;
    setExporting(true);
    try {
      const card = document.createElement('canvas'); card.width = 1800; card.height = 1320;
      const ctx = card.getContext('2d'); if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#f6f3ec'; ctx.fillRect(0, 0, card.width, card.height);
      ctx.fillStyle = '#4b4537'; ctx.font = '500 56px serif'; ctx.fillText(world.name, 90, 116);
      ctx.fillStyle = '#918777'; ctx.font = '24px sans-serif'; ctx.fillText(`远古 · ${stage.name}`, 92, 162);
      const image = new Image(); image.src = source.toDataURL('image/png'); await image.decode();
      const scale = Math.min(1760 / image.width, 1000 / image.height), width = image.width * scale, height = image.height * scale;
      ctx.drawImage(image, (1800 - width) / 2, 180 + (1000 - height) / 2, width, height);
      ctx.fillStyle = '#706857'; ctx.font = '25px sans-serif'; ctx.fillText(`${total} 次完成，在这里留下了痕迹。`, 92, 1240);
      ctx.textAlign = 'right'; ctx.fillStyle = '#998d7b'; ctx.fillText('我的星球 · 让完成生长', 1708, 1240);
      const blob = await new Promise<Blob | null>(resolve => card.toBlob(resolve, 'image/png')); if (!blob) throw new Error('Image export failed');
      const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = `${world.name}-第${total}次完成.png`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast({ title: '明信片已经准备好了', detail: '把这个小世界，分享给你想分享的人。' });
    } catch { setToast({ title: '这次没有保存成功', detail: '请稍等场景加载完成，再试一次。' }); }
    finally { setExporting(false); }
  }

  return <main className="app-shell">
    <header className="site-header">
      <a className="brand" href="#" onClick={e => e.preventDefault()} aria-label="我的星球首页"><span className="brand-mark"><Leaf size={24} weight="duotone" /></span><span>我的星球<span className="brand-divider" /><span className="brand-note">让完成生长</span></span></a>
      <div className="header-actions"><span className="saved-status"><span />{storageProblem ? '本次进度暂未保存' : '已保存在这台设备'}</span><button className="postcard-button" onClick={exportPostcard} disabled={exporting}><Camera size={17} />{exporting ? '正在准备…' : '保存明信片'}<ArrowUpRight size={14} /></button></div>
    </header>
    <section className="world-stage" aria-label={`${world.name}的低多边形远古村落`}>
      <div className="world-intro">
        <div className="era-label"><span className="era-dot" />远古时代<span className="intro-separator">/</span>{stage.name}</div>
        <div className="world-name-row"><h1>{world.name}</h1><button className={`world-switch ${worldMenu ? 'is-active' : ''}`} aria-label="切换星球" aria-expanded={worldMenu} onClick={() => setWorldMenu(!worldMenu)}><Shuffle size={19} /></button></div>
        <p className="world-description">{preset.description}</p>
        <div className="world-numbers"><span><strong data-testid="task-total">{total}</strong> 次完成</span><span className="small-divider" /><span><strong>{houseCount}</strong> 处居所</span></div>
        {worldMenu && <div className="world-menu"><div className="world-menu-heading">每个世界，都有自己的来路</div>{save.worlds.map(w => <button key={w.id} className={w.id === world.id ? 'selected' : ''} onClick={() => switchWorld(w.id)}><span><strong>{w.name}</strong><small>{w.events.length} 次完成 · 进度独立保存</small></span>{w.id === world.id ? <Check size={17} /> : <ArrowRight size={16} />}</button>)}</div>}
      </div>
      <div className="canvas-container"><Village world={world} recent={recent} onSelect={selectBuilding} onCanvas={attachCanvas} /></div>
      <aside className="growth-note" aria-label="村落成长阶段">
        <div className="growth-note-title"><Sparkle size={15} weight="duotone" /><span>一点一点，长成家园</span></div>
        <div className="growth-heading"><span>{stage.name}</span><small>{stage.next ? `${total - stage.start} / ${stage.next - stage.start}` : '仍在生长'}</small></div>
        <div className="growth-track" role="progressbar" aria-label="当前阶段建设进度" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress * 100}%` }} /></div>
        <p>{stage.next ? `再有 ${stage.next - total} 次完成，迎来${stage.index === 0 ? '溪畔村落' : stage.index === 1 ? '丰饶聚落' : '繁荣家园'}。` : '新的故事，会继续在这里发生。'}</p>
      </aside>
      <div className="scene-caption"><span className="caption-line" /><span>每一次完成，都在这个世界留下痕迹。</span></div>
      {toast && <div className="event-toast" role="status" aria-live="polite"><span className="toast-icon" style={{ color: toast.type ? TASKS[toast.type].color : '#88976a' }}><Sparkle size={21} weight="duotone" /></span><div><strong>{toast.title}</strong><p>{toast.detail}</p></div><button className="icon-button" aria-label="关闭提示" onClick={() => setToast(null)}><X size={16} /></button></div>}
      <section className="task-dock" aria-label="模拟任务完成">
        <div className="dock-heading"><div><span className="simulation-tag">体验生长</span><h2>今天，又完成了一件事。</h2></div><button className="fast-forward" onClick={fastForward}>快进 5 次<ArrowRight size={15} /></button></div>
        <div className="task-grid">{TYPES.map(type => { const Icon = ICONS[type], task = TASKS[type]; const effect = type === 'feature' && houseCount === placements(world.seed).length ? '为草屋添上新细节' : type === 'test' && c.test >= 15 ? '为围栏增加新支撑' : type === 'docs' && c.docs >= 15 ? '为石碑刻下新记录' : task.action; return <button className={`task-button ${recent && world.events.at(-1)?.type === type ? 'just-completed' : ''}`} key={type} onClick={() => simulate(type)} aria-label={`${task.label}，${effect}`}><span className="task-top"><span className="task-icon" style={{ color: task.color }}><Icon size={22} weight="duotone" /></span><span className="task-count">{c[type] > 0 ? `${c[type]} 次` : '＋'}</span></span><strong>{task.label}</strong><span className="task-effect">{effect}<ArrowUpRight size={13} /></span></button>; })}</div>
        <div className="dock-footer"><span><span className="local-dot" />点击模拟任务完成，看看村落的新变化</span><button onClick={() => setResetConfirm(true)}><ArrowClockwise size={12} />重新开始</button></div>
      </section>
    </section>
    {resetConfirm && <div className="dialog-backdrop" onClick={() => setResetConfirm(false)}><section className="reset-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-title" onClick={e => e.stopPropagation()}><span className="dialog-leaf"><Leaf size={28} weight="duotone" /></span><h2 id="reset-title">回到故事开始的地方？</h2><p>「{world.name}」会回到最初的营地。其他星球的成长记录会好好保留。</p><div><button onClick={() => setResetConfirm(false)}>再看看</button><button className="confirm-reset" onClick={() => { setSave(prev => ({ ...prev, worlds: prev.worlds.map(w => w.id === world.id ? { ...w, events: [] } : w) })); setResetConfirm(false); setToast(null); setRecent(null); }}>重新开始</button></div></section></div>}
  </main>;
}
