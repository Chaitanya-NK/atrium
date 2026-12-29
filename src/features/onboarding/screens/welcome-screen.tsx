'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { AvatarStack, Button, Checkbox, EmptyState, Skeleton, toast } from '@kineticui/ui';
import { CheckCircleIcon, CircleIcon, MailIcon, MapPinIcon, SparkleIcon } from '@kineticui/icons';
import { PersonAvatar, photoSrc } from '@/features/people';
import { PoliciesDueDialog } from '@/features/policies';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { BankDialog } from '../components/bank-dialog';
import { DocumentsDialog } from '../components/documents-dialog';
import { KitDialog } from '../components/kit-dialog';
import { OwnerBadge } from '../components/owner-badge';
import { PlanCard } from '../components/plan-card';
import { PersonalDialog } from '../components/personal-dialog';
import { DocumentKind, OnboardingLink, OnboardingOwner } from '../enums/onboarding.enums';
import { useDayLabels } from '../hooks/use-day-labels';
import { useSetTaskDone } from '../hooks/use-onboarding';
import { useWelcome } from '../hooks/use-welcome';
import type { OnboardingPerson } from '../schemas/onboarding.schema';
import type { Welcome, WelcomeTask } from '../schemas/welcome.schema';
import { daysBetween, groupByPhase, isLate } from '../utils/onboarding.utils';

type Form =
  | OnboardingLink.Personal
  | OnboardingLink.Bank
  | OnboardingLink.Documents
  | OnboardingLink.Kit
  | OnboardingLink.Policies;
const FORMS: readonly OnboardingLink[] = [
  OnboardingLink.Personal,
  OnboardingLink.Bank,
  OnboardingLink.Documents,
  OnboardingLink.Kit,
  OnboardingLink.Policies,
];

/** A joiner's own page: what to sort before day 1, who they'll work with, their first weeks. */
export function WelcomeScreen({ today }: { today: string }) {
  const t = useTranslations('onboarding.welcome');
  const welcome = useWelcome();

  if (welcome.isPending) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-7 py-8">
        <Skeleton className="h-[480px] rounded-2xl" />
      </div>
    );
  }
  if (welcome.isError) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-7 py-8">
        <EmptyState icon={<SparkleIcon />} title={t('errorTitle')} description={t('errorBody')} />
      </div>
    );
  }
  return <WelcomeBody data={welcome.data} today={today} />;
}

