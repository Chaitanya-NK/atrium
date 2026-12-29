'use client';

import { useFormatter } from 'next-intl';
import { Button, Popover, PopoverContent, PopoverTrigger, TimePicker } from '@kineticui/ui';
import { ClockIcon } from '@kineticui/icons';
import { usePreferences } from '@/shared/components/preferences/user-preferences';

interface TimeFieldProps {
  /** 'HH:MM', 24-hour. */
  value: string;
  onChange: (value: string) => void;
  'aria-label': string;
  invalid?: boolean;
}

const toValue = (hhmm: string) => {
  const [hours = 0, minutes = 0] = hhmm.split(':').map(Number);
  return { hours, minutes };
};
const pad = (n: number) => String(n).padStart(2, '0');

/** A time of day: a button showing it, opening Kinetic's TimePicker wheels. */
export function TimeField({ value, onChange, invalid, ...rest }: TimeFieldProps) {
  const format = useFormatter();
  const { clock24h } = usePreferences().preferences;
  const { hours, minutes } = toValue(value);
  // Any fixed date works: only the clock part is shown.
  const shown = format.dateTime(new Date(2000, 0, 1, hours, minutes), {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`${rest['aria-label']}: ${shown}`}
          aria-invalid={invalid || undefined}
          className="w-full justify-start gap-2 font-normal tabular-nums"
        >
          <ClockIcon size={15} aria-hidden className="text-subtle" />
          {shown}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <TimePicker
          hour12={!clock24h}
          // Every minute: a recorded 9:56 must be pickable as it is.
          minuteStep={1}
          value={{ hours, minutes }}
          onValueChange={(next) => onChange(`${pad(next.hours)}:${pad(next.minutes)}`)}
        />
      </PopoverContent>
    </Popover>
  );
}
