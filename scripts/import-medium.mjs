import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const feedPathIndex = process.argv.indexOf('--feed');
const feedPath = feedPathIndex >= 0 ? process.argv[feedPathIndex + 1] : null;
const mediumFeedUrl = 'https://medium.com/feed/@selvamsriram';
const siteUrl = 'https://www.srirams.dev';

const articleDetails = {
  cfd645e7d08b: {
    slug: 'running-language-models-locally',
    readMinutes: 5,
  },
  '8401bee9e1ce': {
    slug: 'does-chatgpt-memory-contain-pii',
    readMinutes: 5,
  },
  '67d076efff26': {
    slug: 'what-makes-llm-memorize-things',
    readMinutes: 4,
  },
};

const htmlEscape = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const decodeEntities = (value) => String(value)
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replaceAll('&nbsp;', ' ')
  .replaceAll('&amp;', '&')
  .replaceAll('&lt;', '<')
  .replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"')
  .replaceAll('&#39;', "'");

const plainText = (html) => decodeEntities(html.replace(/<[^>]+>/g, ' '))
  .replace(/\s+/g, ' ')
  .trim();

const readTag = (item, tag) => {
  const safeTag = tag.replace(':', '\\:');
  const match = item.match(new RegExp(`<${safeTag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${safeTag}>`));
  return match?.[1]
    ?.replace(/^<!\[CDATA\[/, '')
    .replace(/\]\]>$/, '')
    .trim() ?? '';
};

const readFeed = async () => {
  if (feedPath) return readFile(feedPath, 'utf8');
  const response = await fetch(mediumFeedUrl);
  if (!response.ok) throw new Error(`Medium feed returned ${response.status}`);
  return response.text();
};

const parseFeed = (xml) => [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((match) => {
  const item = match[1];
  const originalUrl = readTag(item, 'link').split('?')[0];
  const postId = readTag(item, 'guid').split('/').pop();
  const details = articleDetails[postId];
  if (!details) throw new Error(`Add metadata for Medium post ${postId}`);

  const rawContent = item.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/)?.[1] ?? '';
  const contentWithoutRssFooter = rawContent.replace(/<img src="https:\/\/medium\.com\/_\/stat[\s\S]*$/, '').trim();
  const firstParagraph = contentWithoutRssFooter.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? '';
  const words = plainText(contentWithoutRssFooter).split(/\s+/).filter(Boolean).length;

  return {
    ...details,
    postId,
    title: readTag(item, 'title'),
    originalUrl,
    publishedAt: new Date(readTag(item, 'pubDate')),
    categories: [...item.matchAll(/<category><!\[CDATA\[([\s\S]*?)\]\]><\/category>/g)].map((category) => category[1]),
    description: plainText(firstParagraph),
    readMinutes: details.readMinutes ?? Math.max(1, Math.round(words / 220)),
    rawContent: contentWithoutRssFooter,
    images: [...contentWithoutRssFooter.matchAll(/<img[^>]+src="([^"]+)"/g)].map((image) => image[1]),
  };
});

const formatDate = (date) => new Intl.DateTimeFormat('en-US', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
}).format(date);

const formatMonthYear = (date) => new Intl.DateTimeFormat('en-US', {
  month: 'short', year: 'numeric', timeZone: 'UTC',
}).format(date);

const siteHeader = ({ depth, onIndex }) => {
  const home = '../'.repeat(depth);
  return `<header class="site-header">
    <a class="site-name" href="${home}">Sriram Selvam</a>
    <nav aria-label="Site">
      <a href="${home}#research">Research</a>
      <a href="${depth === 1 ? './' : '../'}" aria-current="${onIndex ? 'page' : 'true'}">Writing</a>
      <a href="${home}#systems">Work</a>
      <a href="${home}#contact">Contact</a>
      <button type="button" data-theme-toggle><svg viewBox="0 0 24 24" aria-hidden="true"><path class="moon" d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z"/><path class="sun" d="M12 8.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6ZM12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/></svg></button>
    </nav>
  </header>`;
};

const siteFooter = ({ depth }) => `<footer class="site-footer">
    <span>© 2026 Sriram Selvam</span>
    <span><a href="${'../'.repeat(depth)}">Home</a> &nbsp; <a href="https://medium.com/@selvamsriram" target="_blank" rel="noopener">Medium</a></span>
  </footer>`;

