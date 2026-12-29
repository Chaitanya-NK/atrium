'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Badge, Button, EmptyState, Select, Skeleton, toast } from '@kineticui/ui';
import { AlertTriangleIcon, DownloadIcon, FileTextIcon, PencilIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import { fillLetter, letterDate } from '@/shared/utils/letters';
import { EXITS_ENDPOINTS } from '../constants/exits.constants';
import { LetterKind } from '../enums/exits.enums';
import { useApproveLetter, usePersonExit, useSaveLetter } from '../hooks/use-exits';
import type { Letter, PersonExit as PersonExitData } from '../schemas/exits.schema';
import { ContactEmailField } from './contact-email-field';
import { InterviewPanel } from './interview-panel';
import { LetterEditDialog } from './letter-edit-dialog';
import { LetterPaper } from './letter-paper';

const DEFAULT = 'default';

/** HR's Exit tab: the leaver's two letters, where they go, and approving them. */
export function PersonExit({ employeeId }: { employeeId: string }) {
  const t = useTranslations('exits.person');
  const exit = usePersonExit(employeeId);
  if (exit.isPending) return <Skeleton className="h-[560px] rounded-2xl" />;
  if (exit.isError) {
    return (
      <EmptyState icon={<FileTextIcon />} title={t('errorTitle')} description={t('errorBody')} />
    );
  }
  return <PersonExitBody data={exit.data} />;
}

function PersonExitBody({ data }: { data: PersonExitData }) {
  const t = useTranslations('exits.person');
  const tk = useTranslations('exits.kinds');
  const [kind, setKind] = useState<LetterKind>(LetterKind.Relieving);
  const [editing, setEditing] = useState<Letter | null>(null);
  const approve = useApproveLetter();
  const save = useSaveLetter();
  const { person, letters, signatories, letterhead } = data;
  const first = person.name.split(' ')[0] ?? person.name;
  const letter = letters.find((l) => l.kind === kind) ?? letters[0];
  const today = todayIn(APP_TIME_ZONE);
  const dayCome = person.lastDay <= today;
  const lastDay = letterDate(person.lastDay);
  if (!letter) return null;
  const locked = letter.approvedAt !== null || letter.sentAt !== null;

  async function setApproved(on: boolean) {
    if (!letter) return;
    const result = await approve.mutateAsync({
      employeeId: person.employeeId,
      kind: letter.kind,
      approve: on,
    });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    if (!on) toast.success(t('unapproved'));
    else if (result.data.sendingNow) toast.success(t('approvedNow'));
    else toast.success(t('approved', { date: lastDay }));
  }

  async function setSignatory(id: string) {
    if (!letter) return;
    const result = await save.mutateAsync({
      employeeId: person.employeeId,
      kind: letter.kind,
      heading: letter.custom ? letter.heading : null,
      body: letter.custom ? letter.body : null,
      signatoryId: id === DEFAULT ? null : id,
    });
    if (!result.ok) toast.error(t(`errors.${result.code}`));
  }

  const state = (l: Letter) =>
    l.sentAt
      ? { label: t('state.sent'), variant: 'success' as const }
      : l.approvedAt
        ? { label: t('state.approved'), variant: 'info' as const }
        : { label: t('state.review'), variant: 'warning' as const };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_480px]">
      <div className="flex flex-col gap-5">
        <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
          <div className="flex items-baseline gap-3">
            <h2 className="flex-1 font-medium">{t('letters')}</h2>
            <Link href={ROUTES.letterTemplates} className="text-accent text-sm hover:underline">
              {t('templates')}
            </Link>
          </div>
          <ul className="flex flex-col gap-1.5">
            {letters.map((l) => {
              const s = state(l);
              const on = l.kind === letter.kind;
              return (
                <li key={l.kind}>
                  <button
                    type="button"
                    onClick={() => setKind(l.kind)}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      on ? 'bg-surface-raised ring-border-strong ring-1' : 'hover:bg-surface-raised'
                    }`}
                  >
                    <span className="bg-surface-raised text-muted flex size-9 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-semibold">
                      PDF
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-medium">{tk(l.kind)}</span>
                      <span className="text-subtle truncate text-xs">
                        {l.sentAt
                          ? t('note.sent', { date: letterDate(l.sentAt.slice(0, 10)) })
                          : l.approvedAt
                            ? t('note.approved', { name: l.approvedBy ?? '' })
                            : l.custom
                              ? t('note.custom')
                              : t('note.template')}
                      </span>
                    </span>
                    <Badge variant={s.variant} size="sm">
                      {s.label}
                    </Badge>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="border-border grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">{t('signedBy')}</span>
              <Select
                aria-label={t('signedBy')}
                value={letter.signatory?.id ?? DEFAULT}
                onValueChange={setSignatory}
                disabled={locked || save.isPending}
                options={[
                  ...(letter.signatory ? [] : [{ value: DEFAULT, label: t('nobody') }]),
                  ...signatories.map((s) => ({ value: s.id, label: `${s.name}, ${s.title}` })),
                ]}
              />
            </div>
            <ContactEmailField
              key={person.personalEmail ?? ''}
              employeeId={person.employeeId}
              value={person.personalEmail}
              hint={t('sendsTo')}
            />
          </div>
          {!person.personalEmail ? (
            <p className="text-warning flex items-start gap-2 text-sm">
              <AlertTriangleIcon size={16} className="mt-0.5 shrink-0" aria-hidden />
              {t('noPersonal', { name: first })}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" size="sm" asChild>
              <a href={`${EXITS_ENDPOINTS.letterPdf(person.employeeId, letter.kind)}?download=1`}>
                <DownloadIcon size={14} aria-hidden /> {t('download')}
              </a>
            </Button>
            {letter.sentAt ? null : letter.approvedAt ? (
              <Button
                variant="outline"
                onClick={() => setApproved(false)}
                disabled={approve.isPending}
              >
                {t('unapprove')}
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setEditing(letter)}>
                  <PencilIcon size={14} aria-hidden /> {t('edit')}
                </Button>
                <Button onClick={() => setApproved(true)} disabled={approve.isPending}>
                  {t('approve', { kind: tk(letter.kind) })}
                </Button>
              </>
            )}
          </div>
          <p className="text-subtle text-right text-xs">
            {letter.sentAt
              ? t('hint.sent')
              : dayCome
                ? t('hint.now')
                : t('hint.later', { date: lastDay })}
          </p>
        </section>
        <InterviewPanel employeeId={person.employeeId} firstName={first} />
      </div>

      <section className="border-border bg-surface overflow-hidden rounded-2xl border lg:sticky lg:top-4">
        <div className="border-border flex items-center border-b px-4 py-2.5">
          <span className="text-subtle flex-1 text-xs">
            {t('preview', { kind: tk(letter.kind) })}
          </span>
          <span className="text-subtle font-mono text-xs">A4</span>
        </div>
        <div className="bg-surface-raised p-5">
          <LetterPaper
            letter={fillLetter(letter.heading, letter.body, person)}
            letterhead={letterhead}
            date={lastDay}
            reference={`${person.empCode}/${letter.kind === LetterKind.Relieving ? 'REL' : 'EXP'}`}
            signatory={letter.signatory}
            toWhom={t('toWhom')}
          />
        </div>
      </section>

      <LetterEditDialog
        employeeId={person.employeeId}
        firstName={first}
        letter={editing}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}
