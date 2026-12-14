import { useTranslations } from 'next-intl';
import { CALENDAR_COLORS } from '../constants/holidays.constants';
import { CalendarEntryKind, CalendarLeaveStatus } from '../enums/calendar.enums';

const LEGEND = [
  { key: 'holiday', color: CALENDAR_COLORS[CalendarEntryKind.Holiday] },
  { key: 'approved', color: CALENDAR_COLORS[CalendarLeaveStatus.Approved] },
  { key: 'pending', color: CALENDAR_COLORS[CalendarLeaveStatus.Pending] },
] as const;

export function CalendarLegend() {
  const t = useTranslations('holidays.legend');
  return (
    <ul className="text-muted flex flex-wrap gap-4 text-xs">
      {LEGEND.map((item) => (
        <li key={item.key} className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: item.color }} />
          {t(item.key)}
        </li>
      ))}
    </ul>
  );
}
