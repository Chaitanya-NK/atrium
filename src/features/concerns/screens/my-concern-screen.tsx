'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton } from '@kineticui/ui';
import { ShieldIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { CaseView } from '../components/case-view';
import { useCase } from '../hooks/use-concerns';

/** One of the person's own named reports. */
export function MyConcernScreen({ id }: { id: string }) {
  const t = useTranslations('concerns.case');
  const ref = { id, code: null };
  const query = useCase(ref);
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-7 py-6">
      {query.isPending ? (
        <Skeleton className="h-[480px] rounded-2xl" />
      ) : query.data?.found ? (
        <CaseView concern={query.data.concern} caseRef={ref} />
      ) : (
        <EmptyState
          icon={<ShieldIcon />}
          title={t('notFound')}
          description={t('notFoundHint')}
          actions={
            <Button asChild variant="outline">
              <Link href={ROUTES.concerns}>{t('back')}</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
