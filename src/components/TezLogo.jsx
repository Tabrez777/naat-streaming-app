import { useId } from 'react';

/**
 * Coded vector brand emblem for TEZ Music:
 * dark rounded badge containing the crimson-black glowing orb
 * and the stylized ivory "T + Play" monogram.
 */
export const TezLogoMark = ({
  className = 'w-8 h-8',
  title = 'TEZ Music Logo',
  decorative = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipId = `tez-orb-clip-${uid}`;
  const baseGradId = `tez-orb-base-${uid}`;
  const topRightGlowId = `tez-glow-tr-${uid}`;
  const bottomLeftGlowId = `tez-glow-bl-${uid}`;
  const rimGradId = `tez-rim-${uid}`;
  const markShadowId = `tez-mark-shadow-${uid}`;

  return (
    <svg
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? 'true' : undefined}
      aria-label={decorative ? undefined : title}
    >
      {!decorative && title ? <title>{title}</title> : null}
      <defs>
        <clipPath id={clipId}>
          <circle cx="256" cy="256" r="204" />
        </clipPath>

        {/* Deep obsidian orb base */}
        <radialGradient id={baseGradId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#140405" />
          <stop offset="72%" stopColor="#0D0203" />
          <stop offset="100%" stopColor="#260305" />
        </radialGradient>

        {/* Signature upper-right crimson light sweep */}
        <radialGradient id={topRightGlowId} cx="80%" cy="28%" r="54%">
          <stop offset="0%" stopColor="#FF1A1A" stopOpacity="0.95" />
          <stop offset="38%" stopColor="#B80008" stopOpacity="0.72" />
          <stop offset="75%" stopColor="#3B0004" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0A0203" stopOpacity="0" />
        </radialGradient>

        {/* Secondary lower-left crimson glow */}
        <radialGradient id={bottomLeftGlowId} cx="23%" cy="74%" r="50%">
          <stop offset="0%" stopColor="#E6000D" stopOpacity="0.88" />
          <stop offset="42%" stopColor="#8A0006" stopOpacity="0.55" />
          <stop offset="80%" stopColor="#2A0003" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#0A0203" stopOpacity="0" />
        </radialGradient>

        {/* Subtle circular specular rim */}
        <linearGradient id={rimGradId} x1="15%" y1="85%" x2="85%" y2="15%">
          <stop offset="0%" stopColor="#E11D24" stopOpacity="0.5" />
          <stop offset="48%" stopColor="#52080A" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#FF2E2E" stopOpacity="0.6" />
        </linearGradient>

        {/* Soft contrast shadow behind the ivory emblem */}
        <filter id={markShadowId} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.55" />
        </filter>
      </defs>

      {/* Dark rounded badge frame */}
      <rect width="512" height="512" rx="108" fill="#0A0A0A" />

      {/* Subtle outer red ambient halo */}
      <circle cx="256" cy="256" r="212" fill="#990008" opacity="0.16" />

      {/* Glowing crimson-obsidian orb */}
      <g clipPath={`url(#${clipId})`}>
        <circle cx="256" cy="256" r="204" fill={`url(#${baseGradId})`} />
        <circle cx="256" cy="256" r="204" fill={`url(#${topRightGlowId})`} />
        <circle cx="256" cy="256" r="204" fill={`url(#${bottomLeftGlowId})`} />
      </g>

      <circle
        cx="256"
        cy="256"
        r="203"
        fill="none"
        stroke={`url(#${rimGradId})`}
        strokeWidth="3"
      />

      {/* Stylized ivory "T" + open-loop Play triangle */}
      <g fill="#F8F7EC" filter={`url(#${markShadowId})`}>
        {/* Bracketed geometric T */}
        <path
          d="M 164 162
             H 320
             Q 330 162 330 172
             V 206
             Q 330 212 324 212
             H 311
             Q 305 212 305 206
             V 197
             Q 305 188 296 188
             H 258
             V 344
             Q 258 348 254 348
             H 230
             Q 226 348 226 344
             V 188
             H 188
             Q 179 188 179 197
             V 206
             Q 179 212 173 212
             H 160
             Q 154 212 154 206
             V 172
             Q 154 162 164 162 Z"
        />

        {/* Open-loop Play triangle */}
        <path
          d="M 275 231
             Q 275 224 281 228
             L 363 277
             Q 369 281 363 285
             L 281 335
             Q 275 339 275 332
             V 316
             L 330 281
             L 297 261
             V 284
             L 275 297
             Z"
        />
      </g>
    </svg>
  );
};

/**
 * Full TEZ Music coded brand lockup (emblem + wordmark).
 */
const TezLogo = ({
  sizeClass = 'w-8 h-8',
  textClassName = 'text-xl font-extrabold tracking-tight font-sans text-[var(--text-primary)]',
  gapClass = 'gap-2.5',
  showText = true,
  className = '',
}) => (
  <span className={`inline-flex items-center ${gapClass} ${className}`}>
    <TezLogoMark className={`${sizeClass} shrink-0`} decorative={showText} />
    {showText && <span className={textClassName}>TEZ Music</span>}
  </span>
);

export default TezLogo;
