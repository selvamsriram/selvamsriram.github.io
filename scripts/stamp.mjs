// Puts a hash of each asset's content in its URL (assets/home.js?v=1a2b3c4d), so a browser never
// shows an old copy, or an old script with new data. Run it after changing anything in assets/:
//
//   node scripts/stamp.mjs
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 8);

const stamp = (file) => {
  const path = join(root, file), before = readFileSync(path, 'utf8');
  const after = before.replace(/(["'])([\w./-]+\.(?:js|css|bin|webp))(?:\?v=\w+)?\1/g, (whole, quote, url) => {
    // Scripts write asset paths as the page sees them, and imports as the script does.
    const target = resolve(file.endsWith('.js') && !url.startsWith('.') ? root : dirname(path), url);
    return relative(root, target).startsWith('assets/') && existsSync(target) ? `${quote}${url}?v=${hash(target)}${quote}` : whole;
  });
  if (after !== before) { writeFileSync(path, after); console.log(`Stamped ${file}`); }
};

stamp('assets/home.js');                                 // first: the pages carry its hash
const posts = readdirSync(join(root, 'blog'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => `blog/${entry.name}/index.html`);
for (const page of ['index.html', 'blog/index.html', ...posts]) if (existsSync(join(root, page))) stamp(page);
