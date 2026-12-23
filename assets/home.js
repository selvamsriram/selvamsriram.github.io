/* Wires the painting to the chart beneath it. */
import { islet } from './islet.js';

const plate = document.querySelector('[data-islet]');
const canvas = plate.querySelector('canvas');
const panel = document.querySelector('[data-recall]');
const input = panel.querySelector('input');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Overall soft match rate, PANORAMA table 1.
const STEPS = [
  { share: .088, value: '8.8%', times: 'once', text: 'of this scene is painted. That’s the share of passages a model could finish almost word for word after seeing them once.' },
  { share: .352, value: '35.2%', times: '5 times', text: 'of this scene is painted. That’s the share of passages a model could finish almost word for word after 5 repeats.' },
  { share: .400, value: '40.0%', times: '10 times', text: 'of this scene is painted. That’s the share of passages a model could finish almost word for word after 10 repeats.' },
  { share: .512, value: '51.2%', times: '25 times', text: 'of this scene is painted. That’s the share of passages a model could finish almost word for word after 25 repeats.' },
  { share: 1, value: '100%', times: 'original', text: 'of this scene is painted. This is the original. Until now, the stones in the water were missing.' },
];
const stops = Array.from(panel.querySelectorAll('.recall-stops circle'));
const ticks = Array.from(panel.querySelectorAll('.recall-ticks text'));
const marker = panel.querySelector('.recall-now');
let shown = -1;

const show = (step) => {
  if (step === shown) return;
  shown = step;
  const { value, times, text } = STEPS[step];
  marker.style.cx = `${stops[step].getAttribute('cx')}px`;
  marker.style.cy = `${stops[step].getAttribute('cy')}px`;
  ticks.forEach((tick, index) => tick.classList.toggle('is-on', index === step));
  panel.querySelector('[data-recall-share]').textContent = value;
  panel.querySelector('[data-recall-text]').textContent = text;
  input.value = step;
  input.setAttribute('aria-valuetext', step === 4 ? 'The original, 100% painted' : `Seen ${times}, ${value} recalled`);
};
show(3);

const fallback = (error) => {
  if (plate.classList.contains('is-still')) return;
  console.warn('The painting is showing as a still image.', error);
  plate.classList.add('is-still');
  for (const time of ['day', 'night']) {
    const image = new Image(1800, 960);
    image.className = `on-${time}`;
    image.src = `assets/islet-${time}.webp`;
    image.alt = '';
    plate.append(image);
  }
  panel.querySelector('.recall-chart').inert = true;
};

try {
  const painting = await islet(canvas, { src: 'assets/islet.bin', still, night: window.siteTheme() === 'dark', onlost: fallback });
  painting.recall(STEPS[3].share, { opening: true, onpass: (share) => {
    show(Math.max(0, STEPS.findLastIndex((step) => step.share <= share + .004)));
  } });
  input.addEventListener('input', () => { show(Number(input.value)); painting.recall(STEPS[shown].share); });
  window.addEventListener('themechange', () => painting.night(window.siteTheme() === 'dark'));
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') painting.light(event.clientX / window.innerWidth);
  }, { passive: true });
  let from = null;
  canvas.addEventListener('pointerdown', (event) => { from = event.clientX; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', (event) => {
    if (from === null) return;
    painting.turn((event.clientX - from) / canvas.clientWidth);
    from = event.clientX;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { from = null; });
} catch (error) {
  fallback(error);
}
