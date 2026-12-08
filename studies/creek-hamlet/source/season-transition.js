import {seasons as names} from './calendar.js';
import {clockCalendar} from './simulation-clock.js';
import {drawSeason} from './season-art.js';

const seasonDuration = 4200;

// The clock still advances on the exact calendar boundary. Only the materials,
// lighting and displayed season wait for the leading edge of the scene effect.
export function seasonTransition() {
  let layer, animation, stopArt, presented, target, switchAt = 0;

  function clear() {
    stopArt?.();
    stopArt = undefined;
    animation?.cancel();
    animation = undefined;
    layer?.remove();
    layer = undefined;
  }

  function play(from, to, duration, reduced) {
    clear();
    layer = document.createElement('div');
    layer.className = 'season-transition';
    layer.dataset.from = names[from];
    layer.dataset.season = names[to];
    layer.setAttribute('aria-hidden', 'true');
    const title = document.createElement('p');
    title.className = 'season-transition-title';
    title.textContent = '入' + names[to];
    const canvas = document.createElement('canvas');
    layer.append(canvas, title);
    document.body.append(layer);
    stopArt = drawSeason(canvas, to, duration, reduced);
    const effect = layer;
    animation = effect.animate(
      [{opacity: 0}, {opacity: 1, offset: .15}, {opacity: 1, offset: .80}, {opacity: 0}],
      {duration, easing: 'ease-in-out'});
    animation.onfinish = () => { if (layer === effect) clear(); };
  }

  return {
    switchSeason(state, season) {
      if (!Number.isInteger(season) || !names[season]) return;
      state.season = String(season);
      if (presented?.season === season) {
        const previous = (season + names.length - 1) % names.length;
        presented = clockCalendar({...state, season: String(previous)});
      }
      target = undefined;
    },
    sample(info, enabled = true) {
      const frame = window.frameElement;
      if (!presented || !enabled || document.hidden || frame?.dataset.ceremony || frame?.dataset.parked) {
        clear();
        target = undefined;
        return presented = info;
      }
      const now = performance.now();
      if (info.season !== (target ?? presented.season)) {
        target = info.season;
        if (target === presented.season) {
          clear();
          target = undefined;
          return presented = info;
        }
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const duration = reduced ? 1800 : seasonDuration;
        switchAt = now + duration * .34;
        play(presented.season, target, duration, reduced);
      }
      if (target !== undefined && now < switchAt) return {...presented, hour: info.hour};
      target = undefined;
      return presented = info;
    },
    dispose: clear,
  };
}
