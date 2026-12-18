import { addDaysToDateOnly } from '@/shared/utils/date.utils';
import { TodayStatus } from '../enums/org.enums';
import type { TeamMemberRow } from '../schemas/org.schema';

/** Who's away today, and who has leave starting within `days` days (not counting today). */
export function teamStats(members: readonly TeamMemberRow[], today: string, days: number) {
  const until = addDaysToDateOnly(today, days);
  const out = members.filter((m) => m.today.status === TodayStatus.Leave);
  const awaySoon = members.filter(
    (m) => m.nextLeave !== null && m.nextLeave.start > today && m.nextLeave.start <= until,
  );
  return { out, awaySoon };
}
