'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Avatar, EmptyState, PageHeader, SkeletonProfile } from '@kineticui/ui';
import { UserIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { PersonLink } from '../components/person-link';
import { ProfileAboutCard } from '../components/profile-about';
import { useProfile } from '../hooks/use-profile';

interface ProfileScreenProps {
  employeeId: string;
}

export function ProfileScreen({ employeeId }: ProfileScreenProps) {
  const t = useTranslations('people.profile');
  const format = useFormatter();
  const profile = useProfile(employeeId);

  if (profile.isPending) {
    return (
      <div className="p-8">
        <SkeletonProfile />
      </div>
    );
  }

  if (profile.isError) {
    return (
      <div className="p-8">
        <EmptyState
          icon={<UserIcon />}
          title={t('notFoundTitle')}
          description={t('notFoundDescription')}
        />
      </div>
    );
  }

  const person = profile.data;
  const joined = format.dateTime(parseDateOnly(person.joinDate), {
    dateStyle: 'medium',
    timeZone: DATE_ONLY_TIME_ZONE,
  });

  const details = [
    { label: t('email'), value: person.email },
    { label: t('empCode'), value: person.empCode },
    { label: t('department'), value: person.department },
    { label: t('location'), value: person.location },
    { label: t('joined'), value: joined },
  ];

  return (
    <div className="flex flex-col gap-6 p-8">
      <PageHeader
        breadcrumbs={[{ label: t('back'), href: ROUTES.people }, { label: person.name }]}
        icon={<Avatar alt={person.name} color={avatarColor(employeeId)} />}
        title={person.name}
        description={person.title}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <ProfileAboutCard employeeId={employeeId} />

          <section className="border-border bg-surface rounded-2xl border p-6">
            <dl className="grid gap-5 sm:grid-cols-2">
              {details.map((item) => (
                <div key={item.label}>
                  <dt className="text-subtle text-xs">{item.label}</dt>
                  <dd className="mt-1 text-sm">{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-4">
            <h2 className="text-subtle px-2 text-xs">{t('manager')}</h2>
            {person.manager ? (
              <PersonLink person={person.manager} />
            ) : (
              <p className="text-muted px-2 text-sm">{t('noManager')}</p>
            )}
          </section>

          <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-4">
            <h2 className="text-subtle px-2 text-xs">
              {t('reports')} · {person.reports.length}
            </h2>
            {person.reports.length > 0 ? (
              <ul>
                {person.reports.map((report) => (
                  <li key={report.id}>
                    <PersonLink person={report} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted px-2 text-sm">{t('noReports')}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
