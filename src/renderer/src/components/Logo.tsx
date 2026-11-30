/**
 * The app's logo mark (same drawing as resources/logo.svg). Below 28 px the white border is
 * dropped and the sun enlarged, as in resources/logo-small.svg, so the mark stays clear.
 */
export function Logo({ size = 32 }: { size?: number }): React.JSX.Element {
  const small = size < 28
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <rect x="14" y="46" width="58" height="58" rx="10" fill="#FA2921" transform="rotate(-12 43 75)" />
      <rect x="22" y="44" width="58" height="58" rx="10" fill="#ED79B5" transform="rotate(-3 51 73)" />
      <g transform="rotate(10 70 46)">
        <rect x="40" y="16" width="60" height="60" rx="10" fill="#1E83F7" />
        <circle cx="58" cy="34" r={small ? 9 : 7} fill="#FFB400" />
        <path
          d="M40 64 L58 46 L70 58 L80 48 L100 66 A10 10 0 0 1 90 76 H50 A10 10 0 0 1 40 66 Z"
          fill="#18C249"
        />
        {!small && <rect x="40" y="16" width="60" height="60" rx="10" fill="none" stroke="#FFFFFF" strokeWidth="4" />}
      </g>
    </svg>
  )
}
