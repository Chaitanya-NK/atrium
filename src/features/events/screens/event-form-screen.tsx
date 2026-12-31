'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  DatePicker,
  DateTimePicker,
  EmptyState,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField } from '@kineticui/ui/form';
import { CalendarStarIcon } from '@kineticui/icons';
import { AudiencePicker, useAudienceOptions, type AudienceGroup } from '@/features/announcements';
import { usePreferences } from '@/shared/components/preferences/user-preferences';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { ABOUT_MAX, TITLE_MAX, type EventMode } from '../constants/events.constants';
import { useEvents, useSaveEvent } from '../hooks/use-events';
import {
  createEventFormSchema,
  type EventFormValues,
  type EventItem,
} from '../schemas/events.schema';

const fromEvent = (e: EventItem | null): EventFormValues => ({
  id: e?.id ?? null,
  title: e?.title ?? '',
  about: e?.about ?? '',
  startsAt: e?.startsAt ?? '',
  endsAt: e?.endsAt ?? '',
  replyBy: e?.replyBy ?? null,
  mode: e?.mode ?? 'in_person',
  locationId: e?.locationId ?? null,
  venue: e?.venue ?? '',
  meetingUrl: e?.meetingUrl ?? '',
  capacity: e?.capacity ? String(e.capacity) : '',
  audienceAll: e?.audienceAll ?? true,
  audience: e?.audience.map((a) => ({ kind: a.kind, id: a.id })) ?? [],
  emailAll: e?.emailAll ?? false,
});

export function EventFormScreen({ id }: { id: string | null }) {
  const t = useTranslations('events');
  const list = useEvents('upcoming');
  if (id && list.isPending) return <Skeleton className="m-7 h-[640px] rounded-2xl" />;
  const existing = id ? (list.data?.events.find((e) => e.id === id) ?? null) : null;
  if (id && !existing) {
    return (
      <div className="p-8">
        <EmptyState icon={<CalendarStarIcon />} title={t('notFound')} />
      </div>
    );
  }
  return <EventForm key={id ?? 'new'} existing={existing} />;
}