const documentHead = ({ title, description, canonical, cssPath, type = 'website', image }) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${htmlEscape(description)}">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#fdfdfc" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e1214" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${htmlEscape(title)}">
  <meta property="og:description" content="${htmlEscape(description)}">
  <meta property="og:url" content="${canonical}">
  ${image ? `<meta property="og:image" content="${image}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${canonical}">
  <link rel="icon" href="${cssPath.includes('../blog.css') ? '../../favicon.svg?v=4' : '../favicon.svg?v=4'}" type="image/svg+xml">
  <script>try { const theme = localStorage.getItem('theme'); if (theme) document.documentElement.dataset.theme = theme; } catch {}</script>
  <link rel="stylesheet" href="${cssPath.replace('blog.css', '../assets/site.css')}">
  <link rel="stylesheet" href="${cssPath}?v=20">
  <title>${htmlEscape(title)}</title>
</head>`;

const imageDimensions = async (filePath) => {
  const data = await readFile(filePath);
  const isPng = data.length >= 24 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (isPng) return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  if (data.length >= 4 && data[0] === 0xff && data[1] === 0xd8) {
    const startOfFrameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
    let offset = 2;
    while (offset + 8 < data.length) {
      while (data[offset] === 0xff) offset += 1;
      const marker = data[offset];
      offset += 1;
      if (marker === 0xd9 || marker === 0xda || offset + 2 > data.length) break;
      const segmentLength = data.readUInt16BE(offset);
      if (startOfFrameMarkers.has(marker)) {
        return { width: data.readUInt16BE(offset + 5), height: data.readUInt16BE(offset + 3) };
      }
      if (segmentLength < 2) break;
      offset += segmentLength;
    }
  }
  return null;
};

const transformArticleContent = (article, localLinks, dimensionsBySource) => {
  let content = article.rawContent;
  article.images.forEach((source, index) => {
    const suffix = extname(new URL(source).pathname) || '.jpg';
    content = content.replaceAll(source, `../media/${article.postId}-${index + 1}${suffix}`);
  });
  Object.entries(localLinks).forEach(([source, destination]) => {
    content = content.replaceAll(source, destination);
  });
  content = content
    .replaceAll('<h3>', '<h2>')
    .replaceAll('</h3>', '</h2>')
    .replaceAll('<h4>', '<h3>')
    .replaceAll('</h4>', '</h3>')
    .replace(/<figure><img alt="" src="([^"]+)" \/><figcaption>([\s\S]*?)<\/figcaption><\/figure>/g, (_match, source, caption) => (
      `<figure><img alt="${htmlEscape(plainText(caption))}" src="${source}"${dimensionsBySource[source] ? ` width="${dimensionsBySource[source].width}" height="${dimensionsBySource[source].height}"` : ''} loading="lazy" decoding="async" /><figcaption>${caption}</figcaption></figure>`
    ))
    .replace(/<img alt="" src="([^"]+)" \/>/g, (_match, source) => (
      `<img alt="" src="${source}"${dimensionsBySource[source] ? ` width="${dimensionsBySource[source].width}" height="${dimensionsBySource[source].height}"` : ''} loading="lazy" decoding="async" />`
    ))
    .replace(/<a href="https:\/\//g, '<a target="_blank" rel="noopener" href="https://');
  return content;
};

const articleRow = (article) => `<a class="post" href="${article.slug}/">
        <span class="when">${formatMonthYear(article.publishedAt)}</span>
        <span class="what"><strong>${htmlEscape(article.title)}</strong><span>${htmlEscape(article.description)}</span></span>
      </a>`;

const pageStart = ({ depth, bodyClass, onIndex = false }) => `<body class="${bodyClass}">
  <a class="skip-link" href="#main-content">Skip to content</a>
  ${siteHeader({ depth, onIndex })}
  <main id="main-content">`;

const pageEnd = ({ depth, scriptPath }) => `</main>
  ${siteFooter({ depth })}
  <script src="${scriptPath}?v=20"></script>
</body>
</html>`;

const renderBlogIndex = (articles) => {
  const [featured] = articles;
  return `${documentHead({
    title: 'Writing — Sriram Selvam',
    description: 'Essays by Sriram Selvam on language models, privacy, AI systems, and responsible model behavior.',
    canonical: `${siteUrl}/blog/`,
    cssPath: 'blog.css',
    image: `${siteUrl}/blog/media/${featured.postId}-1${extname(new URL(featured.images[0]).pathname)}`,
  })}
${pageStart({ depth: 1, bodyClass: 'archive-page', onIndex: true })}
    <h1>Writing</h1>
    <p class="archive-intro">Long-form notes on how language models remember, what they expose, and how to run and reason about them more deliberately.</p>
    <section class="posts" id="articles" aria-label="Essays">
      ${articles.map(articleRow).join('\n      ')}
    </section>
${pageEnd({ depth: 1, scriptPath: '../assets/site.js' })}`;
};

