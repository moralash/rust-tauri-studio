export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="logo"
    >
      <rect x="1.5" y="1.5" width="61" height="61" rx="16" fill="#14141a" stroke="#f59e0b" strokeWidth="2.5" />
      <path
        d="M25 19.5 14.5 32 25 44.5"
        stroke="#f59e0b"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39 19.5 49.5 32 39 44.5"
        stroke="#e8e8ec"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="3.6" fill="#f59e0b" />
    </svg>
  );
}
