// One line icon per sidebar destination, drawn in currentColor so links
// control the colour (dark on light, white on the active/hover state).
const PATHS: Record<string, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  overview: (
    <>
      <path d="M6.5 20v-6" strokeWidth="2.4" />
      <path d="M12 20V5" strokeWidth="2.4" />
      <path d="M17.5 20v-9" strokeWidth="2.4" />
      <path d="M3.5 20h17" />
    </>
  ),
  patients: (
    <>
      <ellipse cx="5" cy="11" rx="1.7" ry="2.6" fill="currentColor" stroke="none" transform="rotate(-18 5 11)" />
      <ellipse cx="9.2" cy="7.8" rx="1.8" ry="2.8" fill="currentColor" stroke="none" transform="rotate(-6 9.2 7.8)" />
      <ellipse cx="14.8" cy="7.8" rx="1.8" ry="2.8" fill="currentColor" stroke="none" transform="rotate(6 14.8 7.8)" />
      <ellipse cx="19" cy="11" rx="1.7" ry="2.6" fill="currentColor" stroke="none" transform="rotate(18 19 11)" />
      <ellipse cx="12" cy="17" rx="5.2" ry="4.2" fill="currentColor" stroke="none" />
    </>
  ),
  appointments: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <circle cx="8" cy="14.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="14.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="14.5" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  customers: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.2 19.5c.7-3 2.9-4.6 5.8-4.6s5.1 1.6 5.8 4.6" />
      <circle cx="17.2" cy="9.2" r="2.6" />
      <path d="M16.6 15.1c2.1.3 3.6 1.8 4.1 4.4" />
    </>
  ),
  visits: (
    <>
      <path d="M6 4.5V3M14 4.5V3" />
      <path d="M6 4.5v3a4 4 0 0 0 8 0v-3" />
      <path d="M10 11.5v2a5 5 0 0 0 5 5h1.4" />
      <circle cx="17.6" cy="19" r="2.4" />
    </>
  ),
  treatments: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8.2v7.6M8.2 12h7.6" />
    </>
  ),
  allergies: (
    <>
      <path d="M12 3.8 2.9 19.8h18.2z" />
      <path d="M12 10v4.2" />
      <circle cx="12" cy="17.1" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  vitals: <path d="M3 12h4l2.2-6 4.2 12L15.6 12H21" />,
  "medical-notes": (
    <>
      <rect x="9" y="2.8" width="6" height="3.6" rx="1.4" />
      <path d="M9 4.6H6.8A1.8 1.8 0 0 0 5 6.4v13A1.8 1.8 0 0 0 6.8 21.2h10.4A1.8 1.8 0 0 0 19 19.4v-13a1.8 1.8 0 0 0-1.8-1.8H15" />
      <path d="M8.5 10h7M8.5 13.5h7M8.5 17h4.5" />
    </>
  ),
  medications: (
    <>
      <rect x="9" y="3.5" width="6" height="4" rx="1" />
      <path d="M7 7.5h10v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z" />
      <path d="M7 12h10" />
      <circle cx="12" cy="16.2" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  documents: (
    <>
      <path d="M7 3h6l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      <path d="M13 3v5h5" />
      <path d="M8.5 12h7M8.5 15.5h7M8.5 19h3.5" />
    </>
  ),
  receipts: (
    <>
      <path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4L10 21l-2-1.4L6 21z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
};

export default function NavIcon({ name }: { name: string }) {
  return (
    <svg
      className="nav-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name] ?? PATHS.dashboard}
    </svg>
  );
}
