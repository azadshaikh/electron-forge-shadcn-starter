/** A decorative exploded view of the three Electron processes. */
export function Stack() {
  return (
    <svg className="stack" viewBox="0 0 390 260" aria-hidden="true" fill="none">
      <defs>
        <pattern id="points" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".85" fill="currentColor" opacity=".26" />
        </pattern>
        <linearGradient id="top" x1="0" x2=".74" y1="0" y2="1">
          <stop stopColor="var(--glow)" />
          <stop offset="1" stopColor="var(--accent-art)" />
        </linearGradient>
        <linearGradient id="steel">
          <stop stopColor="#62636a" />
          <stop offset=".49" stopColor="#393a3e" />
          <stop offset=".51" stopColor="#242529" />
          <stop offset="1" stopColor="#484950" />
        </linearGradient>
        <linearGradient id="white">
          <stop stopColor="#e2e1dd" />
          <stop offset="1" stopColor="#fefdfb" />
        </linearGradient>
        <path
          id="tile"
          d="M-102 -6 -11 -53 Q0 -59 11 -53 L102 -6 Q113 0 102 6 L11 53 Q0 59 -11 53 L-102 6 Q-113 0 -102 -6Z"
        />
        <path
          id="edge"
          d="M-107.5 0L-107.5 10 Q-107.5 14 -102 17 L-11 64 Q0 70 11 64 L102 17 Q107.5 14 107.5 10 L107.5 0Z"
        />
        <filter id="shade" x="-50%" y="-80%" width="200%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <rect width="390" height="260" fill="url(#points)" />
      <g transform="translate(202 129)">
        <g stroke="currentColor" opacity=".32" strokeWidth=".8" strokeDasharray="3 5">
          <path d="M-207 27 168 -167 M-204 -80 190 124 M-172 156 180 -27 M-183 5 131 168 M0 -135V145 M-107 -69V106 M107 -69V106" />
        </g>
        <g stroke="currentColor" opacity=".6">
          <path d="M-157 37h10m-5 -5v10M139 -88h10m-5 -5v10M140 57h10m-5 -5v10M-154 -58h10m-5 -5v10" />
        </g>
        <use
          href="#tile"
          transform="translate(0 65)"
          fill="#35302a"
          opacity=".23"
          filter="url(#shade)"
        />
        <g transform="translate(0 42)">
          <use href="#edge" fill="url(#steel)" />
          <use href="#tile" fill="#48494e" stroke="#69696e" />
          <path d="m-76 30 10 5m5 3 5 2" stroke="var(--glow)" strokeWidth="3" strokeLinecap="round" />
        </g>
        <g transform="translate(0 0)">
          <use href="#edge" fill="#b6b6b8" stroke="#858589" />
          <use href="#tile" fill="url(#white)" stroke="white" />
          <use
            href="#tile"
            transform="translate(0 6) scale(.85)"
            fill="#302015"
            opacity=".2"
            filter="url(#shade)"
          />
        </g>
        <g transform="translate(0 -43)">
          <use href="#edge" fill="var(--accent-deep)" />
          <use href="#tile" fill="url(#top)" stroke="var(--glow)" strokeWidth="1.6" />
          <g transform="scale(1 .56)" stroke="white" strokeWidth="3.8">
            {[0, 60, 120].map((angle) => (
              <ellipse key={angle} rx="53" ry="18.5" transform={'rotate(' + angle + ')'} />
            ))}
            <circle r="6.5" fill="white" stroke="none" />
          </g>
        </g>
      </g>
    </svg>
  );
}
