import { MakhrojKind } from '../game/hijaiyahData';

/** Crisp custom inline SVG icons for all 5 Makhroj categories */
export function MakhrojIcon({ kind, className = 'h-6 w-6' }: { kind: MakhrojKind; className?: string }) {
  if (kind === 'bibir') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path
          d="M6 25 C12 16, 19 16, 24 20 C29 16, 36 16, 42 25 C36 27, 30 27, 24 26 C18 27, 12 27, 6 25 Z"
          fill="#f472b6"
          stroke="#9d174d"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M7 25 C14 35, 34 35, 41 25 C33 27, 15 27, 7 25 Z"
          fill="#ec4899"
          stroke="#9d174d"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M16 25 Q24 28 32 25" stroke="#fdf2f8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'lidah') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <rect x="10" y="9" width="28" height="22" rx="11" fill="#1e293b" stroke="#0369a1" strokeWidth="2.5" />
        <path d="M14 13 H34 V17 C29 19, 19 19, 14 17 Z" fill="#f8fafc" />
        <path
          d="M14 27 C14 20, 34 20, 34 27 C34 37, 14 37, 14 27 Z"
          fill="#fb7185"
          stroke="#be123c"
          strokeWidth="2.2"
        />
        <path d="M24 23 V32" stroke="#fda4af" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'rongga') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="#d1fae5" stroke="#059669" strokeWidth="2.8" />
        <ellipse cx="24" cy="24" rx="9" ry="11" fill="#10b981" />
        <path d="M19 24 H29 M24 19 V29" stroke="#ecfdf5" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'hidung') {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
        <path
          d="M24 8 C26 16, 36 25, 34 33 C33 37, 29 38, 26 35 C25 34, 23 34, 22 35 C19 38, 15 37, 14 33 C12 25, 22 16, 24 8 Z"
          fill="#c4b5fd"
          stroke="#6d28d9"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <circle cx="19" cy="31" r="2.2" fill="#4c1d95" />
        <circle cx="29" cy="31" r="2.2" fill="#4c1d95" />
      </svg>
    );
  }
  // tenggorokan
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        d="M17 8 H31 V20 C36 24, 36 33, 31 38 V42 H17 V38 C12 33, 12 24, 17 20 Z"
        fill="#fde68a"
        stroke="#b45309"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="28" r="7" fill="#f59e0b" />
      <path d="M20 28 H28" stroke="#fffbeb" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 21 V15" stroke="#b45309" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20 17 L24 13 L28 17" stroke="#b45309" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Simple animated educational cross-section diagram for all 5 Makhroj points */
export function MakhrojDiagram({ kind }: { kind: MakhrojKind }) {
  const colorMap: Record<MakhrojKind, string> = {
    bibir: '#ec4899',
    lidah: '#0ea5e9',
    tenggorokan: '#f59e0b',
    rongga: '#10b981',
    hidung: '#8b5cf6',
  };
  const highlight = colorMap[kind];

  return (
    <svg viewBox="0 0 220 132" className="mx-auto h-[96px] w-auto" aria-hidden="true">
      <rect x="4" y="4" width="212" height="124" rx="22" fill="#f0f9ff" stroke="#bae6fd" strokeWidth="3" />
      <path
        d="M108 18 C148 18, 178 44, 178 78 V124 H136 V96 C122 96, 108 92, 98 86 H68 C58 86, 54 78, 56 70 C50 68, 48 60, 56 56 C56 38, 78 18, 108 18 Z"
        fill="#fde4cf"
        stroke="#c28c66"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Nasal cavity (Al-Khaisyum) */}
      <path d="M62 56 C78 46, 114 44, 128 62" fill="none" stroke="#c4b5fd" strokeWidth={kind === 'hidung' ? 10 : 5} strokeLinecap="round" />
      {/* Oral cavity & throat */}
      <path
        d="M58 63 H118 C134 63, 144 74, 144 90 V120 H126 V92 C126 82, 118 78, 104 78 H58 Z"
        fill={kind === 'rongga' ? '#a7f3d0' : '#fecdd3'}
        stroke={kind === 'rongga' ? '#059669' : '#e11d48'}
        strokeWidth="2"
      />
      <rect x="66" y="63" width="9" height="8" rx="2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
      <circle cx="96" cy="40" r="4.2" fill="#1e293b" />
      <path d="M68 78 Q94 67 120 79" fill={kind === 'lidah' ? '#0ea5e9' : '#fb7185'} stroke="#9f1239" strokeWidth="2" />

      {kind === 'bibir' && (
        <g>
          <circle cx="57" cy="67" r="14" fill="none" stroke={highlight} strokeWidth="4" />
          <circle cx="57" cy="67" r="6" fill={highlight} />
        </g>
      )}
      {kind === 'lidah' && (
        <g>
          <circle cx="80" cy="69" r="14" fill="none" stroke={highlight} strokeWidth="4" />
          <circle cx="80" cy="69" r="6" fill={highlight} />
        </g>
      )}
      {kind === 'tenggorokan' && (
        <g>
          <circle cx="135" cy="96" r="14" fill="none" stroke={highlight} strokeWidth="4" />
          <circle cx="135" cy="96" r="6" fill={highlight} />
        </g>
      )}
      {kind === 'rongga' && (
        <g>
          <circle cx="105" cy="70" r="16" fill="none" stroke={highlight} strokeWidth="4" />
          <path d="M122 70 H70" stroke={highlight} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {kind === 'hidung' && (
        <g>
          <circle cx="96" cy="52" r="13" fill="none" stroke={highlight} strokeWidth="4" />
          <circle cx="96" cy="52" r="5" fill={highlight} />
        </g>
      )}
    </svg>
  );
}
