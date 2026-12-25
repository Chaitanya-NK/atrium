import { useFormatter, useTranslations } from 'next-intl';
import { DataList } from '@kineticui/ui';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { PersonProfile } from '../schemas/people.schema';
import { ProfileSectionCard } from './profile-section-card';

/** The HR facts: ID, department, office, join date. */
export function WorkDetailsCard({ person }: { person: PersonProfile }) {
  const t = useTranslations('people.profile');
  const tc = useTranslations('people.card');
  const format = useFormatter();
  const rows = [
    { label: t('empCode'), value: person.empCode, mono: true },
    { label: t('department'), value: person.department, mono: false },
    { label: t('location'), value: person.location, mono: false },
    {
      label: t('joined'),
      value: format.dateTime(parseDateOnly(person.joinDate), {
        dateStyle: 'medium',
        timeZone: DATE_ONLY_TIME_ZONE,
      }),
      mono: false,
    },
  ];

  return (
    <ProfileSectionCard title={tc('workDetails')}>
      <DataList
        divided={false}
        labelWidth={110}
        items={rows.map((row) => ({
          label: row.label,
          value: row.mono ? <span className="font-mono text-xs">{row.value}</span> : row.value,
        }))}
      />
    </ProfileSectionCard>
  );
}
