import { useEffect, useRef } from 'react';

const portfolio = 'https://www.jessevahlfors.com';
const pages = {
  Overview: '/',
  Projects: '/projects/',
  'AI Workflows': '/ai-workflows/',
  About: '/#about',
  Contact: '/contact/',
};

function Navigation({ label, className, links = pages, currentPath }) {
  return (
    <nav className={className} aria-label={label}>
      {Object.entries(links).map(([text, path]) => (
        <a key={path} href={portfolio + path} aria-current={path === currentPath ? 'true' : undefined}>{text}</a>
      ))}
    </nav>
  );
}

export default function Header() {
  const menuRef = useRef(null);
  const menuControlRef = useRef(null);

  useEffect(() => {
    const menu = menuRef.current;
    const ownerDocument = menu.ownerDocument;

    function dismissOnEscape(event) {
      if (event.key !== 'Escape' || !menu.open) return;
      menu.open = false;
      menuControlRef.current.focus();
    }

    function dismissOnOutsidePointer(event) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    }

    ownerDocument.addEventListener('keydown', dismissOnEscape);
    ownerDocument.addEventListener('pointerdown', dismissOnOutsidePointer);
    return () => {
      ownerDocument.removeEventListener('keydown', dismissOnEscape);
      ownerDocument.removeEventListener('pointerdown', dismissOnOutsidePointer);
    };
  }, []);

  return (
    <header className="site-header">
      <div className="nav-inner">
        <a className="brand" href={portfolio}>
          <span className="brand-mark" aria-hidden="true">JV</span> Jesse Vahlfors
        </a>
        <Navigation className="nav-desktop" label="Primary" currentPath={pages.Projects} />
        <details className="nav-mobile" ref={menuRef}>
          <summary ref={menuControlRef}>Menu</summary>
          <Navigation label="Primary" currentPath={pages.Projects} />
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
