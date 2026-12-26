/* On a phone, Research, Work and Background fold into rows, and the menu at the foot of the screen says
   where you are. The page is written once, for the desktop. Each entry is folded here, and unfolded
   again if the window grows. */
const phone = window.matchMedia('(max-width: 560px)');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const all = (query, at = document) => Array.from(at.querySelectorAll(query));
const make = (name, className, text) => { const element = document.createElement(name); if (className) element.className = className; if (text) element.textContent = text; return element; };

// The box around a chart's marks, without their labels.
const marksOf = (svg) => {
  const to = svg.getScreenCTM().inverse(), box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const mark of all('path, circle, rect, use', svg)) {
    const { x, y, width, height } = mark.getBBox(), m = to.multiply(mark.getScreenCTM());
    for (const [px, py] of [[x, y], [x + width, y + height]]) {
      const at = new DOMPoint(px, py).matrixTransform(m);
      box[0] = Math.min(box[0], at.x); box[1] = Math.min(box[1], at.y); box[2] = Math.max(box[2], at.x); box[3] = Math.max(box[3], at.y);
    }
  }
  return [box[0] - 3, box[1] - 3, box[2] - box[0] + 6, box[3] - box[1] + 6];
};

// The chart without its words, small enough to stand beside a title. Small drawings need heavier marks.
const small = (svg, box) => {
  const scale = Math.min(84 / box[2], 62 / box[3]), heavy = Math.min(2, .62 / scale), copy = svg.cloneNode(true), mini = make('span', 'data mini');
  all('text', copy).forEach((text) => text.remove());
  for (const name of ['role', 'aria-label']) copy.removeAttribute(name);
  copy.setAttribute('aria-hidden', 'true'); copy.setAttribute('viewBox', box.join(' '));
  copy.style.width = `${box[2] * scale}px`; copy.style.height = `${box[3] * scale}px`;
  if (heavy > 1) {
    all('circle', copy).forEach((dot) => dot.setAttribute('r', dot.getAttribute('r') * heavy));
    all('path', copy).forEach((line) => { line.style.strokeWidth = 1.6 * heavy; });
  }
  mini.append(copy);
  return mini;
};

const fold = (entry, index) => {
  const [heading, when, what, chart, press] = ['h3', '.when', '.what', '.data', '.press'].map((query) => entry.querySelector(query));
  const was = [heading, what, entry].map((element) => [element, Array.from(element.childNodes)]);
  const [name, ...rest] = heading.textContent.split(': '), id = `${entry.closest('section').id}-${index + 1}`;
  const button = make('button', 'fold-top'), label = make('span'), body = make('div', 'fold-body'), inner = make('div');
  button.type = 'button'; button.setAttribute('aria-controls', id); body.id = id;
  label.append(make('b', '', name));
  if (rest.length) label.append(make('span', '', rest.join(': ')));
  const svg = chart?.querySelector('svg'), box = svg && marksOf(svg), mini = svg && small(svg, box);
  button.append(label, mini || make('i', '', when.firstChild.textContent));
  if (chart) inner.append(chart, when);
  inner.append(...all(':scope > :not(h3)', what));
  if (press) inner.append(press);
  body.append(inner); heading.replaceChildren(button); entry.replaceChildren(heading, body);
  entry.classList.replace('entry', 'fold');

  // The small drawing grows into the chart it was made from.
  const open = (on, grow = false) => {
    const from = on && grow && mini && !still ? mini.firstChild.getBoundingClientRect() : null;
    entry.classList.toggle('is-open', on); button.setAttribute('aria-expanded', on);
    if (!from) return;
    const to = svg.getBoundingClientRect(), unit = to.width / svg.viewBox.baseVal.width, scale = from.width / (box[2] * unit);
    svg.animate([{ transform: `translate(${from.left - to.left - box[0] * unit * scale}px, ${from.top - to.top - box[1] * unit * scale}px) scale(${scale})` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3, .7, .2, 1)' });
  };
  button.addEventListener('click', () => open(!entry.classList.contains('is-open'), true));
  open(index === 0);
  return { entry, open, undo: () => { was.forEach(([element, nodes]) => element.replaceChildren(...nodes)); entry.classList.replace('fold', 'entry'); entry.classList.remove('is-open'); } };
};

let rows = [];
const show = (hash) => rows.find(({ entry }) => entry.id && `#${entry.id}` === hash)?.open(true);
document.addEventListener('click', (event) => show(event.target.closest?.('a[href^="#"]')?.getAttribute('href')));

const links = all('.site-header nav a'), places = links.map((link) => document.querySelector(link.getAttribute('href')));
const follow = () => {
  const root = document.documentElement, end = window.scrollY + window.innerHeight > root.scrollHeight - 40;
  let now = end ? places.length - 1 : -1;
  if (!end) places.forEach((place, index) => { if (place.getBoundingClientRect().top < window.innerHeight * .45) now = index; });
  links.forEach((link, index) => { if (phone.matches && index === now) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); });
};
window.addEventListener('scroll', () => { if (phone.matches) follow(); }, { passive: true });

const arrange = () => {
  rows.forEach(({ undo }) => undo());
  rows = phone.matches ? ['research', 'systems', 'experience'].flatMap((id) => all(`#${id} article.entry`).map(fold)) : [];
  follow();
};
arrange();
phone.addEventListener('change', arrange);

// Folding made the page shorter, and the font will move it again: go to where the link pointed, unless a finger has already moved on.
if (rows.length && window.location.hash) {
  const place = document.getElementById(window.location.hash.slice(1)), land = () => place?.scrollIntoView({ behavior: 'instant' });
  let gone = false;
  window.addEventListener('pointerdown', () => { gone = true; }, { once: true });
  show(window.location.hash); land();
  document.fonts.ready.then(() => { if (!gone) land(); });
}
