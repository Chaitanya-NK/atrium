'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, Skeleton, toast } from '@kineticui/ui';
import { CheckCircleIcon, CheckIcon, SendIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { addDaysToDateOnly, DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { useAnswerSurvey, useQuestions } from '../hooks/use-surveys';
import type { MineItem } from '../schemas/surveys.schema';
import { EMPTY_ANSWER, isComplete, type DraftAnswer } from '../utils/surveys.utils';
import { AnonymousNote } from './anonymous-note';
import { QuestionInput } from './question-input';

/** The open survey: its questions to answer, or "done" once answered. */
export function AnswerPanel({ item }: { item: MineItem }) {
  const t = useTranslations('surveys');
  const format = useFormatter();
  const router = useRouter();
  const questions = useQuestions(item.answered || !item.open ? null : item.roundId);
  const send = useAnswerSurvey();
  const [answers, setAnswers] = useState<Record<string, DraftAnswer>>({});
  const [sent, setSent] = useState(false);
  const day = (d: string) =>
    format.dateTime(parseDateOnly(d), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const nextRound =
    item.repeatWeeks !== null ? day(addDaysToDateOnly(item.opensOn, item.repeatWeeks * 7)) : null;
  const qs = questions.data?.questions ?? [];
  const ready = isComplete(qs, answers);

  const submit = async () => {
    const result = await send.mutateAsync({
      roundId: item.roundId,
      answers: qs.map((q) => {
        const a = answers[q.id] ?? EMPTY_ANSWER;
        return { questionId: q.id, value: a.value, choices: a.choices, comment: a.comment };
      }),
    });
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof t>[0];
      toast.error(t.has(key) ? t(key) : t('errors.failed'));
      return;
    }
    setSent(true);
    // Keep this survey open while the list re-sorts, and redraw the sidebar's count (server-drawn).
    router.replace(`${ROUTES.surveys}?round=${item.roundId}`, { scroll: false });
    router.refresh();
  };

  if (sent || item.answered) {
    return (
      <section className="border-border bg-surface flex flex-col items-center gap-3 rounded-2xl border px-6 py-16 text-center">
        <span className="bg-accent-soft text-accent-soft-foreground flex size-12 items-center justify-center rounded-full">
          {sent ? <CheckIcon size={22} aria-hidden /> : <CheckCircleIcon size={22} aria-hidden />}
        </span>
        <h2 className="font-display text-2xl font-semibold">
          {sent ? t('answer.thanks') : t('answer.answered')}
        </h2>
        <p className="text-muted max-w-[420px] text-sm">
          {nextRound ? t('answer.nextRound', { day: nextRound }) : t('answer.noName')}
        </p>
      </section>
    );
  }

  return (
    <section className="border-border bg-surface flex flex-col gap-5 rounded-2xl border p-5">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-semibold">{item.title}</h2>
        <p className="text-muted text-sm">
          {t('answer.from', { name: item.author })}
          {item.about ? ` ${item.about}` : ''}
        </p>
      </header>
      <AnonymousNote>{t('answer.anonymous')}</AnonymousNote>
      {questions.isPending ? (
        <Skeleton className="h-[420px] rounded-xl" />
      ) : (
        qs.map((q, i) => (
          <QuestionInput
            key={q.id}
            question={q}
            number={i + 1}
            value={answers[q.id] ?? EMPTY_ANSWER}
            onChange={(next) => setAnswers((all) => ({ ...all, [q.id]: next }))}
          />
        ))
      )}
      <footer className="border-border flex flex-wrap items-center gap-3 border-t pt-4">
        <span className="text-subtle flex-1 text-xs">{t('answer.final')}</span>
        <Button onClick={submit} disabled={!ready || send.isPending || questions.isPending}>
          <SendIcon size={14} aria-hidden /> {t('answer.send')}
        </Button>
      </footer>
      {!ready && qs.length > 0 ? (
        <span className="text-subtle -mt-3 text-right text-xs">{t('answer.allNeeded')}</span>
      ) : null}
    </section>
  );
}
