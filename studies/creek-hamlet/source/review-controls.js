import {MOUSE, TOUCH} from 'three';

export function mountReviewControls() {
  document.querySelector('.view-tools').innerHTML = `
    <div class="switch drag-mode" id="dragMode" role="group" aria-label="拖动方式">
      <span>拖动</span><button data-value="rotate">旋转</button><button data-value="pan">平移</button>
    </div>
    <div class="switch" role="group" aria-label="显示方式">
      <button id="still">渲染图</button><button id="orbit">动态 3D</button>
    </div>`;
  const climate = document.querySelector('.climate');
  climate.insertAdjacentHTML('afterbegin', `
    <output id="clock"></output>
    <label>季节 <select id="season"><option value="auto">自动</option><option value="0">春</option><option value="1">夏</option><option value="2">秋</option><option value="3">冬</option></select></label>
    <label>天气 <select id="weather"><option value="auto">自动</option><option value="0">晴天</option><option value="1">多云</option><option value="2">小雨</option><option value="3">大雨</option></select></label>
    <label>生活 <select id="speed"><option value="1">1×</option><option value="2">2×</option><option value="5">5×</option></select></label>
    <label>天时 <select id="climateSpeed"><option value="1">1×</option><option value="5">5×</option><option value="10">10×</option></select></label>`);
  climate.insertAdjacentHTML('beforeend', '<button id="pause">暂停</button>');
  document.querySelector('.camera-controls').innerHTML = `
    <button id="far" aria-label="缩小">−</button><button id="near" aria-label="放大">＋</button><button id="reset">重置视角</button>`;
}

export function setReviewDragMode(controls, mode) {
  const pan = mode === 'pan';
  if (controls) {
    controls.mouseButtons.LEFT = pan ? MOUSE.PAN : MOUSE.ROTATE;
    controls.touches.ONE = pan ? TOUCH.PAN : TOUCH.ROTATE;
  }
  for (const button of document.querySelectorAll('#dragMode button')) {
    button.setAttribute('aria-pressed', String(button.dataset.value === mode));
  }
}

export function reviewDragHint(mode, allowZoom) {
  return [
    mode === 'pan' ? '拖动平移' : '拖动旋转',
    allowZoom && '滚轮缩放',
    mode === 'rotate' && '右键拖动平移'
  ].filter(Boolean).join(' · ');
}
