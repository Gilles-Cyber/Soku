/**
 * The SOKU mark — "La Montée": three growing nodes on a rising path,
 * echoing the app's own XP/level progression rather than a generic
 * school pictogram (cap, book, apple).
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M14 80 Q34 80 44 63 Q54 46 76 44 Q88 43 90 26"
        stroke="#a8794f"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx="16" cy="78" r="8" fill="#6f4b2e" />
      <circle cx="47" cy="57" r="10" fill="#6f8a3a" />
      <circle cx="88" cy="28" r="12" fill="#d6a24a" />
    </svg>
  );
}

/** Mark inset in a rounded badge tile — for the sidebar, auth header, favicon-style contexts. */
export function LogoBadge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" rx="24" fill="#6f4b2e" />
      <path
        d="M16 78 Q34 78 43 63 Q52 48 72 46 Q83 45 85 30"
        stroke="#c39c74"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
      <circle cx="18" cy="76" r="7" fill="#fdfbf8" opacity="0.85" />
      <circle cx="46" cy="56" r="9" fill="#fdfbf8" />
      <circle cx="84" cy="31" r="11" fill="#d6a24a" />
    </svg>
  );
}
