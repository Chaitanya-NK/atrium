'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Badge,
  Button,
  DatePicker,
  Field,
  Input,
  SegmentedControl,
  Skeleton,
  Textarea,
  toast,
} from '@kineticui/ui';
import {
  ArrowUpRightIcon,
  CheckCircleIcon,
  ClockIcon,
  EyeOffIcon,
  KeyIcon,
  MessageSquareIcon,
  SendIcon,
  ShieldIcon,
  UserIcon,
} from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { ROUTES } from '@/shared/constants/routes';
import { fromDateOnly, todayIn, toDateOnly } from '@/shared/utils/date.utils';
import { CaseView } from '../components/case-view';
import { CodeCard } from '../components/code-card';
import { EvidencePicker } from '../components/evidence-picker';
import { KindPicker } from '../components/kind-picker';
import {
  BODY_MAX,
  BODY_MIN,
  PEOPLE_MAX,
  PLACE_MAX,
  type ConcernKind,
} from '../constants/concerns.constants';
import { useCase, useMyConcerns, useReportConcern } from '../hooks/use-concerns';
import type { CaseRef } from '../schemas/concerns.schema';

type Mode = 'anonymous' | 'named';

export function ReportConcernScreen() {
  const t = useTranslations('concerns');
  const router = useRouter();
  const today = todayIn(APP_TIME_ZONE);
  const report = useReportConcern();
  const [kind, setKind] = useState<ConcernKind | null>(null);
  const [mode, setMode] = useState<Mode>('anonymous');
  const [body, setBody] = useState('');
  const [day, setDay] = useState<string | null>(null);
  const [place, setPlace] = useState('');
  const [people, setPeople] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [sent, setSent] = useState<{ code: string; ref: CaseRef; failed: string[] } | null>(null);
  const [showCase, setShowCase] = useState(false);

  const submit = async () => {
    if (!kind) return;
    const result = await report.mutateAsync({
      input: { kind, anonymous: mode === 'anonymous', body, happenedOn: day, place, people },
      files,
    });
    if (!result.ok) {
      const key = `errors.${result.code}` as 'errors.failed';
      toast.error(t.has(key) ? t(key) : t('errors.failed'));
      return;
    }
    if (result.data.code) {
      setSent({ code: result.data.code, ref: result.data.ref, failed: result.data.failed });
      window.scrollTo({ top: 0 });
      return;
    }
    toast.success(
      t('new.sentNamed'),
      result.data.failed.length > 0
        ? { description: t('case.someFilesFailed', { names: result.data.failed.join(', ') }) }
        : undefined,
    );
    router.push(ROUTES.concern(result.data.id));
  };

  if (sent) {
    return (
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-7 py-6">
        {showCase ? (
          <AnonymousCase caseRef={sent.ref} code={sent.code} />
        ) : (
          <CodeCard code={sent.code} failed={sent.failed} onOpen={() => setShowCase(true)} />
        )}
      </div>
    );
  }

  const ready = kind !== null && body.trim().length >= BODY_MIN && !report.isPending;
  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('new.title')}</h1>
          <p className="text-muted mt-1">{t('new.subtitle')}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={ROUTES.concernFollow}>
            <KeyIcon size={15} aria-hidden /> {t('new.follow')}
          </Link>
        </Button>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <section className="border-border bg-surface flex flex-col gap-5 rounded-2xl border p-6">
          <Field label={t('new.kind')}>
            <KindPicker value={kind} onChange={setKind} />
          </Field>
          <Field label={t('new.who')}>
            <div className="flex flex-col gap-2.5">
              <SegmentedControl
                aria-label={t('new.who')}
                defaultValue="anonymous"
                value={mode}
                onValueChange={(v) => setMode(v as Mode)}
                options={[
                  { value: 'anonymous', label: t('new.anonymous') },
                  { value: 'named', label: t('new.named') },
                ]}
                className="self-start whitespace-nowrap"
              />
              {mode === 'anonymous' ? (
                <p className="bg-info-soft text-info flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm">
                  <EyeOffIcon size={16} aria-hidden className="mt-0.5 shrink-0" />{' '}
                  {t('new.anonymousHint')}
                </p>
              ) : (
                <p className="bg-surface-raised text-muted flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm">
                  <UserIcon size={16} aria-hidden className="mt-0.5 shrink-0" />{' '}
                  {t('new.namedHint')}
                </p>
              )}
            </div>
          </Field>
          <Field label={t('new.what')} hint={t('new.whatHint')} htmlFor="concern-body">
            <Textarea
              id="concern-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={6}
              maxLength={BODY_MAX}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('new.when')} hint={t('new.whenHint')}>
              <DatePicker
                aria-label={t('new.when')}
                value={day ? fromDateOnly(day) : undefined}
                onValueChange={(d) => setDay(toDateOnly(d))}
                disabled={(d) => toDateOnly(d) > today}
              />
            </Field>
            <Field label={t('new.where')} htmlFor="concern-place">
              <Input
                id="concern-place"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                maxLength={PLACE_MAX}
              />
            </Field>
          </div>
          <Field label={t('new.people')} htmlFor="concern-people">
            <Input
              id="concern-people"
              value={people}
              onChange={(e) => setPeople(e.target.value)}
              maxLength={PEOPLE_MAX}
              placeholder={t('new.peoplePlaceholder')}
            />
          </Field>
          <Field label={t('new.evidence')} hint={t('new.evidenceHint')}>
            <EvidencePicker files={files} onChange={setFiles} disabled={report.isPending} />
          </Field>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={submit} disabled={!ready}>
              <SendIcon size={14} aria-hidden />{' '}
              {report.isPending ? t('new.sending') : t('new.send')}
            </Button>
            <span className="text-subtle text-xs">
              {mode === 'anonymous' ? t('new.sendHintAnonymous') : t('new.sendHintNamed')}
            </span>
          </div>
        </section>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-5">
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-display text-base font-semibold">{t('next.title')}</h2>
            <NextLine
              icon={<CheckCircleIcon size={16} aria-hidden />}
              text={t.rich('next.ack', { b })}
            />
            <NextLine
              icon={<ClockIcon size={16} aria-hidden />}
              text={t.rich('next.outcome', { b })}
            />
            <NextLine
              icon={<MessageSquareIcon size={16} aria-hidden />}
              text={t('next.messages')}
            />
            <NextLine icon={<ArrowUpRightIcon size={16} aria-hidden />} text={t('next.escalate')} />
          </section>
          <section className="border-accent/30 bg-surface flex flex-col gap-1.5 rounded-2xl border p-5">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <ShieldIcon size={16} aria-hidden /> {t('next.protected')}
            </h2>
            <p className="text-muted text-sm">{t('next.protectedBody')}</p>
          </section>
          <MyConcerns />
        </aside>
      </div>
    </div>
  );
}

