const portfolio = 'https://www.jessevahlfors.com';
const pages = {
  Overview: '/',
  Projects: '/projects/',
  'AI Workflows': '/ai-workflows/',
  About: '/#about',
  Contact: '/contact/',
};

function Navigation({ label, className, links = pages }) {
  return (
    <nav className={className} aria-label={label}>
      {Object.entries(links).map(([text, path]) => (
        <a key={path} href={portfolio + path} aria-current={text === 'Projects' ? 'true' : undefined}>{text}</a>
      ))}
    </nav>
  );
}

export default function Header() {
  function closeMenu(event) {
    if (event.key !== 'Escape' || !event.currentTarget.open) return;
    event.currentTarget.open = false;
    event.currentTarget.querySelector('summary').focus();
  }

  return (
    <header className="site-header">
      <div className="nav-inner">
        <a className="brand" href={portfolio}>
          <span className="brand-mark" aria-hidden="true">JV</span> Jesse Vahlfors
        </a>
        <Navigation className="nav-desktop" label="Primary" />
        <details className="nav-mobile" onKeyDown={closeMenu}>
          <summary>Menu</summary>
          <Navigation label="Primary" />
        </details>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <span>© 2026 Jesse Vahlfors</span>
        <Navigation label="Footer" links={{
          Overview: pages.Overview,
          Projects: pages.Projects,
          'AI Workflows': pages['AI Workflows'],
          'Compression Demo': '/compression_demo/',
          'JSON Parser': '/JSON_parser/',
          Contact: pages.Contact,
        }} />
      </div>
    </footer>
  );
}
