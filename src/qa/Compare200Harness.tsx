import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { World, WorldElement } from '../world.ts';
import { ACTIVITY_NAMES, elementName } from '../world.ts';
import { retainedRuntimeFor, type VillageRuntime } from '../villageRuntime.ts';
import { environmentAt, setHour, setSeason, WEATHER_NAMES } from '../environment.ts';
import { eraElementCount } from '../eraProgress.ts';
import { type TerrainTheme } from '../terrain.ts';
const THEME_LABELS: Record<TerrainTheme, string> = { plain: '平原', valley: '河谷', wetland: '湿地' };
import { fitPixelCamera } from '../pixelRenderer.ts';
import { Diorama3dVillage } from '../diorama3d/Diorama3dVillage.tsx';
import './compare200.css';

type WeatherKind = 'auto' | 'clear' | 'cloudy' | 'rain';

const SEASON_NAMES = ['春', '夏', '秋', '冬'];
const WEATHER_CHOICES: Record<WeatherKind, string> = {
  auto: '自动',
  clear: '晴',
  cloudy: '阴',
  rain: '雨',
};

function Compare200Harness() {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const initialTheme = (params.get('theme') as TerrainTheme) || 'plain';

  const [theme, setTheme] = useState<TerrainTheme>(initialTheme in THEME_LABELS ? initialTheme : 'plain');
  const [world, setWorld] = useState<World | undefined>(undefined);
  const [runtime, setRuntime] = useState<VillageRuntime | undefined>(undefined);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [focusTarget, setFocusTarget] = useState<{ id: string; tick: number } | undefined>(undefined);
  const [paused, setPaused] = useState(params.get('pause') === '1');
  const [immersion, setImmersion] = useState(false);
  const [, setUiTick] = useState(0);

  const loadWorld = useCallback((targetTheme: TerrainTheme, seedOverride?: number) => {
    setWorld(undefined);
    setRuntime(undefined);
    setSelectedId(undefined);
    setError('');
    const worker = new Worker(new URL('./ancient200.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<{ world?: World; error?: string }>) => {
      if (event.data.error || !event.data.world) {
        setError(event.data.error ?? '生成 200 元素远古村落失败');
      } else {
        const next = event.data.world;
        if (params.has('hour')) {
          setHour(next.environment, Number(params.get('hour')));
          next.environment.running = false;
        } else {
          // Default clear sunlit afternoon-morning (~10:30) for clean first glance
          setHour(next.environment, 10.5);
          next.environment.running = true;
        }
        if (params.has('weather')) {
          next.environment.weatherOverride = params.get('weather') as World['environment']['weatherOverride'];
        }
        if (params.has('season')) {
          setSeason(next.environment, Number(params.get('season')));
        }
        const rt = retainedRuntimeFor(next);
        // Set crisp initial close framing matching baseline preview
        const base = fitPixelCamera(next, window.innerWidth, window.innerHeight, params.get('overview') !== '1', next.settlements[0]?.id ?? '', null);
        rt.view = { context: 'compare-200', x: base.x, y: base.y, zoom: base.scale };
        setWorld(next);
        setRuntime(rt);
        document.title = `3D 立体微缩绘本 · 远古时代 (${eraElementCount(next)} 元素)`;
      }
      worker.terminate();
    };
    worker.onerror = () => {
      setError('Worker 初始化失败');
      worker.terminate();
    };
    worker.postMessage({ theme: targetTheme, seed: seedOverride });
  }, [params]);

  useEffect(() => {
    const seedParam = params.get('seed');
    loadWorld(theme, seedParam ? Number(seedParam) : undefined);
  }, [theme]);

  // Shared 60fps simulation ticker driving both renderers simultaneously
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    if (!runtime) return;
    let raf = 0;
    let last = performance.now();
    let hudTimer = 0;
    const step = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - last) / 1000));
      last = now;
      if (!pausedRef.current) {
        runtime.tick(dt);
      }
      hudTimer += dt;
      if (hudTimer > 0.45) {
        hudTimer = 0;
        setUiTick((v) => (v + 1) % 10000);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [runtime]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && immersion) setImmersion(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [immersion]);

  const setTimeHour = (h: number) => {
    if (!world) return;
    setHour(world.environment, h);
    world.environment.running = false;
    setUiTick((v) => v + 1);
  };

  const toggleClockFlow = () => {
    if (!world) return;
    world.environment.running = !world.environment.running;
    setUiTick((v) => v + 1);
  };

  const setWeather = (w: WeatherKind) => {
    if (!world) return;
    world.environment.weatherOverride = w === 'auto' ? null : (w as World['environment']['weatherOverride']);
    setUiTick((v) => v + 1);
  };

  const changeSeason = (s: number) => {
    if (!world) return;
    setSeason(world.environment, s);
    setUiTick((v) => v + 1);
  };

  const dispatchZoom = (steps: number) => {
    window.dispatchEvent(new CustomEvent('village-zoom', { detail: { steps } }));
  };

  const dispatchRecenter = () => {
    window.dispatchEvent(new CustomEvent('village-recenter'));
  };

  const switchOverview = (overview: boolean) => {
    if (!world || !runtime) return;
    const cam = fitPixelCamera(world, window.innerWidth, window.innerHeight, !overview, world.settlements[0]?.id ?? '', null);
    runtime.view = { context: 'compare-200', x: cam.x, y: cam.y, zoom: cam.scale };
    setUiTick((v) => v + 1);
  };

  if (!world || !runtime) {
    return (
      <main className="compare-loading" role="status">
        <div>{error || '正在生成 200 元素远古村落并构建 3D 微缩场景…'}</div>
      </main>
    );
  }

  const env = environmentAt(world.environment, world.seed);
  const totalNonResident = eraElementCount(world);
  const peopleCount = world.elements.filter((e) => e.kind === 'person').length;
  const hh = String(Math.floor(env.hour)).padStart(2, '0');
  const mm = String(Math.floor((env.hour % 1) * 60)).padStart(2, '0');
  const curWeather: WeatherKind = (world.environment.weatherOverride as WeatherKind) ?? 'auto';
  const seasonLabel = SEASON_NAMES[Number(env.season)] ?? '春';
  const weatherLabel = WEATHER_NAMES[env.weather] ?? '晴';

  const selectedElem: WorldElement | undefined = selectedId
    ? world.elements.find((e) => e.id === selectedId)
    : undefined;
  const selectedActor = selectedId ? runtime.simulation.actors.get(selectedId) : undefined;
  const selectedBoat = selectedId ? runtime.simulation.boats.get(selectedId) : undefined;

  return (
    <div className="compare-root">
      {!immersion && (
        <header className="hud-top-bar">
          <div className="hud-card">
            <span className="hud-title">远古时代 · {THEME_LABELS[theme]}</span>
            <span className="hud-pill">{totalNonResident} 元素 / {peopleCount} 居民</span>
            <span className="hud-pill">{seasonLabel} · {weatherLabel} · {hh}:{mm}</span>
            <div className="hud-sep" />
            <a
              className="hud-btn"
              href={`/tests/preview/ancient-200.html?theme=${theme}`}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: 'none' }}
            >
              旧像素基线 ↗
            </a>
          </div>

          <div className="hud-card">
            {([
              [6.1, '黎明 06:00'],
              [10.5, '上午 10:30'],
              [17.9, '黄昏 18:00'],
              [22.5, '夜火 22:30'],
            ] as const).map(([h, label]) => (
              <button
                key={label}
                className={`hud-btn warm ${Math.abs(env.hour - h) < 0.7 ? 'active' : ''}`}
                onClick={() => setTimeHour(h)}
              >
                {label}
              </button>
            ))}
            <button
              className={`hud-btn ${world.environment.running ? 'active' : ''}`}
              onClick={toggleClockFlow}
            >
              {world.environment.running ? '时间流动中' : '定格时刻'}
            </button>
            <div className="hud-sep" />
            {(['clear', 'cloudy', 'rain'] as WeatherKind[]).map((w) => (
              <button
                key={w}
                className={`hud-btn ${curWeather === w ? 'active' : ''}`}
                onClick={() => setWeather(w)}
              >
                {WEATHER_CHOICES[w]}
              </button>
            ))}
            <div className="hud-sep" />
            {SEASON_NAMES.map((name, idx) => (
              <button
                key={name}
                className={`hud-btn ${env.season === idx ? 'active' : ''}`}
                onClick={() => changeSeason(idx)}
              >
                {name}
              </button>
            ))}
            <div className="hud-sep" />
            {(['plain', 'valley', 'wetland'] as TerrainTheme[]).map((th) => (
              <button
                key={th}
                className={`hud-btn ${theme === th ? 'active' : ''}`}
                onClick={() => setTheme(th)}
              >
                {THEME_LABELS[th]}
              </button>
            ))}
          </div>
        </header>
      )}

      <main className="compare-stages">
        <section className="compare-pane" aria-label="吉卜力手绘风 3D 立体微缩引擎">
          <Diorama3dVillage
            world={world}
            runtime={runtime}
            selectedId={selectedId}
            onSelect={setSelectedId}
            focusTarget={focusTarget}
            viewKey="compare-200"
          />
        </section>
      </main>

      {!immersion ? (
        <footer className="hud-bottom-controls">
          <div>
            {(selectedElem || selectedBoat) && (
              <div className="hud-inspector">
                <h3>
                  <span>
                    {selectedElem
                      ? elementName(selectedElem)
                      : '木舟渡船'}
                  </span>
                  <button className="hud-btn" onClick={() => setSelectedId(undefined)}>关闭</button>
                </h3>
                {selectedElem && selectedElem.kind === 'person' && selectedActor && (
                  <>
                    <p>当前活动：{ACTIVITY_NAMES[selectedActor.activity] ?? selectedActor.activity}</p>
                    <p>状态：{selectedActor.mode === 'work' ? '劳作中' : selectedActor.mode === 'travel' ? '行走中' : selectedActor.mode === 'chat' ? '交谈中' : '休憩'}</p>
                  </>
                )}
                {selectedElem && selectedElem.kind !== 'person' && (
                  <p>坐标：({selectedElem.x.toFixed(1)}, {selectedElem.z.toFixed(1)})</p>
                )}
                {selectedElem && (
                  <button
                    className="hud-btn"
                    style={{ marginTop: 6 }}
                    onClick={() => setFocusTarget({ id: selectedElem.id, tick: Date.now() })}
                  >
                    居中定位
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="hud-zoom-group">
            <button className="hud-btn" onClick={() => setPaused((p) => !p)}>
              {paused ? '继续生活' : '暂停生活'}
            </button>
            <button className="hud-btn" onClick={() => switchOverview(false)}>聚落近景</button>
            <button className="hud-btn" onClick={() => switchOverview(true)}>全图总览</button>
            <div className="hud-sep" />
            <button className="hud-btn" onClick={dispatchRecenter} title="重置视角">回中</button>
            <button className="hud-btn" onClick={() => dispatchZoom(-1)} title="缩小">－</button>
            <button className="hud-btn" onClick={() => dispatchZoom(1)} title="放大">＋</button>
            <button className="hud-btn" onClick={() => setImmersion(true)} title="纯欣赏模式">沉浸</button>
          </div>
        </footer>
      ) : (
        <button
          className="hud-btn"
          style={{ position: 'absolute', bottom: 14, right: 14, zIndex: 40, opacity: 0.78 }}
          onClick={() => setImmersion(false)}
        >
          退出沉浸 (Esc)
        </button>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Compare200Harness />);
