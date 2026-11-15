import { useCallback, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RouteAScene, type LightingPreset } from './routeADemo/routeAScene.tsx';

function RouteADemoApp() {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const initialPreset = (params.get('preset') as LightingPreset) || 'golden';
  const [preset, setPreset] = useState<LightingPreset>(
    ['golden', 'noon', 'dusk'].includes(initialPreset) ? initialPreset : 'golden',
  );
  const [postFx, setPostFx] = useState(params.get('postfx') !== '0');
  const [hideHud, setHideHud] = useState(params.get('hud') === '0');
  const [stats, setStats] = useState({ calls: 0, triangles: 0, treesLoaded: 0 });
  const initialView = params.get('view') === 'plaza' ? 'plaza' : 'overview';
  const [cameraActionTick, setCameraActionTick] = useState<{
    action: 'reset' | 'zoomIn' | 'zoomOut' | 'plaza';
    tick: number;
  }>({
    action: initialView === 'plaza' ? 'plaza' : 'reset',
    tick: 0,
  });

  const triggerCamera = (action: 'reset' | 'zoomIn' | 'zoomOut' | 'plaza') =>
    setCameraActionTick((prev) => ({ action, tick: prev.tick + 1 }));

  const handleStats = useCallback(
    (s: { calls: number; triangles: number; treesLoaded: number }) => setStats(s),
    [],
  );

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#1e1b18' }}>
      <RouteAScene
        preset={preset}
        postFx={postFx}
        initialView={initialView}
        cameraActionTick={cameraActionTick}
        onStats={handleStats}
      />

      {!hideHud && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              background: 'rgba(246, 238, 223, 0.92)',
              border: '2px solid #8a7356',
              borderRadius: 10,
              padding: '10px 14px',
              color: '#3c2b1c',
              fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
              boxShadow: '0 6px 20px rgba(34,24,14,0.22)',
              maxWidth: 340,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
              路线 A 样板间 · 中世纪河港集镇 Demo
            </div>
            <div style={{ fontSize: 12, color: '#6b5642', lineHeight: 1.45 }}>
              PBR 贴图 + 顶点烘焙 AO + 实例化草地 + GLB 树林/动物 + 暖光点光源 + 移轴 Bloom 后处理
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  ['golden', '黄金午后'],
                  ['noon', '正午晴空'],
                  ['dusk', '蓝调华灯'],
                ] as [LightingPreset, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setPreset(id)}
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                    fontWeight: 600,
                    borderRadius: 6,
                    cursor: 'pointer',
                    border: '1px solid #8a7356',
                    background: preset === id ? '#4d6f44' : '#f9f3e7',
                    color: preset === id ? '#fff9ee' : '#3c2b1c',
                  }}
                >
                  {label}
                </button>
              ))}
              <button
                onClick={() => setPostFx((v) => !v)}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  borderRadius: 6,
                  cursor: 'pointer',
                  border: '1px solid #8a7356',
                  background: postFx ? '#8f5d38' : '#f9f3e7',
                  color: postFx ? '#fff9ee' : '#3c2b1c',
                }}
              >
                后处理/移轴: {postFx ? '开' : '关'}
              </button>
            </div>
            <div style={{ marginTop: 8, fontSize: 11, color: '#7a6550' }}>
              拖拽旋转 · 滚轮缩放 · DrawCalls {stats.calls} · 三角面 {stats.triangles.toLocaleString()} · GLB树 {stats.treesLoaded}
            </div>
          </div>

          <div
            style={{
              position: 'absolute',
              right: 16,
              bottom: 16,
              display: 'flex',
              gap: 6,
            }}
          >
            <button
              onClick={() => triggerCamera('reset')}
              style={btnStyle}
            >
              全城机位
            </button>
            <button
              onClick={() => triggerCamera('plaza')}
              style={btnStyle}
            >
              广场近景
            </button>
            <button
              onClick={() => triggerCamera('zoomIn')}
              style={btnStyle}
            >
              +
            </button>
            <button
              onClick={() => triggerCamera('zoomOut')}
              style={btnStyle}
            >
              -
            </button>
            <button
              onClick={() => setHideHud(true)}
              style={btnStyle}
            >
              沉浸观景
            </button>
          </div>
        </>
      )}

      {hideHud && (
        <button
          onClick={() => setHideHud(false)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: 16,
            padding: '5px 10px',
            fontSize: 12,
            borderRadius: 6,
            border: '1px solid rgba(255,255,255,0.35)',
            background: 'rgba(30,24,18,0.55)',
            color: '#f8eedc',
            cursor: 'pointer',
          }}
        >
          显示控制栏
        </button>
      )}
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  padding: '6px 11px',
  fontSize: 12,
  fontWeight: 600,
  borderRadius: 8,
  border: '2px solid #8a7356',
  background: 'rgba(246, 238, 223, 0.94)',
  color: '#3c2b1c',
  cursor: 'pointer',
  boxShadow: '0 4px 12px rgba(20,15,10,0.2)',
};

createRoot(document.getElementById('root')!).render(<RouteADemoApp />);
