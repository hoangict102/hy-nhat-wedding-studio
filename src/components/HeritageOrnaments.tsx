import React from 'react';
import { CalendarPlus, Heart } from 'lucide-react';

/**
 * Haute-Couture Engraved Monogram Crest (Diagonal Serif Initials + Double Gold Ring)
 * Never wraps onto awkward lines; scales crisply across envelope seals, doors, hero & closing.
 */
export const MonogramSeal: React.FC<{
  groomInitial: string;
  brideInitial: string;
  isHeritage?: boolean;
  size?: number;
  className?: string;
}> = ({ groomInitial, brideInitial, isHeritage = false, size = 72, className = '' }) => {
  const g = (groomInitial || 'M').trim().charAt(0).toUpperCase();
  const b = (brideInitial || 'T').trim().charAt(0).toUpperCase();

  return (
    <svg
      className={`luxury-monogram-seal ${className}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
    >
      {/* Subtle outer halo & engraved double ring */}
      <circle cx="50" cy="50" r="47" stroke="currentColor" strokeWidth="1" strokeOpacity="0.48" />
      <circle cx="50" cy="50" r="42" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.32" />
      {/* Top & bottom delicate diamond accents */}
      <path d="M50 5 L52 8 L50 11 L48 8 Z" fill="currentColor" fillOpacity="0.72" />
      <path d="M50 89 L52 92 L50 95 L48 92 Z" fill="currentColor" fillOpacity="0.72" />
      {/* Subtle laurel arcs on left & right */}
      <path
        d="M14 50 C14 34 22 22 34 16"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeOpacity="0.28"
        strokeLinecap="round"
      />
      <path
        d="M86 50 C86 66 78 78 66 84"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeOpacity="0.28"
        strokeLinecap="round"
      />

      {isHeritage ? (
        <text
          x="50"
          y="60"
          textAnchor="middle"
          fill="currentColor"
          fontSize="34"
          fontWeight="700"
          fontFamily="Georgia, serif"
        >
          囍
        </text>
      ) : (
        <>
          {/* Fine diagonal editorial hairline divider */}
          <line
            x1="34"
            y1="69"
            x2="66"
            y2="31"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeOpacity="0.42"
          />
          {/* Upper-left groom serif initial */}
          <text
            x="33"
            y="47"
            textAnchor="middle"
            fill="currentColor"
            fontSize="26"
            fontWeight="500"
            fontFamily="'Cormorant Garamond', 'Playfair Display', Georgia, serif"
          >
            {g}
          </text>
          {/* Delicate centered italic ampersand */}
          <text
            x="50"
            y="55"
            textAnchor="middle"
            fill="currentColor"
            fillOpacity="0.72"
            fontSize="13"
            fontStyle="italic"
            fontFamily="'Cormorant Garamond', Georgia, serif"
          >
            &amp;
          </text>
          {/* Lower-right bride serif initial */}
          <text
            x="67"
            y="71"
            textAnchor="middle"
            fill="currentColor"
            fontSize="26"
            fontWeight="500"
            fontFamily="'Cormorant Garamond', 'Playfair Display', Georgia, serif"
          >
            {b}
          </text>
        </>
      )}
    </svg>
  );
};

/**
 * Swaying Imperial Red Paper Lantern with golden caps & crimson tassel
 */
export const RedLanternSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`heritage-lantern ${className}`}
    viewBox="0 0 80 132"
    fill="none"
    aria-hidden="true"
  >
    <line x1="40" y1="0" x2="40" y2="20" stroke="#C9974B" strokeWidth="1.8" />
    <rect x="28" y="20" width="24" height="6" rx="2" fill="#D5A454" />
    <ellipse cx="40" cy="54" rx="28" ry="29" fill="url(#lanternGrad)" />
    <ellipse cx="40" cy="54" rx="18" ry="29" stroke="#E8C279" strokeWidth="0.9" opacity="0.7" />
    <ellipse cx="40" cy="54" rx="8" ry="29" stroke="#E8C279" strokeWidth="0.8" opacity="0.55" />
    <text
      x="40"
      y="61"
      textAnchor="middle"
      fill="#FBE8BF"
      fontSize="20"
      fontWeight="700"
      fontFamily="serif"
    >
      囍
    </text>
    <rect x="28" y="82" width="24" height="6" rx="2" fill="#D5A454" />
    <line x1="40" y1="88" x2="40" y2="104" stroke="#D5A454" strokeWidth="1.5" />
    <circle cx="40" cy="105" r="3" fill="#D5A454" />
    <path d="M36 108 L33 128 M40 108 L40 131 M44 108 L47 128" stroke="#C82323" strokeWidth="1.6" strokeLinecap="round" />
    <defs>
      <radialGradient id="lanternGrad" cx="0.38" cy="0.35" r="0.68">
        <stop offset="0%" stopColor="#EB453A" />
        <stop offset="65%" stopColor="#C82323" />
        <stop offset="100%" stopColor="#8F1416" />
      </radialGradient>
    </defs>
  </svg>
);

/**
 * Delicate Cream Apricot Blossom Branch (Cành Hoa Mai)
 */
export const BlossomBranchSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`heritage-blossom ${className}`}
    viewBox="0 0 150 110"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M-6 22 C 26 28, 56 42, 92 40 C 114 39, 130 28, 144 18"
      stroke="#6C4A33"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M42 35 C 52 54, 62 72, 82 86"
      stroke="#6C4A33"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M78 40 C 90 54, 108 62, 124 66"
      stroke="#6C4A33"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    {[
      { cx: 36, cy: 26, r: 9 },
      { cx: 68, cy: 38, r: 10 },
      { cx: 108, cy: 34, r: 8.5 },
      { cx: 74, cy: 76, r: 8 },
      { cx: 122, cy: 62, r: 7 },
    ].map((f, idx) => (
      <g key={idx} transform={`translate(${f.cx}, ${f.cy})`}>
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy={-f.r * 0.62}
            rx={f.r * 0.46}
            ry={f.r * 0.56}
            fill="#FFF9EE"
            stroke="#E5C897"
            strokeWidth="0.7"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle cx="0" cy="0" r={f.r * 0.25} fill="#D59A4B" />
      </g>
    ))}
  </svg>
);

/**
 * Swirling Golden Auspicious Cloud Watermark (Mây Ngũ Sắc)
 */
export const AuspiciousCloudSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`heritage-cloud ${className}`}
    viewBox="0 0 280 120"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M36 86 C 18 86, 12 70, 24 58 C 34 48, 52 52, 56 62 C 58 42, 82 32, 102 42 C 114 22, 148 18, 168 34 C 186 24, 214 32, 218 52 C 238 48, 258 60, 254 78 C 250 92, 232 96, 212 94 L 54 94 C 44 94, 40 90, 36 86 Z"
      fill="currentColor"
      opacity="0.16"
    />
    <path
      d="M60 76 C 72 64, 92 64, 102 74 C 116 58, 148 56, 164 72 C 178 62, 200 66, 206 78"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.34"
    />
    <path
      d="M28 84 C 46 84, 52 72, 42 66 C 34 62, 28 70, 36 74"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.36"
    />
    <path
      d="M242 82 C 224 82, 220 68, 230 64 C 238 60, 242 68, 234 72"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.36"
    />
  </svg>
);

/**
 * Pleated Coral-Red Folding Fan (Quạt Xếp Cổ Phục)
 */
export const FoldingFanSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`heritage-fan ${className}`}
    viewBox="0 0 120 74"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M60 68 L 10 26 A 64 64 0 0 1 110 26 Z"
      fill="#D43B32"
      stroke="#E6BE78"
      strokeWidth="1.5"
    />
    {[-38, -26, -13, 0, 13, 26, 38].map((deg) => (
      <line
        key={deg}
        x1="60"
        y1="68"
        x2="60"
        y2="8"
        stroke="#F6DFB0"
        strokeWidth="0.9"
        opacity="0.65"
        transform={`rotate(${deg} 60 68)`}
      />
    ))}
    <circle cx="60" cy="66" r="4" fill="#D5A454" />
  </svg>
);

/**
 * Delicate Botanical Glass Pavilion Sprigs (Vườn Kính Xanh)
 */
export const BotanicalSprigSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    className={`glass-botanical-sprig ${className}`}
    viewBox="0 0 140 120"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M12 108 C 32 76, 68 46, 126 16"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    {[
      { x: 38, y: 78, r: -42 },
      { x: 56, y: 64, r: 22 },
      { x: 74, y: 50, r: -38 },
      { x: 92, y: 38, r: 18 },
      { x: 108, y: 26, r: -32 },
    ].map((leaf, i) => (
      <ellipse
        key={i}
        cx={leaf.x}
        cy={leaf.y}
        rx="14"
        ry="5.5"
        fill="currentColor"
        opacity="0.22"
        transform={`rotate(${leaf.r} ${leaf.x} ${leaf.y})`}
      />
    ))}
    <circle cx="48" cy="52" r="5" fill="#FFFFFF" stroke="currentColor" strokeWidth="0.8" />
    <circle cx="88" cy="24" r="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="0.8" />
  </svg>
);

/**
 * Traditional Geometric Corner Lattice Brackets (Khung Góc Triện)
 */
export const LatticeCorners: React.FC = () => (
  <>
    <span className="lattice-bracket tl" aria-hidden="true" />
    <span className="lattice-bracket tr" aria-hidden="true" />
    <span className="lattice-bracket bl" aria-hidden="true" />
    <span className="lattice-bracket br" aria-hidden="true" />
  </>
);

/**
 * Real Monthly Vietnamese Wedding Calendar with Heart Highlight & Google Calendar Export
 */
interface WeddingMonthCalendarProps {
  eventDate: string; // YYYY-MM-DD
  ceremonyTime: string;
  title: string;
  location: string;
}

export const WeddingMonthCalendar: React.FC<WeddingMonthCalendarProps> = ({
  eventDate,
  ceremonyTime,
  title,
  location,
}) => {
  const [yStr, mStr, dStr] = (eventDate || '2027-05-16').split('-');
  const year = Number(yStr) || 2027;
  const month = Number(mStr) || 5; // 1-12
  const highlightDay = Number(dStr) || 16;

  const firstDayJs = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const offsetMon = (firstDayJs + 6) % 7; // Monday=0 .. Sunday=6
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: (number | null)[] = [
    ...Array.from({ length: offsetMon }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  // Build Google Calendar link
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const [hhStr, mmStr] = (ceremonyTime || '10:30').split(':');
  const startStamp = `${year}${pad2(month)}${pad2(highlightDay)}T${pad2(Number(hhStr) || 10)}${pad2(Number(mmStr) || 30)}00`;
  const endHour = Math.min(23, (Number(hhStr) || 10) + 3);
  const endStamp = `${year}${pad2(month)}${pad2(highlightDay)}T${pad2(endHour)}${pad2(Number(mmStr) || 30)}00`;
  const gcalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title
  )}&dates=${startStamp}/${endStamp}&location=${encodeURIComponent(location)}`;

  return (
    <div className="wedding-calendar-card">
      <AuspiciousCloudSvg className="calendar-cloud-wm" />
      <div className="wedding-cal-header">
        <span className="wedding-cal-month">
          Tháng {month} / {year}
        </span>
      </div>
      <div className="wedding-cal-weekdays">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="wedding-cal-grid">
        {cells.map((day, idx) => (
          <div
            key={idx}
            className={`wedding-cal-cell ${day === highlightDay ? 'is-wedding-day' : ''}`}
          >
            {day !== null &&
              (day === highlightDay ? (
                <span className="wedding-day-heart" title="Ngày trọng đại">
                  <Heart size={26} fill="currentColor" strokeWidth={0} />
                  <strong>{day}</strong>
                </span>
              ) : (
                <span>{day}</span>
              ))}
          </div>
        ))}
      </div>
      <a
        href={gcalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="wedding-cal-add-link"
      >
        <CalendarPlus size={14} />
        <span>Thêm vào Google Calendar</span>
      </a>
    </div>
  );
};
