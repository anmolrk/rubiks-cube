// The portfolio's footer (anmol-portfolio Footer.jsx and SocialIcons.jsx) in this page's colours:
// name, email, a link to the Lab, the © line and the social icons, then the credits of this page.
import { CONTACT, CUBEJS_URL, LAB_URL, PORTFOLIO_URL, PYTHON_REPO_URL, REPO_URL, SOCIALS } from '../site.js';

const GLYPHS = {
  github: (
    <path fill="currentColor" d="M12 2.2a9.8 9.8 0 0 0-3.1 19.1c.5.1.7-.2.7-.5v-1.7c-2.7.6-3.3-1.3-3.3-1.3-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.2-4.5-1.1-4.5-4.9 0-1.1.4-2 1-2.6-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.3 9.3 0 0 1 4.9 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.6 1 2.6 0 3.8-2.3 4.6-4.5 4.9.4.3.7.9.7 1.8v2.7c0 .3.2.6.7.5A9.8 9.8 0 0 0 12 2.2z" />
  ),
  linkedin: (
    <g fill="currentColor">
      <rect x="3.5" y="9" width="3.4" height="11" rx=".4" />
      <circle cx="5.2" cy="5.4" r="1.95" />
      <path d="M9.6 9h3.2v1.6c.5-.9 1.7-1.85 3.5-1.85 3.4 0 4 2.2 4 5.1V20h-3.4v-5.3c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V20H9.6z" />
    </g>
  ),
  behance: (
    <path fill="currentColor" d="M8.2 11.3c.9-.4 1.5-1.2 1.5-2.4C9.7 6.6 8 6 6 6H1v12h5.2c2 0 4-.9 4-3.4 0-1.5-.7-2.6-2-3.3zM3.3 8h2.3c.9 0 1.6.3 1.6 1.2 0 .9-.6 1.3-1.5 1.3H3.3V8zm2.6 8H3.3v-3.1h2.6c1.1 0 1.8.4 1.8 1.6 0 1.1-.8 1.5-1.8 1.5zM17.6 9.1c-2.7 0-4.5 1.9-4.5 4.5 0 2.7 1.7 4.5 4.5 4.5 2.1 0 3.4-.9 4-2.9h-2.1c-.2.7-1 1.1-1.8 1.1-1.3 0-2-.8-2-2.1h6.1c.2-2.7-1.3-5.1-4.2-5.1zm-1.9 3.6c.1-1.1.8-1.8 1.9-1.8 1.1 0 1.7.7 1.8 1.8h-3.7zM15.3 6.6h4.8v1.2h-4.8z" />
  ),
  orcid: (
    <path fill="currentColor" d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zM7.369 4.378c.525 0 .947.431.947.947s-.422.947-.947.947a.95.95 0 0 1-.947-.947c0-.525.422-.947.947-.947zm-.722 3.038h1.444v10.041H6.647V7.416zm3.562 0h3.9c3.712 0 5.344 2.653 5.344 5.025 0 2.578-2.016 5.025-5.325 5.025h-3.919V7.416zm1.444 1.303v7.444h2.297c3.272 0 4.022-2.484 4.022-3.722 0-2.016-1.284-3.722-4.097-3.722h-2.222z" />
  ),
};

export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="foot">
      <div className="foot-in">
        <div className="foot-l">
          <a href={PORTFOLIO_URL} className="foot-brand"><span className="foot-dot" aria-hidden="true" />{CONTACT.name}</a>
          <a className="foot-link" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
          <a className="foot-link" href={LAB_URL}>Lab</a>
        </div>
        <p className="foot-c">© {year} Aragon Creation · {CONTACT.name}</p>
        <ul className="socials">
          {SOCIALS.map((s) => (
            <li key={s.icon}>
              <a className="social" href={s.url} target="_blank" rel="noreferrer" aria-label={`${s.label} (opens in a new tab)`} title={s.label}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{GLYPHS[s.icon]}</svg>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="foot-credits">
        Solving by <a href={CUBEJS_URL}>cubejs</a> (MIT). <a href={REPO_URL}>Source code</a>.{' '}
        <a href={PYTHON_REPO_URL}>The first, Python version</a>.
      </p>
    </footer>
  );
}
