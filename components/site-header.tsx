export function SiteHeader() {
  return (
    <header className="topbar">
      <a className="brand" href="/" aria-label="MaroPaisa home">
        <span className="brand-mark">
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <defs>
              <linearGradient id="brand-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#f5d477" />
                <stop offset="1" stopColor="#b87920" />
              </linearGradient>
            </defs>
            <path
              d="M5 39V13h7l12 14 12-14h7v26h-8V25L24 37 13 25v14z"
              fill="#8f1928"
              stroke="url(#brand-gold)"
              strokeLinejoin="round"
              strokeWidth="2.4"
            />
            <path
              d="m25 21 16-16m-9 0h9v9"
              fill="none"
              stroke="url(#brand-gold)"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3.5"
            />
          </svg>
        </span>
        <span>MaroPaisa</span>
      </a>
      <div className="topbar-right">
        <a className="header-link" href="/chat">Open assistant</a>
        <span className="prototype-badge">
          <span className="status-dot" />
          Cards + insurance assistant
        </span>
        <div className="avatar" aria-label="Your profile">A</div>
      </div>
    </header>
  );
}
