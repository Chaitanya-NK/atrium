'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  SegmentedControl,
  Select,
  Skeleton,
  Textarea,
  toast,
} from '@kineticui/ui';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  EyeOffIcon,
  PaperclipIcon,
  SendIcon,
  ShieldIcon,
} from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import {
  CLOSING_NOTE_MAX,
  CLOSING_NOTE_MIN,
  CONCERN_OUTCOMES,
  HANDLER_STATUSES,
  KIND_GROUP,
  MESSAGE_MAX,
  type ConcernOutcome,
} from '../constants/concerns.constants';
import {
  openHandlerFile,
  useCloseCase,
  useHandlerCase,
  useHandlerReply,
  useUpdateCase,
} from '../hooks/use-concerns';
import type { ConcernFile, HandlerCase } from '../schemas/concerns.schema';

const NOBODY = 'nobody';
type Thread = 'reporter' | 'notes';

export function HandlerCaseScreen({ id }: { id: string }) {
  const t = useTranslations('concerns.handle');
  const query = useHandlerCase(id);
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <Link
        href={ROUTES.concernsManage}
        className="text-subtle flex items-center gap-1.5 self-start text-sm hover:underline"
      >
        <ArrowLeftIcon size={14} aria-hidden /> {t('back')}
      </Link>
      {query.isPending ? (
        <Skeleton className="h-[520px] rounded-2xl" />
      ) : query.data ? (
        <CaseBody concern={query.data} />
      ) : (
        <EmptyState icon={<ShieldIcon />} title={t('notFound')} description={t('notFoundHint')} />
      )}
    </div>
  );
}

