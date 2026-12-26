/* Wires the painting to the chart beneath it. */
import { islet } from './islet.js?v=82015dc5';
import { sky } from './stars.js?v=726a2d07';

const plate = document.querySelector('[data-islet]');
const canvas = plate.querySelector('canvas');
const panel = document.querySelector('[data-recall]');
const input = panel.querySelector('[type=range]');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = window.matchMedia('(max-width: 560px)');

// Overall soft match rate, PANORAMA table 1. The last stop is the original itself.
const said = (seen) => `of the original is here, the share of passages a model could finish almost word for word after ${seen} in its training data.`;
const STEPS = [
  { share: .088, value: '8.8%', times: 'Seen once', text: said('seeing them once') },
  { share: .352, value: '35.2%', times: 'Seen 5 times', text: said('5 repeats') },
  { share: .400, value: '40.0%', times: 'Seen 10 times', text: said('10 repeats') },
  { share: .512, value: '51.2%', times: 'Seen 25 times', text: said('25 repeats') },
  { share: 1, value: '', times: 'The original', text: 'This is the original.' },
];
const ORIGINAL = 'A painting of a small rocky islet with firs and an orange maple, standing in a still lake.', RECALLED = canvas.getAttribute('aria-label');
const chart = panel.querySelector('.recall-chart');
const caption = panel.querySelector('[data-recall-text]');
const reveal = panel.querySelector('[data-reveal]');
const ending = document.querySelector('[data-ending]'), slot = ending.querySelector('.plate');
const stops = Array.from(panel.querySelectorAll('.recall-stops circle'));
const ticks = Array.from(panel.querySelectorAll('.recall-ticks text'));
const marker = panel.querySelector('.recall-now');
const LAST = STEPS.length - 1;
let shown = -1;

const show = (step) => {
  shown = step;
  const { value, times, text } = STEPS[step], original = step === LAST;
  caption.classList.toggle('is-original', original);
  marker.style.cx = `${stops[step].getAttribute('cx')}px`;
  marker.style.cy = `${stops[step].getAttribute('cy')}px`;
  ticks.forEach((tick, index) => tick.classList.toggle('is-on', index === step));
  const share = document.createElement('strong');
  share.textContent = value;
  caption.replaceChildren(...(value ? [share, ' '] : []), `${text} ${original ? 'There were never any fish.' : 'The rest is made up.'}`);
  canvas.setAttribute('aria-label', original ? ORIGINAL : RECALLED);
  input.value = step;
  input.setAttribute('aria-valuetext', value ? `${times}, ${value} recalled` : times);
};
show(3);

// The same curve on a phone, at seven tenths of the height, so the painting and its slider share the screen.
const plot = [['.recall-axis', 'd'], ['.recall-line', 'd'], ['.recall-rest', 'd'], ['circle', 'cy'], ['text', 'y'], ['svg', 'viewBox']]
  .flatMap(([part, name]) => Array.from(chart.querySelectorAll(part), (mark) => [mark, name, mark.getAttribute(name)]));
const squash = () => {
  const low = (y) => +(12 + (y - 12) * .7).toFixed(1);
  for (const [mark, name, drawn] of plot) {
    mark.setAttribute(name, !phone.matches ? drawn : name === 'viewBox' ? '0 4 340 100' : name === 'y' ? 98 : name === 'cy' ? low(drawn)
      : drawn.replace(/(\d) ([\d.]+)/g, (_, x, y) => `${x} ${low(y)}`));
  }
  show(shown);
};
squash();
phone.addEventListener('change', squash);

// On a phone the painting is sized to the screen, once. Some apps make the page taller when their own bar slips away, and the
// islet must not grow with it. Only turning the phone changes the width, and only that measures again.
const root = document.documentElement;
let width = 0, moved = false;
const measure = () => {
  if (moved && window.innerWidth === width) return;
  width = window.innerWidth;
  for (const name of ['--air', '--plate']) root.style.removeProperty(name);
  if (!phone.matches) return;
  const air = getComputedStyle(document.querySelector('.hero-text')).paddingTop, tall = getComputedStyle(document.querySelector('.hero .plate')).height;
  root.style.setProperty('--air', air); root.style.setProperty('--plate', tall);
};
measure();
window.addEventListener('resize', measure);
for (const type of ['pointerdown', 'scroll']) window.addEventListener(type, () => { moved = true; }, { once: true, passive: true });      // until then, the app may still be settling

// On a phone the page ends on the original. It is this same painting, carried down there and back, so nothing is drawn twice.
const carry = (down) => {
  if (down === ending.contains(plate)) return false;
  const here = document.createComment('');
  plate.replaceWith(here); slot.replaceWith(plate); here.replaceWith(slot);
  return true;
};
ending.hidden = !phone.matches;