const b = (chunks: React.ReactNode) => <b>{chunks}</b>;

function NextLine({ icon, text }: { icon: React.ReactNode; text: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 text-sm">
      <span className="text-muted mt-0.5 shrink-0">{icon}</span>
      <span>{text}</span>
    </p>
  );
}

/** The person's own named reports, if they have any. */
function MyConcerns() {
  const t = useTranslations('concerns');
  const format = useFormatter();
  const mine = useMyConcerns();
  const list = mine.data?.concerns ?? [];
  if (mine.isPending) return <Skeleton className="h-24 rounded-2xl" />;
  if (list.length === 0) return null;
  return (
    <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
      <h2 className="text-subtle mb-1 font-mono text-[10px] tracking-widest uppercase">
        {t('mine.title')}
      </h2>
      <ul className="flex flex-col">
        {list.map((c) => (
          <li key={c.id} className="border-border border-t first:border-t-0">
            <Link
              href={ROUTES.concern(c.id)}
              className="flex items-center gap-2 py-2.5 text-sm hover:underline"
            >
              <span className="flex-1">
                {t(`kinds.${c.kind}`)}
                <span className="text-subtle block text-xs">
                  {format.dateTime(new Date(c.receivedAt), {
                    day: 'numeric',
                    month: 'short',
                    timeZone: APP_TIME_ZONE,
                  })}
                </span>
              </span>
              <Badge variant={c.status === 'closed' ? 'neutral' : 'info'}>
                {t(`status.${c.status}`)}
              </Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Right after an anonymous report: the case, opened with the code just made. */
function AnonymousCase({ caseRef, code }: { caseRef: CaseRef; code: string }) {
  const query = useCase(caseRef);
  if (query.isPending) return <Skeleton className="h-[420px] rounded-2xl" />;
  if (!query.data || !query.data.found) return null;
  return <CaseView concern={query.data.concern} caseRef={caseRef} code={code} />;
}
