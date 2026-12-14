import type { ReactNode } from 'react';
import { cn } from '@kineticui/core';

interface ComposerToolProps {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}

export function ComposerTool({ icon, label, onClick, pressed, disabled }: ComposerToolProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={cn(
        'flex h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-[13px] transition-colors disabled:opacity-40',
        pressed
          ? 'bg-accent/15 text-accent'
          : 'text-muted hover:bg-surface-raised hover:text-foreground',
      )}
    >
      {icon}
      {label}
    </button>
  );
}
