import { useTranslations } from 'next-intl';
import type { Person } from '../schemas/people.schema';
import Link from 'next/link';
import { ROUTES } from '@/shared/constants/routes';
import { PersonAvatar } from './person-avatar';

interface PersonCardProps {
  person: Person;
}

export function PersonCard({ person }: PersonCardProps) {
  const t = useTranslations('people.directory');
  return (
    <Link
      href={ROUTES.person(person.id)}
      className="focus-visible:outline-accent [&>article]:hover:border-border-strong block rounded-2xl transition-colors focus-visible:outline-2"
    >
      <article className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
        <div className="flex items-center gap-3">
          <PersonAvatar id={person.id} name={person.name} />
          <div className="min-w-0">
            <h3 className="truncate font-medium">{person.name}</h3>
            <p className="text-muted truncate text-sm">{person.title}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="text-subtle">{t('department')}</dt>
            <dd className="mt-0.5">{person.department}</dd>
          </div>
          <div>
            <dt className="text-subtle">{t('location')}</dt>
            <dd className="mt-0.5">{person.location}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-subtle">{t('manager')}</dt>
            <dd className="mt-0.5">{person.managerName ?? t('noManager')}</dd>
          </div>
        </dl>
      </article>
    </Link>
  );
}