function CaseBody({ concern }: { concern: HandlerCase }) {
  const t = useTranslations('concerns.handle');
  const tc = useTranslations('concerns');
  const format = useFormatter();
  const update = useUpdateCase();
  const reply = useHandlerReply();
  const close = useCloseCase();
  const [thread, setThread] = useState<Thread>('reporter');
  const [body, setBody] = useState('');
  const [outcome, setOutcome] = useState<ConcernOutcome>('upheld');
  const [note, setNote] = useState('');
  const closed = concern.status === 'closed';
  const at = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: APP_TIME_ZONE,
    });
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const errorOf = (code: string) => {
    const key = `errors.${code}` as 'errors.failed';
    return tc.has(key) ? tc(key) : tc('errors.failed');
  };
  const run = async (work: Promise<{ ok: boolean; code?: string }>, done: string) => {
    const result = await work;
    if (result.ok) toast.success(done);
    else toast.error(errorOf(result.code ?? 'failed'));
    return result.ok;
  };
  const files = (list: readonly ConcernFile[]) =>
    list.length > 0 ? (
      <span className="flex flex-wrap gap-2">
        {list.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={async () => {
              if (!(await openHandlerFile(f.id))) toast.error(tc('case.fileFailed'));
            }}
            className="text-accent flex items-center gap-1.5 text-xs hover:underline"
          >
            <PaperclipIcon size={12} aria-hidden /> {f.name}
          </button>
        ))}
      </span>
    ) : null;
  const shown = concern.messages.filter((m) => (thread === 'notes' ? m.internal : !m.internal));
  const group = tc(`groups.${KIND_GROUP[concern.kind]}`);

  return (
    <>
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display font-mono text-3xl font-semibold tracking-tight">
            {concern.ref}
          </h1>
          <p className="text-muted mt-1 flex flex-wrap items-center gap-x-2">
            <span>{tc(`kinds.${concern.kind}`)}</span>·
            {concern.anonymous ? (
              <span className="text-info flex items-center gap-1">
                <EyeOffIcon size={14} aria-hidden /> {t('anonymous')}
              </span>
            ) : (
              <span>{t('from', { name: concern.reporter ?? '' })}</span>
            )}
            ·<span>{t('received', { day: at(concern.receivedAt) })}</span>
          </p>
        </div>
        {concern.late ? (
          <Badge variant="warning">
            <AlertTriangleIcon size={12} aria-hidden /> {t('late')}
          </Badge>
        ) : null}
        {concern.escalatedAt ? <Badge variant="info">{t('escalated')}</Badge> : null}
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4">
          <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
            <h2 className="text-subtle font-mono text-[10px] tracking-widest uppercase">
              {t('report')}
            </h2>
            <p className="text-sm leading-relaxed whitespace-pre-line">{concern.body}</p>
            <p className="text-subtle text-xs">
              {[
                concern.happenedOn ? day(concern.happenedOn) : null,
                concern.place || null,
                concern.people ? tc('case.people', { people: concern.people }) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {files(concern.files)}
          </section>

          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <SegmentedControl
              aria-label={t('thread')}
              defaultValue="reporter"
              value={thread}
              onValueChange={(v) => setThread(v as Thread)}
              options={[
                { value: 'reporter', label: t('withReporter') },
                { value: 'notes', label: t('notes') },
              ]}
              className="self-start whitespace-nowrap"
            />
            {shown.length === 0 ? (
              <p className="text-subtle text-sm">
                {thread === 'notes' ? t('noNotes') : t('noMessages')}
              </p>
            ) : (
              <ol className="flex flex-col gap-3">
                {shown.map((m) => (
                  <li
                    key={m.id}
                    className={cn(
                      'flex max-w-[82%] flex-col gap-1.5 rounded-xl border px-4 py-3',
                      m.internal
                        ? 'border-warning/30 bg-warning/5 self-start'
                        : m.fromReporter
                          ? 'border-border bg-surface-raised self-start'
                          : 'border-accent/30 bg-accent-soft/40 self-end',
                    )}
                  >
                    <span className="text-subtle text-xs">
                      {m.fromReporter ? t('reporter') : (m.author ?? group)} · {at(m.at)}
                    </span>
                    <span className="text-sm leading-relaxed whitespace-pre-line">{m.body}</span>
                    {files(m.files)}
                  </li>
                ))}
              </ol>
            )}
            <p className="text-subtle text-xs">
              {thread === 'notes' ? t('notesHint') : t('reporterHint', { group })}
            </p>
            {!closed ? (
              <div className="border-border flex flex-col gap-2 border-t pt-3">
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={MESSAGE_MAX}
                  rows={3}
                  aria-label={thread === 'notes' ? t('writeNote') : t('writeReporter')}
                  placeholder={thread === 'notes' ? t('writeNote') : t('writeReporter')}
                />
                <Button
                  size="sm"
                  className="self-end"
                  disabled={body.trim() === '' || reply.isPending}
                  onClick={async () => {
                    const ok = await run(
                      reply.mutateAsync({ id: concern.id, body, internal: thread === 'notes' }),
                      thread === 'notes' ? t('noteAdded') : t('sent'),
                    );
                    if (ok) setBody('');
                  }}
                >
                  <SendIcon size={13} aria-hidden />{' '}
                  {thread === 'notes' ? t('addNote') : t('sendReporter')}
                </Button>
              </div>
            ) : null}
          </section>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-5">
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <Field label={t('status')}>
              <Select
                aria-label={t('status')}
                value={concern.status === 'new' || closed ? '' : concern.status}
                placeholder={tc(`status.${concern.status}`)}
                disabled={closed || update.isPending}
                onValueChange={(v) =>
                  void run(
                    update.mutateAsync({
                      id: concern.id,
                      status: v as (typeof HANDLER_STATUSES)[number],
                    }),
                    t('updated'),
                  )
                }
                options={HANDLER_STATUSES.map((s) => ({ value: s, label: tc(`status.${s}`) }))}
              />
            </Field>
            <Field label={t('handler')} hint={t('handlerHint', { group })}>
              <Select
                aria-label={t('handler')}
                value={concern.handlerId ?? NOBODY}
                disabled={closed || update.isPending}
                onValueChange={(v) =>
                  void run(
                    update.mutateAsync({ id: concern.id, handlerId: v === NOBODY ? null : v }),
                    t('updated'),
                  )
                }
                options={[
                  { value: NOBODY, label: t('nobody') },
                  ...concern.handlers.map((h) => ({ value: h.id, label: h.name })),
                ]}
              />
            </Field>
            <div className="flex flex-col gap-1.5 text-sm">
              {concern.acknowledgedAt ? (
                <span className="flex items-center gap-2">
                  <CheckCircleIcon size={14} aria-hidden />
                  {t('acknowledged', {
                    day: at(concern.acknowledgedAt),
                    due: day(concern.acknowledgeBy),
                  })}
                </span>
              ) : (
                <span
                  className={cn(
                    'flex items-center gap-2',
                    concern.late ? 'text-danger' : 'text-warning',
                  )}
                >
                  <ClockIcon size={14} aria-hidden />{' '}
                  {t('ackBy', { day: day(concern.acknowledgeBy) })}
                </span>
              )}
              {!closed ? (
                <span
                  className={cn(
                    'flex items-center gap-2',
                    concern.late && concern.acknowledgedAt ? 'text-danger' : 'text-muted',
                  )}
                >
                  <ClockIcon size={14} aria-hidden />{' '}
                  {t('outcomeBy', { day: day(concern.outcomeBy) })}
                </span>
              ) : null}
              <span className="text-subtle text-xs">
                {concern.escalatedAt ? t('escalatedHint') : t('escalateHint')}
              </span>
            </div>
          </section>

          {closed ? (
            <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
              <h2 className="flex items-center gap-2 text-sm font-medium">
                <CheckCircleIcon size={16} aria-hidden />
                {tc('case.closed', { outcome: tc(`outcomes.${concern.outcome ?? 'upheld'}`) })}
              </h2>
              <p className="text-muted text-sm whitespace-pre-line">{concern.closingNote}</p>
            </section>
          ) : (
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-display text-base font-semibold">{t('closeTitle')}</h2>
              <Field label={t('outcome')}>
                <Select
                  aria-label={t('outcome')}
                  value={outcome}
                  onValueChange={(v) => setOutcome(v as ConcernOutcome)}
                  options={CONCERN_OUTCOMES.map((o) => ({ value: o, label: tc(`outcomes.${o}`) }))}
                />
              </Field>
              <Field
                label={t('tellReporter')}
                hint={concern.anonymous ? t('tellAnonymous') : t('tellNamed')}
              >
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={4}
                  maxLength={CLOSING_NOTE_MAX}
                  aria-label={t('tellReporter')}
                />
              </Field>
              <ConfirmDialog
                trigger={
                  <Button
                    variant="outline"
                    disabled={note.trim().length < CLOSING_NOTE_MIN || close.isPending}
                  >
                    <CheckIcon size={14} aria-hidden /> {t('close')}
                  </Button>
                }
                title={t('closeConfirm', { ref: concern.ref })}
                description={t('closeConfirmBody')}
                confirmLabel={t('close')}
                cancelLabel={t('keepOpen')}
                onConfirm={() =>
                  void run(close.mutateAsync({ id: concern.id, outcome, note }), t('closedToast'))
                }
              />
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
