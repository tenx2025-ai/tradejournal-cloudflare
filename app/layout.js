import { THEMES } from '../lib/brand';

export const metadata = {
  title: 'JournalX — by Everskill Academy',
  description: 'Master your edge, one trade at a time.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

// Set the FULL theme palette before paint to avoid a flash of unstyled
// surfaces/borders (FOUC). We serialize the real THEMES tokens so every
// variable — not just bg/text — is present on first render.
const themeScript = `
(function(){
  try {
    var T = ${JSON.stringify(THEMES)};
    var t = localStorage.getItem('everskill-theme') === 'dark' ? 'dark' : 'light';
    var v = T[t];
    var r = document.documentElement;
    Object.keys(v).forEach(function(k){ r.style.setProperty(k, v[k]); });
    r.setAttribute('data-theme', t);
  } catch(e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Poppins:wght@200;300;500;600;700&display=swap"
          rel="stylesheet"
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `
@keyframes jxShimmer { 100% { transform: translateX(100%); } }
.jx-shimmer { position: relative; overflow: hidden; }
.jx-shimmer::after {
  content: ''; position: absolute; inset: 0; transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(127,127,127,0.18), transparent);
  animation: jxShimmer 1.3s infinite;
}
*:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
`,
          }}
        />
      </head>
      <body
        style={{
          margin: 0,
          background: 'var(--bg)',
          color: 'var(--text)',
          transition: 'background 0.2s ease',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            textAlign: 'center',
            padding: '12px 16px',
            background: '#0a0a0a',
            fontFamily:
              'Poppins, "Century Gothic", "Avenir Next", "Segoe UI", system-ui, sans-serif',
            fontSize: 12,
            fontStyle: 'normal',
            fontWeight: 200,
            letterSpacing: 2.5,
            color: '#ffffff',
          }}
        >
          TRADE TRACK TRANSFORM
          <div
            style={{
              height: 1,
              margin: '7px -16px 0',
              background: 'rgba(255,255,255,0.55)',
            }}
          />
        </div>
        <div style={{ flex: 1 }}>{children}</div>

        <footer
          style={{
            textAlign: 'center',
            padding: '24px 16px 28px',
            fontSize: 12,
            letterSpacing: 1.5,
            color: 'var(--text-muted)',
            fontFamily:
              'Poppins, "Century Gothic", "Avenir Next", "Segoe UI", system-ui, sans-serif',
          }}
        >
          EVERSKILL ACADEMY
          <span style={{ margin: '0 8px', opacity: 0.6 }}>×</span>
          10XTRADER
        </footer>
      </body>
    </html>
  );
}