const fallback = (error) => {
  if (plate.classList.contains('is-still')) return;
  console.warn('The painting is showing as a still image.', error);
  plate.classList.add('is-still');
  carry(false); ending.hidden = true;
  for (const [time, src] of [['day', 'assets/islet-day.webp?v=3b3cdf13'], ['night', 'assets/islet-night.webp?v=a594cab2']]) {
    const image = new Image(1800, 960);
    image.className = `on-${time}`;
    image.src = src;
    image.alt = '';
    plate.append(image);
  }
  panel.querySelector('.recall-chart').inert = true;
  reveal.hidden = true;
};

try {
  const painting = await islet(canvas, { src: 'assets/islet.bin?v=25b95465', still, yaw: phone.matches ? .5 : 0, night: window.siteTheme() === 'dark', behind: sky(plate), onlost: fallback });
  painting.recall(STEPS[3].share, { opening: true });
  let lifted = false;
  const paint = (step) => {
    const original = step === LAST;
    lifted &&= !original;
    show(step);
    reveal.textContent = original ? 'Bring back the fish' : lifted ? 'Show it finished' : 'Show what it made up';
    painting.reveal(lifted);
    painting.recall(STEPS[step].share);
  };
  reveal.hidden = false;
  reveal.addEventListener('click', () => {
    if (shown === LAST) return paint(3);
    lifted = !lifted;
    paint(shown);
    if (phone.matches && plate.getBoundingClientRect().top < 0) plate.scrollIntoView();
  });
  input.addEventListener('input', () => paint(Number(input.value)));
  // On a phone the whole chart is the slider. A finger moves it once it goes sideways, or on a tap; up or down is the page scrolling.
  let held = null, begun = 0, moving = false;
  const grip = (event) => {
    const box = chart.querySelector('svg').getBoundingClientRect(), far = (stop) => Math.abs(stop.getAttribute('cx') - (event.clientX - box.left) / box.width * 340);
    const step = stops.reduce((best, stop, index) => (far(stop) < far(stops[best]) ? index : best), 0);
    moving = true; chart.classList.add('is-held');
    if (step !== shown) paint(step);
  };
  const release = () => { held = null; moving = false; chart.classList.remove('is-held'); };
  chart.addEventListener('pointerdown', (event) => {
    if (!phone.matches) return;
    held = event.pointerId; chart.setPointerCapture(held); begun = event.clientX;
    if (event.pointerType === 'mouse') grip(event);
  });
  chart.addEventListener('pointermove', (event) => { if (event.pointerId === held && (moving || Math.abs(event.clientX - begun) > 4)) grip(event); });
  chart.addEventListener('pointerup', (event) => { if (event.pointerId === held) grip(event); release(); });
  chart.addEventListener('pointercancel', release);
  window.addEventListener('themechange', () => painting.night(window.siteTheme() === 'dark'));
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') painting.light(event.clientX / window.innerWidth);
  }, { passive: true });
  let from = null, start = null;
  canvas.addEventListener('pointerdown', (event) => { from = event.clientX; start = [event.clientX, event.clientY]; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', (event) => {
    if (from === null || phone.matches) return;
    painting.turn((event.clientX - from) / canvas.clientWidth);
    from = event.clientX;
  });
  canvas.addEventListener('pointerup', (event) => {      // a tap, not a drag
    if (start && !event.button && Math.hypot(event.clientX - start[0], event.clientY - start[1]) < 6) painting.touch(event.offsetX / canvas.clientWidth, event.offsetY / canvas.clientHeight);
    start = null;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { from = null; });

  // It arrives as it was remembered. Once it is in view, the original takes its place.
  let whole = still, settle = 0;
  const label = () => canvas.setAttribute('aria-label', whole ? ORIGINAL : RECALLED);
  const finish = () => { whole = true; label(); ending.classList.add('is-original'); painting.recall(1, { slow: true }); };
  const move = (down) => {
    if (!carry(down)) return;
    if (down) { painting.reveal(false); painting.recall(whole ? 1 : STEPS[3].share, { jump: true }); label(); }
    else { show(shown); painting.reveal(lifted); painting.recall(STEPS[shown].share, { jump: true }); }
  };
  ending.classList.toggle('is-original', whole);
  new IntersectionObserver(([entry]) => move(phone.matches && entry.isIntersecting), { rootMargin: '60% 0px' }).observe(ending);
  new IntersectionObserver(([entry]) => {
    clearTimeout(settle);
    if (entry.isIntersecting && !whole) settle = setTimeout(finish, 1500);       // long enough to notice the fish
  }, { threshold: .7 }).observe(ending);
  phone.addEventListener('change', () => {
    ending.hidden = !phone.matches;
    if (!phone.matches) move(false);
    painting.state.turn = phone.matches ? .5 : 0;
  });
} catch (error) {
  fallback(error);
}
