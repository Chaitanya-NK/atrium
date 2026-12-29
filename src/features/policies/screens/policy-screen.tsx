'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge, Button, EmptyState, Skeleton } from '@kineticui/ui';
import { ChevronLeftIcon, FileTextIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { ConfirmCard } from '../components/confirm-card';
import { POLICIES_ENDPOINTS } from '../constants/policies.constants';
import { usePolicy } from '../hooks/use-policies';
import { usePolicyDates } from '../hooks/use-policy-dates';

/** One policy: the PDF itself, confirming it, what changed, and older versions. */
export function PolicyScreen({ policyId }: { policyId: string }) {
  const t = useTranslations('policies.page');
  const tc = useTranslations('policies.categories');
  const dates = usePolicyDates();
  const detail = usePolicy(policyId);

  const back = (
    <Link
      href={ROUTES.policies}
      className="text-muted hover:text-foreground flex items-center gap-1 self-start text-sm"
    >
      <ChevronLeftIcon size={14} aria-hidden /> {t('back')}
    </Link>
  );

  if (detail.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <Skeleton className="h-[720px] rounded-2xl" />
      </div>
    );
  }
  if (detail.isError) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
        {back}
        <EmptyState
          icon={<FileTextIcon />}
          title={t('missingTitle')}
          description={t('missingBody')}
        />
      </div>
    );
  }

  const { policy, versions } = detail.data;
  const current = versions[0];
  const fileUrl = POLICIES_ENDPOINTS.file(policy.versionId);
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      {back}
      <header className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="font-display flex items-center gap-3 text-3xl font-semibold tracking-tight">
            {policy.title}
            {policy.retired ? <Badge variant="outline">{t('retired')}</Badge> : null}
          </h1>
          <p className="text-muted mt-1">
            {[
              t('version', { version: policy.version }),
              current?.publishedBy
                ? t('updatedBy', { date: dates.at(policy.publishedAt), name: current.publishedBy })
                : t('updated', { date: dates.at(policy.publishedAt) }),
              tc(policy.category),
            ].join(' · ')}
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href={`${fileUrl}?download=1`}>{t('download')}</a>
        </Button>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="border-border bg-surface overflow-hidden rounded-2xl border">
          <div className="border-border flex items-center gap-3 border-b px-4 py-2.5">
            <span className="text-subtle flex-1 truncate font-mono text-xs">
              {current?.fileName}
            </span>
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="text-muted text-xs hover:underline"
            >
              {t('openTab')}
            </a>
          </div>
          <iframe
            title={t('viewer', { title: policy.title })}
            src={fileUrl}
            className="bg-surface-raised block h-[78vh] min-h-[560px] w-full"
          />
        </section>

        <aside className="flex flex-col gap-4">
          <ConfirmCard policy={policy} />
          {current?.changes ? (
            <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
              <h2 className="font-medium">{t('changed', { version: current.version })}</h2>
              <p className="text-muted text-sm leading-relaxed whitespace-pre-line">
                {current.changes}
              </p>
            </section>
          ) : null}
          <section className="border-border bg-surface flex flex-col rounded-2xl border p-5">
            <h2 className="pb-2 font-medium">{t('versions')}</h2>
            <ul>
              {versions.map((v, i) => (
                <li
                  key={v.id}
                  className="border-border flex items-center gap-3 border-t py-2.5 text-sm"
                >
                  <span className="w-7 font-mono">v{v.version}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span>{dates.at(v.publishedAt)}</span>
                    <span className="text-subtle truncate text-xs">
                      {i === 0
                        ? t('current')
                        : v.ackedAt
                          ? t('youConfirmed', { date: dates.at(v.ackedAt) })
                          : t('older')}
                    </span>
                  </span>
                  <a
                    href={POLICIES_ENDPOINTS.file(v.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent text-xs hover:underline"
                  >
                    {t('open')}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