function WelcomeBody({ data, today }: { data: Welcome; today: string }) {
  const t = useTranslations('onboarding.welcome');
  const tp = useTranslations('onboarding.phase');
  const format = useFormatter();
  const days = useDayLabels(today);
  const setDone = useSetTaskDone();
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const first = data.person.name.split(' ')[0] ?? data.person.name;
  const toGo = daysBetween(today, data.startDate);
  const started = toGo <= 0;
  const startLong = format.dateTime(parseDateOnly(data.startDate), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: DATE_ONLY_TIME_ZONE,
  });
  const { details, documents, kit } = data.joiner;

  // Before day 1: the joiner's own to-dos due before they start. The rest, by phase.
  const before = data.tasks.filter((x) => x.owner === OnboardingOwner.Joiner && x.dueDays < 0);
  const later = data.tasks.filter((x) => !before.includes(x));

  async function toggle(task: WelcomeTask, done: boolean) {
    setBusy(task.id);
    const result = await setDone.mutateAsync({ taskId: task.id, done });
    setBusy(null);
    if (!result.ok) toast.error(t('toggleFailed'));
  }

  const status = (task: WelcomeTask): string | null => {
    switch (task.link) {
      case OnboardingLink.Personal:
        return details.personalSavedAt ? t('status.personal') : null;
      case OnboardingLink.Bank:
        return details.bankLast4 ? t('status.bank', { last4: details.bankLast4 }) : null;
      case OnboardingLink.Documents: {
        const ids = documents.filter((d) => d.kind === DocumentKind.IdProof).length;
        const contracts = documents.filter((d) => d.kind === DocumentKind.Contract).length;
        return ids + contracts > 0 ? t('status.documents', { ids, contracts }) : null;
      }
      case OnboardingLink.Kit:
        return kit
          ? t('status.kit', { laptop: kit.laptopName, size: kit.tshirt.toUpperCase() })
          : null;
      default:
        return null;
    }
  };

  const action = (task: WelcomeTask): ReactNode => {
    if (task.link && FORMS.includes(task.link)) {
      const form0 = task.link as Form;
      const locked = task.link === OnboardingLink.Kit && started;
      if (locked) return null;
      return (
        <Button
          size="sm"
          variant={task.doneAt ? 'ghost' : 'primary'}
          onClick={() => setForm(form0)}
        >
          {task.doneAt
            ? t(form0 === OnboardingLink.Policies ? 'view' : 'change')
            : t(`open.${form0}`)}
        </Button>
      );
    }
    return null;
  };

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-7 py-8">
      <section className="border-accent/30 from-accent/10 flex flex-wrap items-center gap-6 rounded-3xl border bg-gradient-to-br to-transparent p-7">
        <div className="min-w-[300px] flex-1">
          <p className="text-accent font-mono text-xs tracking-widest uppercase">{t('kicker')}</p>
          <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            {started
              ? t('titleStarted', { name: first })
              : t('title', { name: first, date: startLong })}
          </h1>
          <p className="text-muted mt-2 max-w-2xl">
            {t('intro', {
              title: data.person.title,
              team: data.team ?? data.department,
              location: data.location,
            })}{' '}
            {started ? t('introStarted') : t('introBefore')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {started ? (
            <Button asChild variant="outline">
              <Link href={ROUTES.dashboard}>{t('openApp')}</Link>
            </Button>
          ) : null}
          {!started ? (
            <BigNumber value={String(toGo)} label={t('daysToGo', { count: toGo })} />
          ) : null}
          <BigNumber
            value={`${data.todosDone}/${data.todosTotal}`}
            label={t('todosDone')}
            tone="text-accent"
          />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          {before.length > 0 ? (
            <section className="border-border bg-surface flex flex-col gap-2 rounded-2xl border p-5">
              <h2 className="font-display text-lg font-semibold">
                {started ? t('beforeTitleStarted') : t('beforeTitle')}
              </h2>
              <ul className="flex flex-col">
                {before.map((task) => {
                  const linked = task.link !== null && FORMS.includes(task.link);
                  return (
                    <li
                      key={task.id}
                      className="border-border flex items-center gap-4 border-b py-3 last:border-b-0"
                    >
                      {linked ? (
                        task.doneAt ? (
                          <CheckCircleIcon
                            size={22}
                            className="text-success shrink-0"
                            aria-hidden
                          />
                        ) : (
                          <CircleIcon size={22} className="text-subtle shrink-0" aria-hidden />
                        )
                      ) : (
                        <Checkbox
                          checked={task.doneAt !== null}
                          disabled={busy === task.id}
                          onCheckedChange={(on) => toggle(task, on === true)}
                          aria-label={task.title}
                        />
                      )}
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={task.doneAt ? 'text-muted' : 'font-medium'}>
                          {task.title}
                        </span>
                        <span className="text-subtle truncate text-xs">
                          {status(task) ??
                            [
                              task.hint,
                              isLate(task, today)
                                ? t('lateBy', { date: days.date(task.dueDate) })
                                : t('dueBy', { date: days.date(task.dueDate) }),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                        </span>
                      </span>
                      {action(task)}
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
            <div>
              <h2 className="font-display text-lg font-semibold">{t('laterTitle')}</h2>
              <p className="text-subtle text-sm">{t('laterHint')}</p>
            </div>
            {groupByPhase(later).map((group) => (
              <div key={`phase-${group.phase}`} className="flex flex-col gap-1">
                <h3 className="text-subtle font-mono text-xs tracking-wider uppercase">
                  {tp(group.phase)}
                </h3>
                <ul className="flex flex-col">
                  {group.tasks.map((task) => {
                    const mine = task.owner === OnboardingOwner.Joiner;
                    return (
                      <li key={task.id} className="flex items-center gap-3 py-2">
                        {mine && !task.link ? (
                          <Checkbox
                            checked={task.doneAt !== null}
                            disabled={busy === task.id}
                            onCheckedChange={(on) => toggle(task, on === true)}
                            aria-label={task.title}
                          />
                        ) : task.doneAt ? (
                          <CheckCircleIcon
                            size={18}
                            className="text-success shrink-0"
                            aria-hidden
                          />
                        ) : (
                          <CircleIcon size={18} className="text-subtle shrink-0" aria-hidden />
                        )}
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className={task.doneAt ? 'text-muted text-sm' : 'text-sm'}>
                            {task.title}
                          </span>
                          {task.hint ? (
                            <span className="text-subtle truncate text-xs">{task.hint}</span>
                          ) : null}
                        </span>
                        <OwnerBadge owner={task.owner} />
                        <span className="text-muted w-24 shrink-0 text-right text-xs">
                          {days.date(task.dueDate)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </section>
        </div>

        <aside className="flex flex-col gap-5">
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-medium">{t('peopleTitle')}</h2>
            <PersonRow person={data.manager} label={t('manager')} empty={t('noManager')} />
            <PersonRow person={data.buddy} label={t('buddy')} empty={t('noBuddy')} />
            <PersonRow person={data.hr} label={t('hr')} empty={t('noHr')} />
            {data.teamPeople.length > 0 ? (
              <div className="border-border flex items-center justify-between border-t pt-3">
                <span className="text-subtle text-xs">
                  {t('team', { team: data.team ?? data.department, count: data.teamSize })}
                </span>
                <AvatarStack
                  size="sm"
                  max={5}
                  avatars={data.teamPeople.map((p) => ({
                    src: photoSrc(p.id, p.photoVersion),
                    alt: p.name,
                    color: avatarColor(p.id),
                  }))}
                />
              </div>
            ) : null}
          </section>
          <PlanCard
            title={t('planTitle')}
            days={data.plan}
            today={today}
            empty={t('planEmpty', { name: data.manager?.name.split(' ')[0] ?? 'empty' })}
          />
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-medium">{t('dayOneTitle')}</h2>
            <p className="text-sm">{startLong}</p>
            <p className="text-muted flex items-center gap-2 text-sm">
              <MapPinIcon size={15} aria-hidden /> {t('office', { location: data.location })}
            </p>
            {data.hrEmail ? (
              <a
                href={`mailto:${data.hrEmail}`}
                className="text-muted hover:text-foreground flex items-center gap-2 text-sm"
              >
                <MailIcon size={15} aria-hidden />
                {t('ask', { name: data.hr?.name.split(' ')[0] ?? '' })}
              </a>
            ) : null}
          </section>
        </aside>
      </div>

      <PersonalDialog
        onboardingId={data.onboardingId}
        details={details}
        open={form === OnboardingLink.Personal}
        onClose={() => setForm(null)}
      />
      <BankDialog
        onboardingId={data.onboardingId}
        details={details}
        open={form === OnboardingLink.Bank}
        onClose={() => setForm(null)}
      />
      <DocumentsDialog
        onboardingId={data.onboardingId}
        documents={documents}
        open={form === OnboardingLink.Documents}
        onClose={() => setForm(null)}
      />
      <KitDialog
        onboardingId={data.onboardingId}
        kit={kit}
        laptops={data.laptops}
        open={form === OnboardingLink.Kit}
        onClose={() => setForm(null)}
      />
      <PoliciesDueDialog open={form === OnboardingLink.Policies} onClose={() => setForm(null)} />
    </div>
  );
}

function BigNumber({ value, label, tone }: { value: string; label: string; tone?: string }) {
  return (
    <div className="border-border bg-surface/60 flex min-w-24 flex-col items-center rounded-2xl border px-4 py-3">
      <span className={`font-display text-3xl font-semibold ${tone ?? ''}`}>{value}</span>
      <span className="text-subtle text-xs">{label}</span>
    </div>
  );
}

function PersonRow({
  person,
  label,
  empty,
}: {
  person: OnboardingPerson | null;
  label: string;
  empty: string;
}) {
  if (!person) return <p className="text-subtle text-sm">{empty}</p>;
  return (
    <div className="flex items-center gap-3">
      <PersonAvatar id={person.id} name={person.name} photoVersion={person.photoVersion} />
      <span className="flex min-w-0 flex-col">
        <span className="font-medium">{person.name}</span>
        <span className="text-subtle text-xs">
          {label} · {person.title}
        </span>
      </span>
    </div>
  );
}
