import { useId } from 'react';

const RING_STROKE = '#6366f1';
const CORE_STROKE = '#2563eb';
const CORE_FILL = '#2563eb';
const DOT_A = '#93c5fd';
const DOT_B = '#38bdf8';
const DOT_C = '#a5b4fc';

/** Vector mark only — transparent, no wordmark (replaces raster logo). */
function NepatronixMark({ className }) {
  const uid = useId().replace(/:/g, '');
  const glow = `ntx-glow-${uid}`;

  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <filter id={glow} x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur stdDeviation="1.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g className="brand-logo__orbit-ring">
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={RING_STROKE}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray="1 9"
          opacity={0.88}
        />
      </g>
      <g
        fill="none"
        stroke={CORE_STROKE}
        strokeWidth="2.2"
        strokeLinecap="round"
        filter={`url(#${glow})`}
      >
        <ellipse cx="60" cy="60" rx="34" ry="14" />
        <ellipse cx="60" cy="60" rx="34" ry="14" transform="rotate(60 60 60)" />
        <ellipse cx="60" cy="60" rx="34" ry="14" transform="rotate(120 60 60)" />
      </g>
      <circle cx="60" cy="60" r="5.5" fill={CORE_FILL} className="brand-logo__core" />
      <circle cx="60" cy="26" r="3.6" fill={DOT_A} opacity={0.95} />
      <circle cx="89" cy="70" r="3.6" fill={DOT_B} opacity={0.95} />
      <circle cx="31" cy="70" r="3.6" fill={DOT_C} opacity={0.95} />
    </svg>
  );
}

/**
 * NepaTronix brand — orbit mark + optional HR badge (header); login shows HR badge only.
 */
export default function BrandLogo({ variant = 'header' }) {
  if (variant === 'login') {
    return (
      <div className={`brand-logo brand-logo--${variant}`}>
        <span className="brand-logo__badge" aria-hidden>
          HR
        </span>
      </div>
    );
  }

  return (
    <div className={`brand-logo brand-logo--${variant}`}>
      <NepatronixMark className="brand-logo__mark" />
      {variant === 'header' ? (
        <span className="brand-logo__badge" aria-hidden>
          HR
        </span>
      ) : null}
    </div>
  );
}
