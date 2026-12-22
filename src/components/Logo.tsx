// The app mark: a scanning frame around a pair of shears.
export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <defs>
        <linearGradient id="lg-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde68a" /><stop offset="0.55" stopColor="#fbbf24" /><stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="#141009" />
      <g fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round">
        <path d="M110 180 V120 Q110 110 120 110 H180" /><path d="M332 110 H392 Q402 110 402 120 V180" />
        <path d="M402 332 V392 Q402 402 392 402 H332" /><path d="M180 402 H120 Q110 402 110 392 V332" />
      </g>
      <g stroke="url(#lg-gold)" strokeWidth="30" strokeLinecap="round" fill="none">
        <line x1="214" y1="296" x2="350" y2="160" /><line x1="298" y1="296" x2="162" y2="160" />
        <circle cx="190" cy="330" r="34" /><circle cx="322" cy="330" r="34" />
      </g>
    </svg>
  );
}
