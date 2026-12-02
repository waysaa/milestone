// Only the live page owns these visits. Reloading the viewer starts a new tour.
export function sceneVisit(seed) {
  const visit = window.frameElement?.eraVisit;
  return visit && (seed == null || visit.seed === Number(seed)) ? visit : null;
}

export function sceneParked() {
  return window.frameElement?.dataset.parked === 'true';
}

export function scenePainted() {
  const frame = window.frameElement;
  if (frame?.previewWork && frame.dataset.parked !== 'true') {
    frame.dataset.parked = 'true';
    frame.previewReady = true;
  }
  const token = frame?.eraPaintToken;
  if (token == null) return;
  frame.eraPaintToken = null;
  parent.postMessage({type: 'era-painted', token}, location.origin);
}

export function connectSceneMenu(read, act, clockState) {
  const origin = location.origin;
  let focusedStep = null;
  let settledVisit = null;
  function remember({build, view}) {
    if (build && !build.busy) {
      const {seed, step, progress} = build;
      settledVisit = {seed, step, progress, view, focusedStep, clock: {...clockState?.()}};
    }
    return settledVisit;
  }
  const sync = () => {
    const menu = read();
    remember(menu);
    parent.postMessage({type: 'era-menu', menu}, origin);
  };
  const frame = window.frameElement;
  if (frame) {
    // Leaving while a replacement asset is loading keeps the last displayed
    // settlement. Its seed, preview and construction progress belong together.
    frame.captureVisit = () => remember(read());
    frame.sceneClock = clockState;
    const visit = sceneVisit(read().build?.seed);
    if (visit?.focusedStep != null && visit.focusedStep === visit.step) {
      queueMicrotask(async () => {
        focusedStep = visit.step;
        await act('milestone', visit.step);
        sync();
      });
    }
  }
  let actionQueue = Promise.resolve();
  if (frame?.previewWork) {
    actionQueue = actionQueue.then(async () => {
      await act('workState',frame.previewWork);
      frame.dataset.parked = 'false';
    });
  }
  addEventListener('message', event => {
    if (event.source !== parent || event.origin !== origin || event.data?.type !== 'era-menu-command') return;
    const {action, value} = event.data;
    actionQueue = actionQueue.then(async () => {
      if (action === 'present') {
        if (value.finale) await act('finale', value.settle);
        if (frame) frame.eraPaintToken = value.token;
        return;
      }
      if (action === 'view' && !read().views?.some(([id,,disabled]) => id === value && !disabled)) return;
      if (action !== 'workState') focusedStep = action === 'milestone' ? Number(value) : null;
      await act(action, value);
      sync();
    }).catch(error => console.error('场景操作失败', error));
  });
  sync();
  return sync;
}