function EventForm({ existing }: { existing: EventItem | null }) {
  const t = useTranslations('events');
  const tf = useTranslations('events.form');
  const router = useRouter();
  const { clock24h } = usePreferences().preferences;
  const options = useAudienceOptions(true);
  const save = useSaveEvent();
  const offices = (options.data?.options ?? []).filter((o) => o.kind === 'location');

  const schema = useMemo(
    () =>
      createEventFormSchema({
        titleRequired: tf('errors.titleRequired'),
        titleTooLong: tf('errors.titleTooLong', { max: TITLE_MAX }),
        aboutTooLong: tf('errors.aboutTooLong', { max: ABOUT_MAX }),
        startRequired: tf('errors.startRequired'),
        endsBeforeStart: tf('errors.endsBeforeStart'),
        replyAfterStart: tf('errors.replyAfterStart'),
        officeRequired: tf('errors.officeRequired'),
        linkRequired: tf('errors.linkRequired'),
        capacityInvalid: tf('errors.capacityInvalid'),
        audienceRequired: tf('errors.audienceRequired'),
      }),
    [tf],
  );
  const form = useForm<EventFormValues>({
    resolver: zodResolver(schema),
    defaultValues: fromEvent(existing),
  });
  const v = useWatch({ control: form.control });
  const today = new Date(new Date().toDateString());

  const submit = async (values: EventFormValues) => {
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof tf>[0];
      toast.error(tf.has(key) ? tf(key) : tf('errors.failed'));
      return;
    }
    toast.success(existing ? tf('saved') : tf('created'));
    router.push(`/events?id=${result.data.id}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-[900px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {existing ? tf('editTitle') : tf('newTitle')}
        </h1>
        <p className="text-muted mt-1">{existing ? tf('editHint') : tf('subtitle')}</p>
      </header>
      <section className="border-border bg-surface rounded-2xl border p-5">
        <Form form={form} onSubmit={submit}>
          <FormField name="title" label={tf('title')} required>
            {(field) => <Input {...field} maxLength={TITLE_MAX} />}
          </FormField>
          <FormField name="about" label={tf('about')}>
            {(field) => <Textarea {...field} rows={4} maxLength={ABOUT_MAX} />}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField name="startsAt" label={tf('starts')} required>
              {(field) => (
                <DateTimePicker
                  value={field.value ? new Date(field.value) : null}
                  onValueChange={(d) => {
                    field.onChange(d.toISOString());
                    // A new start moves an empty or earlier end to an hour later.
                    const end = form.getValues('endsAt');
                    if (!end || end <= d.toISOString()) {
                      form.setValue('endsAt', new Date(d.getTime() + 3_600_000).toISOString());
                    }
                  }}
                  hour12={!clock24h}
                  disabled={(d) => d < today}
                  placeholder={tf('pickTime')}
                />
              )}
            </FormField>
            <FormField name="endsAt" label={tf('ends')} required>
              {(field) => (
                <DateTimePicker
                  value={field.value ? new Date(field.value) : null}
                  onValueChange={(d) => field.onChange(d.toISOString())}
                  hour12={!clock24h}
                  disabled={(d) => d < today}
                  placeholder={tf('pickTime')}
                />
              )}
            </FormField>
            <FormField name="replyBy" label={tf('replyBy')} description={tf('optional')}>
              {(field) => (
                <DatePicker
                  id={field.id}
                  value={field.value ? fromDateOnly(field.value) : undefined}
                  onValueChange={(d) => field.onChange(toDateOnly(d))}
                  placeholder={tf('noDeadline')}
                  disabled={(d) => d < today}
                />
              )}
            </FormField>
          </div>
          <FormField name="mode" label={tf('where')}>
            {(field) => (
              <SegmentedControl
                aria-label={tf('where')}
                defaultValue="in_person"
                value={field.value}
                onValueChange={(next) => field.onChange(next as EventMode)}
                options={[
                  { value: 'in_person', label: tf('modes.in_person') },
                  { value: 'online', label: tf('modes.online') },
                  { value: 'both', label: tf('modes.both') },
                ]}
                className="self-start whitespace-nowrap"
              />
            )}
          </FormField>
          {v.mode !== 'online' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField name="locationId" label={tf('office')} required>
                {(field) => (
                  <Select
                    id={field.id}
                    aria-label={tf('office')}
                    value={field.value ?? ''}
                    placeholder={tf('chooseOffice')}
                    onValueChange={field.onChange}
                    options={offices.map((o) => ({ value: o.id, label: o.name }))}
                  />
                )}
              </FormField>
              <FormField name="venue" label={tf('venue')}>
                {(field) => (
                  <Input {...field} maxLength={200} placeholder={tf('venuePlaceholder')} />
                )}
              </FormField>
            </div>
          ) : null}
          {v.mode !== 'in_person' ? (
            <FormField
              name="meetingUrl"
              label={tf('meetingUrl')}
              description={tf('meetingUrlHint')}
              required
            >
              {(field) => <Input {...field} type="url" placeholder="https://meet.google.com/…" />}
            </FormField>
          ) : null}
          <FormField name="capacity" label={tf('capacity')} description={tf('capacityHint')}>
            {(field) => <Input {...field} inputMode="numeric" className="max-w-40" />}
          </FormField>
          <FormField name="audience" label={tf('invited')}>
            {(field) => (
              <AudiencePicker
                all={v.audienceAll ?? true}
                onAllChange={(next) => form.setValue('audienceAll', next, { shouldDirty: true })}
                value={(field.value ?? []) as AudienceGroup[]}
                onChange={field.onChange}
                locked={!!existing}
              />
            )}
          </FormField>
          <FormField name="emailAll">
            {(field) => (
              <Switch
                id={field.id}
                checked={field.value}
                onCheckedChange={field.onChange}
                label={tf('emailAll')}
                description={tf('emailAllHint')}
                disabled={!!existing}
              />
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => router.back()}>
              {t('cancelForm')}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {existing ? tf('save') : tf('create')}
            </Button>
          </div>
        </Form>
      </section>
    </div>
  );
}
