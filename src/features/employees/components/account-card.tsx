import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { DataList } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { EmployeeStage } from '../enums/employees.enums';
import type { EmployeeDetail } from '../schemas/employees.schema';

/** How this person signs in. Read-only here: roles change on Roles & access. */
export function AccountCard({ person, now }: { person: EmployeeDetail; now: Date }) {
  const t = useTranslations('employees.admin.account');
  const tRoles = useTranslations('access.roles');
  const format = useFormatter();

  const methods = [
    ...(person.hasPassword ? [t('password')] : []),
    ...(person.hasGoogle ? [t('google')] : []),
  ];
  const rows = [
    {
      label: t('signIn'),
      value:
        person.stage === EmployeeStage.Exited
          ? t('switchedOff')
          : methods.length
            ? methods.join(' · ')
            : t('notSetUp'),
    },
    {
      label: t('lastSignedIn'),
      value: person.lastLoginAt
        ? format.relativeTime(new Date(person.lastLoginAt), now)
        : t('never'),
    },
    { label: t('email'), value: person.email },
  ];

  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <h2 className="text-sm font-semibold">{t('title')}</h2>
      <DataList
        orientation="vertical"
        divided={false}
        items={rows.map((row) => ({
          label: <span className="text-xs">{row.label}</span>,
          value: <span className="break-all">{row.value}</span>,
        }))}
      />
      <div className="flex flex-col gap-2">
        <span className="text-subtle text-xs">{t('roles')}</span>
        <div className="flex flex-wrap gap-1.5">
          {person.roles.map((role) => (
            <span
              key={role}
              className="border-border bg-surface-raised rounded-full border px-2.5 py-0.5 text-xs"
            >
              {tRoles(role)}
            </span>
          ))}
        </div>
        <Link href={ROUTES.roles} className="text-accent w-fit text-xs hover:underline">
          {t('rolesLink')}
        </Link>
      </div>
    </section>
  );
}
