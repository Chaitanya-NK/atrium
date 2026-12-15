import Link from 'next/link';
import { ROUTES } from '@/shared/constants/routes';
import type { PersonSummary } from '../schemas/people.schema';
import { PersonAvatar } from './person-avatar';

interface PersonLinkProps {
  person: PersonSummary;
}

export function PersonLink({ person }: PersonLinkProps) {
  return (
    <Link
      href={ROUTES.person(person.id)}
      className="hover:bg-surface-raised flex items-center gap-3 rounded-xl p-2 transition-colors"
    >
      <PersonAvatar id={person.id} name={person.name} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{person.name}</span>
        <span className="text-muted block truncate text-xs">{person.title}</span>
      </span>
    </Link>
  );
}
