'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Button, ConfirmDialog, toast } from '@kineticui/ui';
import { CalendarIcon, PencilIcon } from '@kineticui/icons';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { EmployeeStage } from '../enums/employees.enums';
import { useCancelOffboarding } from '../hooks/use-employees';
import type { EmployeeDetail } from '../schemas/employees.schema';

interface ExitBannerProps {
  person: EmployeeDetail;
  /** Opens the offboarding dialog to change the date, reason or handover. */
  onChange: () => void;
}

/** Above the job details while someone is leaving (change or cancel), and after they've left. */
export function ExitBanner({ person, onChange }: ExitBannerProps) {
  const t = useTranslations('employees.offboard');
  const format = useFormatter();
  const cancel = useCancelOffboarding();
  const name = firstName(person.name);

  if (!person.lastWorkingDay) return null;
  const date = format.dateTime(parseDateOnly(person.lastWorkingDay), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  });

  if (person.stage === EmployeeStage.Exited) {
    return (
      <section className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-5">
        <h2 className="text-sm font-semibold">{t('exitedTitle', { date })}</h2>
        <p className="text-muted text-sm">{t('exitedBody')}</p>
        {person.exitReason ? (
          <p className="text-muted text-sm">{t(`reasons.${person.exitReason}`)}</p>
        ) : null}
        {person.exitNote ? <Note text={person.exitNote} /> : null}
      </section>
    );
  }

  if (person.stage !== EmployeeStage.Leaving) return null;

  async function handleCancel() {
    const result = await cancel.mutateAsync({ employeeId: person.employeeId });
    if (result.ok) toast.success(t('cancelledToast', { name }));
    else toast.error(t(`errors.${result.code}`, { name, max: 0 }));
  }

  return (
    <section className="border-warning/40 bg-warning-soft flex flex-wrap items-start gap-4 rounded-2xl border p-5">
      <span className="bg-warning/15 text-warning flex size-9 flex-none items-center justify-center rounded-xl">
        <CalendarIcon size={17} aria-hidden />
      </span>
      <div className="flex min-w-[240px] flex-1 flex-col gap-1">
        <h2 className="text-sm font-semibold">{t('leavingTitle', { date })}</h2>
        <p className="text-muted text-sm">
          {person.exitReason ? t(`reasons.${person.exitReason}`) : null}
          {person.exitReportsToName
            ? ` · ${t('reportsMoveTo', { manager: person.exitReportsToName })}`
            : null}
        </p>
        {person.exitNote ? <Note text={person.exitNote} /> : null}
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onChange}>
          <PencilIcon size={14} aria-hidden /> {t('change')}
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="sm">
              {t('cancelOffboarding')}
            </Button>
          }
          title={t('cancelTitle', { name: person.name })}
          description={t('cancelBody')}
          confirmLabel={t('cancelConfirm')}
          cancelLabel={t('keep')}
          tone="warning"
          onConfirm={handleCancel}
        />
      </div>
    </section>
  );
}

function Note({ text }: { text: string }) {
  const t = useTranslations('employees.offboard');
  return (
    <p className="text-muted mt-1 text-[13px] whitespace-pre-line">
      <span className="text-subtle">{t('noteLabel')}: </span>
      {text}
    </p>
  );
}
