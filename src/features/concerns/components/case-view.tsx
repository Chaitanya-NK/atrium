'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, Textarea, toast } from '@kineticui/ui';
import { CheckCircleIcon, EyeOffIcon, PaperclipIcon, SendIcon } from '@kineticui/icons';
import { cn } from '@kineticui/core';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { KIND_GROUP, MESSAGE_MAX } from '../constants/concerns.constants';
import { openEvidence, useReplyCase } from '../hooks/use-concerns';
import type { CaseRef, ConcernCase, ConcernFile } from '../schemas/concerns.schema';
import { CaseSteps } from './case-steps';
import { EvidencePicker } from './evidence-picker';

interface CaseViewProps {
  concern: ConcernCase;
  caseRef: CaseRef;
  /** The case code, shown in the title for an anonymous case. */
  code?: string | null;
}

/** A case as its reporter sees it: where it stands, the messages, and replying. */
export function CaseView({ concern, caseRef, code }: CaseViewProps) {
  const t = useTranslations('concerns.case');
  const tc = useTranslations('concerns');
  const format = useFormatter();
  const reply = useReplyCase(caseRef);
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const group = tc(`groups.${KIND_GROUP[concern.kind]}`);
  const at = (iso: string) =>
    format.dateTime(new Date(iso), {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: APP_TIME_ZONE,
    });
  const myFiles =
    concern.files.length +
    concern.messages.filter((m) => m.fromReporter).reduce((n, m) => n + m.files.length, 0);

  const open = async (file: ConcernFile) => {
    if (!(await openEvidence(caseRef, file.id))) toast.error(t('fileFailed'));
  };
  const fileList = (list: readonly ConcernFile[]) =>
    list.length > 0 ? (
      <span className="flex flex-wrap gap-2">
        {list.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => void open(f)}
            className="text-accent flex items-center gap-1.5 text-xs underline-offset-2 hover:underline"
          >
            <PaperclipIcon size={12} aria-hidden /> {f.name}
          </button>
        ))}
      </span>
    ) : null;

  const send = async () => {
    const result = await reply.mutateAsync({ body, files });
    if (!result.ok) {
      toast.error(
        tc.has(`errors.${result.code}` as 'errors.failed')
          ? tc(`errors.${result.code}` as 'errors.failed')
          : tc('errors.failed'),
      );
      return;
    }
    setBody('');
    setFiles([]);
    if (result.data.failed.length > 0)
      toast.warning(t('someFilesFailed', { names: result.data.failed.join(', ') }));
    else toast.success(t('sent'));
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {code ? t('titleCode', { code }) : t('title', { kind: tc(`kinds.${concern.kind}`) })}
        </h1>
        <p className="text-muted">
          {t('subtitle', {
            kind: tc(`kinds.${concern.kind}`),
            day: format.dateTime(new Date(concern.receivedAt), {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: APP_TIME_ZONE,
            }),
            group: tc(`readBy.${KIND_GROUP[concern.kind]}`),
          })}
        </p>
      </header>

      {concern.anonymous ? (
        <p className="bg-info-soft text-info flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm">
          <EyeOffIcon size={16} aria-hidden className="mt-0.5 shrink-0" /> {t('anonymous')}
        </p>
      ) : null}

      <section className="border-border bg-surface rounded-2xl border p-5">
        <CaseSteps concern={concern} />
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
          <h2 className="text-subtle font-mono text-[10px] tracking-widest uppercase">
            {t('messages')}
          </h2>
          {concern.messages.length === 0 ? (
            <p className="text-subtle text-sm">{t('noMessages', { group })}</p>
          ) : (
            <ol className="flex flex-col gap-3">
              {concern.messages.map((m) => (
                <li
                  key={m.id}
                  className={cn(
                    'flex max-w-[80%] flex-col gap-1.5 rounded-xl border px-4 py-3',
                    m.fromReporter
                      ? 'border-accent/30 bg-accent-soft/40 self-end'
                      : 'border-border bg-surface-raised self-start',
                  )}
                >
                  <span className="text-subtle text-xs">
                    {m.fromReporter ? t('you') : group} · {at(m.at)}
                  </span>
                  <span className="text-sm leading-relaxed whitespace-pre-line">{m.body}</span>
                  {fileList(m.files)}
                </li>
              ))}
            </ol>
          )}
          {concern.status === 'closed' ? (
            <div className="border-border flex flex-col gap-2 border-t pt-4">
              <p className="flex items-center gap-2 text-sm font-medium">
                <CheckCircleIcon size={16} aria-hidden />{' '}
                {t('closed', { outcome: tc(`outcomes.${concern.outcome ?? 'upheld'}`) })}
              </p>
              {concern.closingNote ? (
                <p className="text-muted text-sm whitespace-pre-line">{concern.closingNote}</p>
              ) : null}
            </div>
          ) : (
            <div className="border-border flex flex-col gap-2.5 border-t pt-4">
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={MESSAGE_MAX}
                rows={3}
                placeholder={t('replyPlaceholder')}
                aria-label={t('reply')}
              />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <EvidencePicker
                  files={files}
                  onChange={setFiles}
                  disabled={reply.isPending}
                  already={myFiles}
                />
                <Button onClick={send} disabled={body.trim() === '' || reply.isPending} size="sm">
                  <SendIcon size={14} aria-hidden /> {reply.isPending ? t('sending') : t('send')}
                </Button>
              </div>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
            <h2 className="text-subtle font-mono text-[10px] tracking-widest uppercase">
              {t('yourReport')}
            </h2>
            <p className="text-muted text-sm whitespace-pre-line">{concern.body}</p>
            <p className="text-subtle text-xs">
              {[
                concern.happenedOn
                  ? format.dateTime(parseDateOnly(concern.happenedOn), {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      timeZone: DATE_ONLY_TIME_ZONE,
                    })
                  : null,
                concern.place || null,
                concern.people ? t('people', { people: concern.people }) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {fileList(concern.files)}
          </section>
          {concern.anonymous ? (
            <section className="border-border bg-surface flex flex-col gap-1.5 rounded-2xl border p-5">
              <h2 className="text-subtle font-mono text-[10px] tracking-widest uppercase">
                {t('later')}
              </h2>
              <p className="text-muted text-sm">{t('laterBody')}</p>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
