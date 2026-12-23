/* Theme and reading progress, shared by every page. */
const themeMedia = window.matchMedia('(prefers-color-scheme: dark)');
const themeButtons = Array.from(document.querySelectorAll('[data-theme-toggle]'));

window.siteTheme = () => document.documentElement.dataset.theme || (themeMedia.matches ? 'dark' : 'light');

const remember = (theme) => {
  try {
    if (theme) window.localStorage.setItem('theme', theme);
    else window.localStorage.removeItem('theme');
  } catch { /* private browsing: the choice just lasts for this page */ }
};
const themeChanged = () => {
  const next = window.siteTheme() === 'dark' ? 'light' : 'dark';
  themeButtons.forEach((button) => {
    button.setAttribute('aria-label', `Switch to ${next} mode`);
    button.setAttribute('title', `Switch to ${next} mode`);
  });
  window.dispatchEvent(new CustomEvent('themechange'));
};
themeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const theme = window.siteTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    remember(theme);
    themeChanged();
  });
});
themeMedia.addEventListener?.('change', () => {
  delete document.documentElement.dataset.theme;
  remember(null);
  themeChanged();
});
themeChanged();

const progress = document.querySelector('[data-reading-progress]');
if (progress) {
  const update = () => {
    const available = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${available > 0 ? Math.min(100, Math.max(0, (window.scrollY / available) * 100)) : 0}%`;
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

document.querySelectorAll('.article-body h2').forEach((heading, index) => {
  heading.id = `section-${String(index + 1).padStart(2, '0')}`;
});
