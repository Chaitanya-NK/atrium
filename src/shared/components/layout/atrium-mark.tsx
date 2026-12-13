interface AtriumMarkProps {
  size?: number;
  className?: string;
}

export function AtriumMark({ size = 36, className }: AtriumMarkProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={className}>
      <rect width="64" height="64" rx="16" className="fill-accent" />
      <path
        d="M17 50 V30 a15 15 0 0 1 30 0 V50"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
        className="stroke-accent-foreground"
      />
      <circle cx="32" cy="35" r="5" className="fill-accent-foreground" />
      <rect x="28" y="42" width="8" height="8" rx="3" className="fill-accent-foreground" />
    </svg>
  );
}
