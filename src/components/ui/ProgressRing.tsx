import React, { useId } from 'react';

interface ProgressRingProps {
  progress: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  progressColor?: string;
  gradientMidColor?: string;
  gradientEndColor?: string;
  showOrbitRing?: boolean;
  children?: React.ReactNode;
}

export function ProgressRing({
  progress,
  size = 120,
  strokeWidth = 8,
  trackColor = 'currentColor',
  progressColor = '#6645D8',
  gradientMidColor = '#9B7CF2',
  gradientEndColor = '#E6B8D9',
  showOrbitRing = false,
  children,
}: ProgressRingProps) {
  const gradId = useId();
  const clamped = Math.min(1, Math.max(0, progress));
  const inset = showOrbitRing ? 14 : 0;
  const radius = (size - strokeWidth) / 2 - inset;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped);
  const center = size / 2;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={progressColor} />
            <stop offset="55%" stopColor={gradientMidColor} />
            <stop offset="100%" stopColor={gradientEndColor} />
          </linearGradient>
        </defs>

        {showOrbitRing && (
          <circle
            cx={center}
            cy={center}
            r={center - 3}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 6"
            className="text-[#D4C3F0]/80 dark:text-[#4E3E78]"
          />
        )}

        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
          className="text-[#EDE4FA] dark:text-[#2D2445]"
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 520ms cubic-bezier(0.16, 1, 0.3, 1)',
            filter: clamped > 0 ? 'drop-shadow(0 0 8px rgba(118, 88, 217, 0.28))' : undefined,
          }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          {children}
        </div>
      )}
    </div>
  );
}
