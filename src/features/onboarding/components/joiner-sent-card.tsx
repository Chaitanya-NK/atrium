'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, Skeleton, toast } from '@kineticui/ui';
import { FileTextIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { ONBOARDING_ENDPOINTS } from '../constants/onboarding.constants';
import { DocumentKind } from '../enums/onboarding.enums';
import { useJoiner, useRevealBank } from '../hooks/use-welcome';

/** On HR's page: what the joiner sent before day 1. */
export function JoinerSentCard({ onboardingId, name }: { onboardingId: string; name: string }) {
  const t = useTranslations('onboarding.sent');
  const tk = useTranslations('onboarding.kit');
  const format = useFormatter();
  const joiner = useJoiner(onboardingId);
  const reveal = useRevealBank();
  const [number, setNumber] = useState<string | null>(null);
  const first = name.split(' ')[0] ?? name;

  if (joiner.isPending) return <Skeleton className="h-64 rounded-2xl" />;
  if (joiner.isError) return null;
  const { details, documents, kit } = joiner.data;

  async function show() {
    const result = await reveal.mutateAsync(onboardingId);
    if (result.ok) setNumber(result.data.number);
    else toast.error(t(`revealErrors.${result.code}`));
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <h2 className="font-medium">{t('title', { name: first })}</h2>

      <Part title={t('personal')}>
        {details.personalSavedAt ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-subtle">{t('address')}</dt>
            <dd className="whitespace-pre-line">{details.address}</dd>
            <dt className="text-subtle">{t('born')}</dt>
            <dd>
              {details.birthDate
                ? format.dateTime(parseDateOnly(details.birthDate), {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    timeZone: DATE_ONLY_TIME_ZONE,
                  })
                : '—'}
            </dd>
            <dt className="text-subtle">{t('phone')}</dt>
            <dd>{details.phone ?? '—'}</dd>
            <dt className="text-subtle">{t('emergency')}</dt>
            <dd>
              {details.emergencyName} ({details.emergencyRelation}) · {details.emergencyPhone}
            </dd>
          </dl>
        ) : (
          <p className="text-warning text-sm">{t('notYet')}</p>
        )}
      </Part>

      <Part title={t('bank')}>
        {details.bankLast4 ? (
          <div className="flex flex-col gap-1 text-sm">
            <span>
              {details.bankHolder} · {details.bankName ?? details.bankIfsc}
            </span>
            <span className="flex items-center gap-2 font-mono">
              {number ?? `•••• ${details.bankLast4}`}
              {details.canRevealBank && !number ? (
                <Button size="sm" variant="ghost" loading={reveal.isPending} onClick={show}>
                  {t('show')}
                </Button>
              ) : null}
            </span>
            <span className="text-subtle text-xs">
              {t('ifsc', { ifsc: details.bankIfsc ?? '' })}
              {details.canRevealBank ? ` · ${t('logged')}` : ''}
            </span>
          </div>
        ) : (
          <p className="text-warning text-sm">{t('notYet')}</p>
        )}
      </Part>

      <Part title={t('documents')}>
        {documents.length === 0 ? (
          <p className="text-warning text-sm">{t('notYet')}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center gap-2">
                <FileTextIcon size={14} aria-hidden className="text-muted shrink-0" />
                <a
                  href={ONBOARDING_ENDPOINTS.document(doc.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 flex-1 truncate hover:underline"
                >
                  {doc.fileName}
                </a>
                <span className="text-subtle shrink-0 text-xs">
                  {t(`kinds.${doc.kind === DocumentKind.IdProof ? 'id_proof' : 'contract'}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Part>

      <Part title={t('kit')}>
        {kit ? (
          <p className="text-sm">
            {[
              kit.laptopName,
              t('size', { size: kit.tshirt.toUpperCase() }),
              tk(`keyboards.${kit.keyboard}`),
              ...kit.extras.map((x) => tk(`extraNames.${x}`)),
            ].join(' · ')}
            {kit.note ? <span className="text-subtle block text-xs">“{kit.note}”</span> : null}
          </p>
        ) : (
          <p className="text-warning text-sm">{t('notYet')}</p>
        )}
      </Part>
    </section>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-border flex flex-col gap-1.5 border-t pt-3 first-of-type:border-t-0 first-of-type:pt-0">
      <h3 className="text-subtle font-mono text-xs tracking-wider uppercase">{title}</h3>
      {children}
    </div>
  );
}
