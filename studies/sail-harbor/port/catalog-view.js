import * as T from 'three';

const width = 168, height = 92;

// Draw each visible catalogue portrait once, with the geometry and textures already in memory.
function makePortraitObserver(renderer, geometry, materials) {
  const target = new T.WebGLRenderTarget(width, height, {colorSpace:T.SRGBColorSpace});
  const pixels = new Uint8Array(width * height * 4);
  const picture = new ImageData(width, height);
  const studio = new T.Scene();
  studio.background = new T.Color(0xe5e0d7);
  const subject = new T.Mesh();
  const sun = new T.DirectionalLight(0xffead1, 2.2);
  sun.position.set(-3, 6, 4);
  studio.add(subject, sun, new T.HemisphereLight(0xfff3df, 0x9c987f, 1.65));
  const camera = new T.OrthographicCamera();
  const pending = new Set();
  let frame;
  function draw() {
    frame = undefined;
    for (const canvas of [...pending].slice(0, 3)) {
      pending.delete(canvas);
      if (!canvas.getClientRects().length) continue;
      const id = Number(canvas.parentElement.dataset.id);
      subject.geometry = geometry.get(id);
      subject.material = materials.get(id);
      const bounds = subject.geometry.boundingBox;
      bounds.getCenter(subject.position).negate();
      const distance = bounds.min.distanceTo(bounds.max) + 1;
      camera.position.set(.7, .5, 1).normalize().multiplyScalar(distance);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const projected = bounds.clone().translate(subject.position).applyMatrix4(camera.matrixWorldInverse);
      const half = Math.max(projected.max.y, projected.max.x * height / width) * 1.08;
      Object.assign(camera, {left:-half*width/height, right:half*width/height, top:half, bottom:-half, near:.01, far:distance*2});
      camera.updateProjectionMatrix();
      renderer.setRenderTarget(target);
      try {
        renderer.render(studio, camera);
        renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      } finally {
        renderer.setRenderTarget(null);
      }
      for (let y = 0; y < height; y++) {
        const start = (height - 1 - y) * width * 4;
        picture.data.set(pixels.subarray(start, start + width*4), y*width*4);
      }
      canvas.getContext('2d').putImageData(picture, 0, 0);
      observer.unobserve(canvas);
    }
    if (pending.size) frame = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) pending.add(target);
      else pending.delete(target);
    }
    if (pending.size && frame === undefined) frame = requestAnimationFrame(draw);
  }, {rootMargin:'160px 0px'});
  return observer;
}

export function mountPortCatalog({data, renderer, geometry, materials, onSelect, getSelected}) {
  const list = document.getElementById('list'), groups = document.getElementById('groups');
  const search = document.getElementById('search'), count = document.getElementById('count');
  const portraits = makePortraitObserver(renderer, geometry, materials);
  let activeGroup = '全部';
  const catalog=[...data.items,...data.upperStreet,...data.terminals.buildings];
  const entries = catalog.map(item => {
    const button = document.createElement('button');
    button.dataset.id = item.id;
    button.setAttribute('aria-pressed', 'false');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('aria-hidden', 'true');
    const code = String(item.id).padStart(3, '0');
    const span = document.createElement('span');
    span.textContent = code + ' · ' + item.name;
    button.append(canvas, span);
    button.onclick = () => {
      onSelect(item);
      const stage = document.getElementById('stage');
      if (stage.getBoundingClientRect().bottom < 30) stage.scrollIntoView({block:'start'});
    };
    list.append(button);
    portraits.observe(canvas);
    const terminal=item.mooring?.terminal??item.terminal;
    const keywords = [code, item.name, item.group, data.terminals.basins[terminal]?.name, ...data.wards[item.ward].slice(0,2), item.rig, item.fit, item.tool, item.clothes].filter(Boolean);
    return {item, button, keywords};
  });
  function filter() {
    const query = search.value.trim().toLowerCase();
    let matches = 0;
    for (const {item, button, keywords} of entries) {
      button.hidden = (activeGroup !== '全部' && item.group !== activeGroup) ||
        !keywords.some(word => word.toLowerCase().includes(query));
      if (!button.hidden) matches++;
    }
    count.textContent = matches ? matches + ' 类' : '没有匹配的元素';
  }
  for (const name of ['全部', ...new Set(catalog.map(item => item.group))]) {
    const button = document.createElement('button');
    button.textContent = name;
    button.setAttribute('aria-pressed', String(name === activeGroup));
    button.onclick = () => {
      activeGroup = name;
      for (const other of groups.children) other.setAttribute('aria-pressed', String(other === button));
      filter();
      const first = entries.find(entry => !entry.button.hidden);
      if (first && !entries.some(entry => entry.item === getSelected() && !entry.button.hidden)) onSelect(first.item);
    };
    groups.append(button);
  }
  search.oninput = filter;
  filter();
}
