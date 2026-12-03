import './Mascot.css';

/**
 * Cute, professional lavender AI mascot ("Lumi") for StudyMate AI.
 */
export function Mascot({ size = 84, title = 'StudyMate AI Mascot' }) {
  return (
    <div
      className="mascot"
      style={{ width: size, height: size }}
      role="img"
      aria-label={title}
    >
      <svg
        className="mascot__svg"
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="mascotBody" x1="24" y1="22" x2="96" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B8A3F0" />
            <stop offset="55%" stopColor="#8065C9" />
            <stop offset="100%" stopColor="#654AB2" />
          </linearGradient>
          <linearGradient id="mascotVisor" x1="34" y1="45" x2="86" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#382C59" />
            <stop offset="100%" stopColor="#251C3D" />
          </linearGradient>
          <linearGradient id="mascotCap" x1="32" y1="14" x2="88" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4A3A75" />
            <stop offset="100%" stopColor="#382C59" />
          </linearGradient>
        </defs>

        {/* Soft halo background */}
        <circle cx="60" cy="64" r="46" fill="#EDE7FE" opacity="0.7" />

        {/* Sparkle accent */}
        <path
          className="mascot__sparkle"
          d="M99 24L101.5 30.5L108 33L101.5 35.5L99 42L96.5 35.5L90 33L96.5 30.5L99 24Z"
          fill="#8065C9"
        />
        <circle cx="23" cy="36" r="3" fill="#B8A3F0" />

        {/* Cute rounded ears / headphones */}
        <rect x="19" y="54" width="11" height="24" rx="5.5" fill="#9D84DE" />
        <rect x="90" y="54" width="11" height="24" rx="5.5" fill="#9D84DE" />

        {/* Main rounded head/body */}
        <rect x="26" y="34" width="68" height="62" rx="28" fill="url(#mascotBody)" />

        {/* Highlight sheen */}
        <ellipse cx="47" cy="43" rx="14" ry="4.5" fill="#FFFFFF" opacity="0.22" />

        {/* Graduation cap */}
        <path d="M60 13L90 24L60 35L30 24L60 13Z" fill="url(#mascotCap)" />
        <rect x="44" y="29" width="32" height="9" rx="4" fill="#382C59" />
        <path d="M84 26V39" stroke="#D9CEFA" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="84" cy="40.5" r="2.8" fill="#D9CEFA" />

        {/* Face visor */}
        <rect x="35" y="47" width="50" height="33" rx="15" fill="url(#mascotVisor)" />

        {/* Friendly glowing eyes */}
        <ellipse cx="49" cy="62" rx="4.2" ry="5.2" fill="#FFFFFF" />
        <ellipse cx="71" cy="62" rx="4.2" ry="5.2" fill="#FFFFFF" />
        <circle cx="50.4" cy="60.4" r="1.5" fill="#B8A3F0" />
        <circle cx="72.4" cy="60.4" r="1.5" fill="#B8A3F0" />

        {/* Subtle rosy cheeks */}
        <ellipse cx="42" cy="69" rx="3.4" ry="1.8" fill="#D29BFF" opacity="0.45" />
        <ellipse cx="78" cy="69" rx="3.4" ry="1.8" fill="#D29BFF" opacity="0.45" />

        {/* Warm smile */}
        <path
          d="M53.5 69.5C55.5 72.2 64.5 72.2 66.5 69.5"
          stroke="#E7DEFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Little scholarly collar / chest badge */}
        <rect x="47" y="90" width="26" height="8" rx="4" fill="#FFFFFF" opacity="0.92" />
        <circle cx="60" cy="94" r="2.2" fill="#8065C9" />
      </svg>
    </div>
  );
}
