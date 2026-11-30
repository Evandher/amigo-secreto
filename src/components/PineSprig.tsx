export function PineSprig({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`pine-sprig ${className}`}
      viewBox="0 0 140 100"
      fill="none"
      aria-hidden="true"
    >
      <g
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 84C48 67 80 43 123 14M53 63L38 30M71 51L77 18M91 36L124 40M37 73L15 53" />
        <path d="M39 62L21 62M46 57L27 49M52 52L34 40M57 47L43 30M64 55L56 36M71 46L64 26M77 39L74 18M83 35L88 13M90 30L99 10M97 25L111 9M103 22L123 14M56 62L62 79M65 56L75 72M74 49L89 63M83 42L103 54M93 35L116 45M103 28L129 31M109 23L131 20M33 74L23 43M31 66L13 60" />
      </g>
      <g fill="#A83838">
        <circle cx="38" cy="30" r="3.5" />
        <circle cx="77" cy="18" r="3" />
        <circle cx="124" cy="40" r="3.5" />
      </g>
    </svg>
  )
}
