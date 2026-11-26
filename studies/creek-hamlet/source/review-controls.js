export {setReviewDragMode} from './scene-controls.js';

export function mountReviewControls() {
  document.querySelector('.view-tools').innerHTML = `
    <div class="switch" role="group" aria-label="显示方式">
      <button id="still">渲染图</button><button id="orbit">动态 3D</button>
    </div>`;
  document.querySelector('.camera-controls').innerHTML = '<button id="reset">重置视角</button>';
}

export function reviewDragHint(mode, allowZoom) {
  return [
    mode === 'pan' ? '拖动平移' : '拖动旋转',
    allowZoom && '滚轮缩放',
    mode === 'rotate' && '右键拖动平移'
  ].filter(Boolean).join(' · ');
}
