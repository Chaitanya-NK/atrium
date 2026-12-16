import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { PersonAvatar } from '@/features/people';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import type { EmployeeDetail } from '../schemas/employees.schema';

/** Who reports to this person. Each name opens their own HR page. */
export function DirectReportsCard({ person }: { person: EmployeeDetail }) {
  const t = useTranslations('employees.admin.reports');
  const reports = person.directReports;

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        {t('title')}
        <span className="bg-surface-raised text-subtle rounded-full px-1.5 text-[11px] tabular-nums">
          {reports.length}
        </span>
      </h2>
      {reports.length === 0 ? (
        <p className="text-muted text-sm">{t('none', { name: firstName(person.name) })}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {reports.map((report) => (
            <li key={report.id}>
              <Link
                href={ROUTES.employee(report.id)}
                className="hover:bg-surface-raised -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm"
              >
                <PersonAvatar id={report.id} name={report.name} size="sm" />
                {report.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
