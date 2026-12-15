'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { EmptyState, SkeletonProfile } from '@kineticui/ui';
import { ChevronLeftIcon, UserIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { MarkdownSection } from '../components/markdown-section';
import { PersonLink } from '../components/person-link';
import { ProfileHeader } from '../components/profile-header';
import { ProfileHistoryDialog } from '../components/profile-history-dialog';
import { SkillsCard } from '../components/skills-card';
import { useProfileDetails } from '../hooks/use-my-profile';
import { useProfile } from '../hooks/use-profile';
import { ProfileHeaderEditor } from '../components/profile-header-editor';
import { ProfileSection } from '../enums/profile.enums';

interface ProfileScreenProps {
  employeeId: string;
}

export function ProfileScreen({ employeeId }: ProfileScreenProps) {
  const t = useTranslations('people.profile');
  const tc = useTranslations('people.card');
  const format = useFormatter();
  const now = useNow();
  const profile = useProfile(employeeId);
  const details = useProfileDetails(employeeId);
  const [historyOpen, setHistoryOpen] = useState(false);

  if (profile.isPending || details.isPending) {
    return (
      <div className="p-8">
        <SkeletonProfile />
      </div>
    );
  }

  if (profile.isError || details.isError || !details.data) {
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
  const info = details.data;
  const empty = info.isMe ? 'emptyMine' : 'empty';
  const joined = format.dateTime(parseDateOnly(person.joinDate), {
    dateStyle: 'medium',
    timeZone: DATE_ONLY_TIME_ZONE,
  });

  const workDetails = [
    { label: t('empCode'), value: person.empCode },
    { label: t('department'), value: person.department },
    { label: t('location'), value: person.location },
    { label: t('joined'), value: joined },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-7 py-6">
      <Link
        href={ROUTES.people}
        className="text-muted hover:text-foreground flex items-center gap-1 self-start text-sm"
      >
        <ChevronLeftIcon size={15} /> {t('back')}
      </Link>

      <ProfileHeader
        employeeId={employeeId}
        name={person.name}
        title={person.title}
        email={person.email}
        department={person.department}
        location={person.location}
        details={info}
        actions={info.isMe ? <ProfileHeaderEditor employeeId={employeeId} details={info} /> : null}
      />

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <MarkdownSection
            title={tc('sections.responsibilities')}
            markdown={info.responsibilitiesMd}
            emptyText={tc(`${empty}.responsibilities`)}
            editor={
              info.isMe ? { employeeId, section: ProfileSection.Responsibilities } : undefined
            }
          />
          <MarkdownSection
            title={tc('sections.projects')}
            markdown={info.projectsMd}
            emptyText={tc(`${empty}.projects`)}
            editor={info.isMe ? { employeeId, section: ProfileSection.Projects } : undefined}
          />
          <MarkdownSection
            title={tc('sections.about')}
            markdown={info.aboutMd}
            emptyText={tc(`${empty}.about`)}
            editor={info.isMe ? { employeeId, section: ProfileSection.About } : undefined}
          />
          <SkillsCard
            skills={info.skills}
            emptyText={tc(`${empty}.skills`)}
            editor={info.isMe ? { employeeId } : undefined}
          />
        </div>

        <aside className="flex flex-col gap-6">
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

          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4">
            <h2 className="text-subtle px-2 text-xs">{tc('workDetails')}</h2>
            <dl className="flex flex-col gap-3 px-2">
              {workDetails.map((item) => (
                <div key={item.label}>
                  <dt className="text-subtle text-xs">{item.label}</dt>
                  <dd className="text-sm">{item.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>

      <footer className="text-subtle flex items-center gap-2 text-xs">
        <span>
          {info.updatedAt
            ? tc('lastUpdated', { when: format.relativeTime(new Date(info.updatedAt), now) })
            : tc('neverUpdated')}
        </span>
        <span aria-hidden>·</span>
        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="text-accent hover:underline"
        >
          {tc('viewHistory')}
        </button>
      </footer>

      <ProfileHistoryDialog
        employeeId={employeeId}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
      />
    </div>
  );
}
