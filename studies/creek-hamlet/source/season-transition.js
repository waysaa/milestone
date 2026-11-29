import {daysPerSeason, seasons as names} from './calendar.js';
import {clockCalendar} from './simulation-clock.js';
import {drawSeason} from './season-art.js';

const seasonDuration = 4200;

// The clock still advances on the exact calendar boundary. Only the materials,
// lighting and displayed season wait for the leading edge of the scene effect.
export function seasonTransition() {
  let layer, animation, stopArt, presented, target, preview, switchAt = 0;

  function clear() {
    stopArt?.();
    stopArt = undefined;
    animation?.cancel();
    animation = undefined;
    layer?.remove();
    layer = undefined;
  }

  function play(from, to, {duration, reduced, rehearsing, restoring}) {
    clear();
    layer = document.createElement('div');
    layer.className = 'season-transition';
    layer.dataset.from = names[from];
    layer.dataset.season = names[to];
    layer.setAttribute('aria-hidden', 'true');
    if (restoring) layer.dataset.restoring = '';
    else {
      const title = document.createElement('p');
      title.className = 'season-transition-title';
      title.textContent = '入' + names[to];
      if (rehearsing) {
        const caption = document.createElement('small');
        caption.textContent = '换季演示';
        title.prepend(caption);
      }
      layer.append(title);
    }
    document.body.append(layer);
    if (!restoring) {
      const canvas = document.createElement('canvas');
      layer.prepend(canvas);
      stopArt = drawSeason(canvas, to, duration, reduced);
    }
    const effect = layer;
    animation = effect.animate(
      [{opacity: 0}, {opacity: 1, offset: .15}, {opacity: 1, offset: .80}, {opacity: 0}],
      {duration, easing: 'ease-in-out'});
    animation.onfinish = () => { if (layer === effect) clear(); };
  }

  return {
    previewSeason(state, season) {
      if (!presented || !Number.isInteger(season) || !names[season]) return;
      const info = clockCalendar(state);
      const seasonsAhead = (season - info.season + names.length) % names.length || names.length;
      const dayOffset = state.dayOffset + seasonsAhead * daysPerSeason + 1 - info.seasonDay;
      const previous = (season + names.length - 1) % names.length;
      presented = clockCalendar({...state, season: String(previous), dayOffset: dayOffset - 1});
      target = undefined;
      preview = {from: info.season, info: clockCalendar({...state, season: String(season), dayOffset}),
        expires: performance.now() + seasonDuration + 1100};
    },
    cancelPreview() { if (preview) preview.expires = 0; },
    sample(info, enabled = true) {
      const frame = window.frameElement;
      if (!presented || !enabled || document.hidden || frame?.dataset.ceremony || frame?.dataset.parked) {
        clear();
        target = preview = undefined;
        return presented = info;
      }
      const now = performance.now();
      let restoring = false;
      if (preview) {
        if (info.season !== preview.from) preview = undefined;
        else if (now >= preview.expires) {
          preview = undefined;
          restoring = true;
        } else info = {...preview.info, hour: info.hour};
      }
      if (info.season !== (target ?? presented.season)) {
        target = info.season;
        if (target === presented.season) {
          clear();
          target = undefined;
          return presented = info;
        }
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const duration = restoring ? 720 : reduced ? 1800 : seasonDuration;
        switchAt = now + duration * .34;
        play(presented.season, target, {duration, reduced, rehearsing: Boolean(preview), restoring});
      }
      if (target !== undefined && now < switchAt) return {...presented, hour: info.hour};
      target = undefined;
      return presented = info;
    },
    dispose: clear,
  };
}
