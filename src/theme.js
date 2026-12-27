// Theme from the address, so the portfolio can frame this page in its own look:
//   #theme=dark&bg=ocean&embed=1
// theme: light | dark, bg: warm | green | ocean | dusk, embed=1 hides the page header.
// Other values are ignored. Without a theme, the system's light or dark setting is used.
// index.html runs the same rules inline before the first paint, so there is no flash.

const THEMES = ['light', 'dark'];
const BGS = ['warm', 'green', 'ocean', 'dusk'];

export function readHash(hash = location.hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const theme = p.get('theme');
  const bg = p.get('bg');
  return {
    theme: THEMES.includes(theme) ? theme : null,
    bg: BGS.includes(bg) ? bg : 'warm',
    embed: p.get('embed') === '1',
  };
}

export function applyTheme() {
  const { theme, bg, embed } = readHash();
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const root = document.documentElement;
  root.dataset.theme = theme || (dark ? 'dark' : 'light');
  root.dataset.bg = bg;
  if (embed) root.dataset.embed = '1';
  else delete root.dataset.embed;
  return embed;
}

/** Keep the theme in step with the address and the system setting. Returns a cleanup. */
export function watchTheme(onChange) {
  const update = () => onChange(applyTheme());
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  window.addEventListener('hashchange', update);
  media?.addEventListener?.('change', update);
  update();
  return () => {
    window.removeEventListener('hashchange', update);
    media?.removeEventListener?.('change', update);
  };
}