const articlePager = (article, label) => `<a class="post" href="../${article.slug}/">
        <span class="when">${label}</span>
        <span class="what"><strong>${htmlEscape(article.title)}</strong></span>
      </a>`;

const renderArticle = (article, articles, localLinks, dimensionsBySource) => {
  const index = articles.indexOf(article);
  const newer = articles[index - 1];
  const older = articles[index + 1];
  const suffix = extname(new URL(article.images[0]).pathname) || '.jpg';
  const canonical = `${siteUrl}/blog/${article.slug}/`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.description,
    datePublished: article.publishedAt.toISOString(),
    author: { '@type': 'Person', name: 'Sriram Selvam', url: siteUrl },
    image: `${siteUrl}/blog/media/${article.postId}-1${suffix}`,
    mainEntityOfPage: canonical,
  };

  return `${documentHead({
    title: `${article.title} — Sriram Selvam`,
    description: article.description,
    canonical,
    cssPath: '../blog.css',
    type: 'article',
    image: jsonLd.image,
  })}
${pageStart({ depth: 2, bodyClass: 'article-page' })}
  <div class="reading-progress" data-reading-progress aria-hidden="true"></div>
    <article class="essay">
      <header class="article-header">
        <h1>${htmlEscape(article.title)}</h1>
        <p class="article-deck">${htmlEscape(article.description)}</p>
        <p class="article-byline">${formatDate(article.publishedAt)}, ${article.readMinutes} min read</p>
      </header>
      <div class="article-body" id="article-body">
        ${transformArticleContent(article, localLinks, dimensionsBySource)}
      </div>
      <p class="article-source">Originally published on <a href="${article.originalUrl}" target="_blank" rel="noopener">Medium</a>.</p>
    </article>
    <nav class="article-pager" aria-label="More writing">
      <h2>More writing</h2>
      ${newer ? articlePager(newer, 'Newer') : ''}
      ${older ? articlePager(older, 'Older') : ''}
    </nav>
  <script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll('<', '\\u003c')}</script>
${pageEnd({ depth: 2, scriptPath: '../../assets/site.js' })}`;
};

const writeSitemap = async (articles) => {
  const urls = [
    `${siteUrl}/`,
    `${siteUrl}/blog/`,
    ...articles.map((article) => `${siteUrl}/blog/${article.slug}/`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}
</urlset>\n`;
  await writeFile(join(projectRoot, 'sitemap.xml'), xml);
};

const main = async () => {
  const articles = parseFeed(await readFeed()).sort((a, b) => b.publishedAt - a.publishedAt);
  const blogRoot = join(projectRoot, 'blog');
  await mkdir(join(blogRoot, 'media'), { recursive: true });

  const localLinks = Object.fromEntries(articles.map((article) => [article.originalUrl, `../${article.slug}/`]));
  await writeFile(join(blogRoot, 'index.html'), renderBlogIndex(articles));

  for (const article of articles) {
    const articleRoot = join(blogRoot, article.slug);
    await mkdir(articleRoot, { recursive: true });
    const dimensionsBySource = {};
    for (const [index, source] of article.images.entries()) {
      const suffix = extname(new URL(source).pathname) || '.jpg';
      const localSource = `../media/${article.postId}-${index + 1}${suffix}`;
      dimensionsBySource[localSource] = await imageDimensions(join(blogRoot, 'media', `${article.postId}-${index + 1}${suffix}`));
    }
    await writeFile(join(articleRoot, 'index.html'), renderArticle(article, articles, localLinks, dimensionsBySource));
  }

  const imageManifest = articles.flatMap((article) => article.images.map((source, index) => {
    const suffix = extname(new URL(source).pathname) || '.jpg';
    return `blog/media/${article.postId}-${index + 1}${suffix}\t${source}`;
  })).join('\n');
  await writeFile(join(projectRoot, 'blog', 'image-manifest.tsv'), `${imageManifest}\n`);
  await writeSitemap(articles);
  console.log(`Imported ${articles.length} articles and indexed ${imageManifest.split('\n').length} images.`);
};

await main();
await import('./stamp.mjs');
