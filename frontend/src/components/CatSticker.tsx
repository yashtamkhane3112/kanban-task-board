/** Mochi — FlowBoard's hand-drawn cat sticker. Pure inline SVG, no assets. */
export default function CatSticker({ className = '' }: { className?: string }) {
  return (
    <svg className={`cat-sticker ${className}`} viewBox="0 0 120 104" role="img" aria-label="Mochi the FlowBoard cat" focusable="false">
      {/* ears */}
      <path d="M26 50 L17 16 L50 29 Z" fill="#12A5BC" stroke="#0C2432" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M94 50 L103 16 L70 29 Z" fill="#12A5BC" stroke="#0C2432" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M29 42 L25 26 L41 33 Z" fill="#FF8FA3" />
      <path d="M91 42 L95 26 L79 33 Z" fill="#FF8FA3" />
      {/* head */}
      <ellipse cx="60" cy="60" rx="43" ry="35" fill="#DFFBF0" stroke="#0C2432" strokeWidth="3.5" />
      {/* forehead stripes */}
      <path d="M52 32 L52 40 M60 30 L60 39 M68 32 L68 40" stroke="#0C2432" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
      {/* happy closed eyes */}
      <path d="M36 60 Q43 52 50 60" fill="none" stroke="#0C2432" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M70 60 Q77 52 84 60" fill="none" stroke="#0C2432" strokeWidth="3.5" strokeLinecap="round" />
      {/* nose + mouth */}
      <path d="M55 68 L65 68 L60 75 Z" fill="#FF5A7A" stroke="#0C2432" strokeWidth="2" strokeLinejoin="round" />
      <path d="M60 75 Q60 81 53 82 M60 75 Q60 81 67 82" fill="none" stroke="#0C2432" strokeWidth="2.5" strokeLinecap="round" />
      {/* cheeks */}
      <ellipse cx="31" cy="71" rx="7.5" ry="4.5" fill="#FF8FA3" opacity="0.75" />
      <ellipse cx="89" cy="71" rx="7.5" ry="4.5" fill="#FF8FA3" opacity="0.75" />
      {/* whiskers */}
      <path d="M14 66 L32 69 M16 78 L33 75 M106 66 L88 69 M104 78 L87 75" stroke="#0C2432" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}
