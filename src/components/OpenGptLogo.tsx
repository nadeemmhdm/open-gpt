import React from 'react';

interface OpenGptLogoProps {
  size?: number;
  active?: boolean;
  showWordmark?: boolean;
  className?: string;
}

export const OpenGptLogo: React.FC<OpenGptLogoProps> = ({
  size = 36,
  active = false,
  showWordmark = false,
  className = '',
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        {/* Subtle rotating halo while AI is generating */}
        {active && (
          <span
            aria-hidden="true"
            className="absolute -inset-1 rounded-[32%] animate-spin-slow opacity-70"
            style={{
              background:
                'conic-gradient(from 0deg, var(--accent), transparent 40%, var(--accent-hover) 70%, transparent 100%)',
              filter: 'blur(3px)',
            }}
          />
        )}
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          role="img"
          aria-label="Open GPT logo"
          className={`relative z-10 drop-shadow-sm ${active ? 'animate-logo-breathe' : ''}`}
        >
          <defs>
            <linearGradient id="opengpt-mark-grad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0E7C7B" />
              <stop offset="100%" stopColor="#14B8A6" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="18" fill="url(#opengpt-mark-grad)" />
          <circle
            cx="32"
            cy="32"
            r="19"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeOpacity="0.88"
            strokeDasharray={active ? '20 8' : undefined}
          />
          <path
            d="M32 13C34.8 23.6 40.4 29.2 51 32C40.4 34.8 34.8 40.4 32 51C29.2 40.4 23.6 34.8 13 32C23.6 29.2 29.2 23.6 32 13Z"
            fill="#FFFFFF"
          />
          <circle cx="32" cy="32" r="4.2" fill="#0E7C7B" />
        </svg>
      </span>
      {showWordmark && (
        <span className="font-display font-bold tracking-tight text-lg leading-none text-[var(--text-primary)]">
          Open<span className="text-[var(--accent)]">GPT</span>
        </span>
      )}
    </span>
  );
};
