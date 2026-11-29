export function NijerTallyLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`inline-flex flex-col items-center select-none ${compact ? 'scale-90' : ''}`}>
      <svg
        width={compact ? 42 : 78}
        height={compact ? 32 : 56}
        viewBox="0 0 80 58"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M10 34C22 30 40 21 57 7"
          stroke="#0B3B49"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d="M48 6L59 5.5L58.5 16.5"
          stroke="#0B3B49"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="12" y="38" width="9" height="16" rx="2" fill="#0B3B49" />
        <rect x="26" y="31" width="9" height="23" rx="2" fill="#0E6B50" />
        <rect x="40" y="23" width="9" height="31" rx="2" fill="#109648" />
        <rect x="54" y="16" width="9" height="38" rx="2" fill="#18B25B" />
      </svg>
    </div>
  );
}

export function MintWaveBottom() {
  return (
    <svg
      className="pointer-events-none select-none w-full h-24 lg:h-28 block"
      viewBox="0 0 400 110"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M0 55 C 90 15, 190 95, 310 45 C 350 28, 380 35, 400 42 L 400 110 L 0 110 Z"
        fill="#A7F3D0"
        fillOpacity="0.45"
      />
      <path
        d="M0 72 C 110 35, 220 105, 400 58 L 400 110 L 0 110 Z"
        fill="#34D399"
        fillOpacity="0.35"
      />
      <path
        d="M0 88 C 130 62, 270 115, 400 78 L 400 110 L 0 110 Z"
        fill="#0E8A44"
        fillOpacity="0.22"
      />
    </svg>
  );
}
