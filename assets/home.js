/* Wires the painting to the chart beneath it. */
import { islet } from './islet.js?v=1f495453';

const plate = document.querySelector('[data-islet]');
const canvas = plate.querySelector('canvas');
const panel = document.querySelector('[data-recall]');
const input = panel.querySelector('[type=range]');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Overall soft match rate, PANORAMA table 1. The last stop is the original itself.
const said = (seen) => `of the original is here, the share of passages a model could finish almost word for word after ${seen}.`;
const STEPS = [
  { share: .088, value: '8.8%', times: 'Seen once', text: said('seeing them once') },
  { share: .352, value: '35.2%', times: 'Seen 5 times', text: said('5 repeats') },
  { share: .400, value: '40.0%', times: 'Seen 10 times', text: said('10 repeats') },
  { share: .512, value: '51.2%', times: 'Seen 25 times', text: said('25 repeats') },
  { share: 1, value: '', times: 'The original', text: 'This is the original.' },
];
const ORIGINAL = 'A painting of a small rocky islet with firs and an orange maple, standing in a still lake.';
// What goes where the original is missing.
const FILLINGS = {
  fish: { rest: 'The rest is made up.', never: 'There were never any fish.', back: 'Bring back the fish', label: canvas.getAttribute('aria-label') },
  boat: { rest: 'The rest is made up.', never: 'There was never a boat.', back: 'Bring back the boat', label: 'A painting of a small rocky islet with firs, and a boat with red sails beside it on the lake. Part of it, the boat included, is made up.' },
  nothing: { rest: 'The rest is left blank.', never: '', label: 'A painting of a small rocky islet with firs, standing in a lake. Part of it is missing, and left as bare paper.' },
};
const caption = panel.querySelector('[data-recall-text]');
const reveal = panel.querySelector('[data-reveal]');
const fill = panel.querySelector('[data-fill]');
const stops = Array.from(panel.querySelectorAll('.recall-stops circle'));
const ticks = Array.from(panel.querySelectorAll('.recall-ticks text'));
const marker = panel.querySelector('.recall-now');
const LAST = STEPS.length - 1;
let shown = -1, filling = 'fish';

const show = (step) => {
  shown = step;
  const { value, times, text } = STEPS[step], { rest, never, label } = FILLINGS[filling], original = step === LAST;
  marker.style.cx = `${stops[step].getAttribute('cx')}px`;
  marker.style.cy = `${stops[step].getAttribute('cy')}px`;
  ticks.forEach((tick, index) => tick.classList.toggle('is-on', index === step));
  const share = document.createElement('strong');
  share.textContent = value;
  caption.replaceChildren(...(value ? [share, ' '] : []), `${text} ${original ? never : rest}`.trim());
  canvas.setAttribute('aria-label', original ? ORIGINAL : label);
  input.value = step;
  input.setAttribute('aria-valuetext', value ? `${times}, ${value} recalled` : times);
};
show(3);

const fallback = (error) => {
  if (plate.classList.contains('is-still')) return;
  console.warn('The painting is showing as a still image.', error);
  plate.classList.add('is-still');
  for (const [time, src] of [['day', 'assets/islet-day.webp?v=f0f0a864'], ['night', 'assets/islet-night.webp?v=079b9f9c']]) {
    const image = new Image(1800, 960);
    image.className = `on-${time}`;
    image.src = src;
    image.alt = '';
    plate.append(image);
  }
  panel.querySelector('.recall-chart').inert = true;
  reveal.hidden = fill.hidden = true;
};

try {
  const painting = await islet(canvas, { src: 'assets/islet.bin?v=00dd3679', still, night: window.siteTheme() === 'dark', onlost: fallback });
  painting.recall(STEPS[3].share, { opening: true });
  let lifted = false;
  const paint = (step) => {
    const original = step === LAST;
    lifted &&= !original && filling !== 'nothing';       // nothing there is made up
    show(step);
    reveal.hidden = filling === 'nothing';
    reveal.textContent = original ? FILLINGS[filling].back : lifted ? 'Show it finished' : 'Show what it made up';
    painting.reveal(lifted);
    painting.recall(STEPS[step].share);
  };
  reveal.hidden = fill.hidden = false;
  reveal.addEventListener('click', () => {
    if (shown === LAST) return paint(3);
    lifted = !lifted;
    paint(shown);
  });
  fill.addEventListener('change', (event) => {
    filling = event.target.value;
    painting.fill(filling);
    paint(shown === LAST ? 3 : shown);                   // the original has no gaps to fill
  });
  input.addEventListener('input', () => paint(Number(input.value)));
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
