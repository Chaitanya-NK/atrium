'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Chip,
  ChipGroup,
  DatePicker,
  DateTimePicker,
  EmptyState,
  Input,
  SegmentedControl,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField } from '@kineticui/ui/form';
import { MailIcon, MegaphoneIcon } from '@kineticui/icons';
import { usePreferences } from '@/shared/components/preferences/user-preferences';
import { ROUTES } from '@/shared/constants/routes';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import {
  AUDIENCE_KINDS,
  BODY_MAX,
  TITLE_MAX,
  type AudienceKind,
} from '../constants/announcements.constants';
import {
  useAnnouncements,
  useAudienceOptions,
  useReach,
  useSaveAnnouncement,
} from '../hooks/use-announcements';
import {
  createAnnouncementFormSchema,
  type Announcement,
  type AnnouncementFormValues,
} from '../schemas/announcements.schema';
import { encodeGroups, firstLine } from '../utils/announcements.utils';

const EVERYONE = 'everyone';
const GROUPS = 'groups';
const NOW = 'now';
const LATER = 'later';

const fromAnnouncement = (a: Announcement | null): AnnouncementFormValues => ({
  id: a?.id ?? null,
  title: a?.title ?? '',
  body: a?.body ?? '',
  audienceAll: a?.audienceAll ?? true,
  audience: a?.audience.map((x) => ({ kind: x.kind, id: x.id })) ?? [],
  publishAt: a && (a.scheduled || a.draft) ? a.publishAt : null,
  later: !!a && a.scheduled,
  endsOn: a?.endsOn ?? null,
  pinned: a?.pinned ?? false,
  needsAck: a?.needsAck ?? false,
  emailAll: a?.emailAll ?? false,
  draft: false,
});

/** New announcement, or a change to one (only words, end date and the banner once it's out). */
export function AnnouncementFormScreen({ id }: { id: string | null }) {
  const t = useTranslations('announcements');
  const all = useAnnouncements('all');
  if (id && all.isPending) return <Skeleton className="m-7 h-[640px] rounded-2xl" />;
  const existing = id ? (all.data?.announcements.find((a) => a.id === id) ?? null) : null;
  if (id && !existing) {
    return (
      <div className="p-8">
        <EmptyState icon={<MegaphoneIcon />} title={t('notFound')} />
      </div>
    );
  }
  return <AnnouncementForm key={id ?? 'new'} existing={existing} />;
}

function AnnouncementForm({ existing }: { existing: Announcement | null }) {
  const t = useTranslations('announcements');
  const tf = useTranslations('announcements.form');
  const router = useRouter();
  const { clock24h } = usePreferences().preferences;
  const options = useAudienceOptions(true);
  const save = useSaveAnnouncement();
  const sent = !!existing && !existing.draft && !existing.scheduled;

  const schema = useMemo(
    () =>
      createAnnouncementFormSchema({
        titleRequired: tf('errors.titleRequired'),
        titleTooLong: tf('errors.titleTooLong', { max: TITLE_MAX }),
        bodyRequired: tf('errors.bodyRequired'),
        bodyTooLong: tf('errors.bodyTooLong', { max: BODY_MAX }),
        audienceRequired: tf('errors.audienceRequired'),
        publishAtRequired: tf('errors.publishAtRequired'),
        endsBeforePublish: tf('errors.endsBeforePublish'),
      }),
    [tf],
  );
  const form = useForm<AnnouncementFormValues>({
    resolver: zodResolver(schema),
    defaultValues: fromAnnouncement(existing),
  });
  const v = useWatch({ control: form.control });
  const groups = encodeGroups(
    v.audienceAll
      ? []
      : (v.audience ?? []).flatMap((g) => (g.kind && g.id ? [{ kind: g.kind, id: g.id }] : [])),
  );
  const reach = useReach(groups);

  const submit = async (values: AnnouncementFormValues, draft: boolean) => {
    const result = await save.mutateAsync({ ...values, draft });
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof tf>[0];
      toast.error(tf.has(key) ? tf(key) : tf('errors.failed'));
      return;
    }
    toast.success(
      draft
        ? tf('savedDraft')
        : values.later
          ? tf('scheduled')
          : existing
            ? tf('saved')
            : tf('published'),
    );
    router.push(ROUTES.announcement(result.data.id));
  };

  const byKind = (kind: AudienceKind) =>
    (options.data?.options ?? []).filter((o) => o.kind === kind);
  const picked = new Set((v.audience ?? []).map((g) => `${g.kind}:${g.id}`));

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {existing ? tf('editTitle') : tf('newTitle')}
        </h1>
        <p className="text-muted mt-1">{sent ? tf('sentHint') : tf('subtitle')}</p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="border-border bg-surface rounded-2xl border p-5">
          <Form form={form} onSubmit={(values) => submit(values, false)}>
            <FormField name="title" label={tf('title')} required>
              {(field) => <Input {...field} maxLength={TITLE_MAX} />}
            </FormField>
            <FormField name="body" label={tf('body')} description={tf('bodyHint')} required>
              {(field) => <Textarea {...field} rows={7} maxLength={BODY_MAX} />}
            </FormField>
            <FormField name="audience" label={tf('audience')}>
              {(field) => (
                <div className="flex flex-col gap-3">
                  {sent ? (
                    <span className="text-muted text-sm">
                      {v.audienceAll ? tf('everyone') : tf('chooseGroups')}
                    </span>
                  ) : (
                    <SegmentedControl
                      aria-label={tf('audience')}
                      defaultValue={EVERYONE}
                      value={v.audienceAll ? EVERYONE : GROUPS}
                      onValueChange={(next) =>
                        form.setValue('audienceAll', next === EVERYONE, { shouldDirty: true })
                      }
                      options={[
                        { value: EVERYONE, label: tf('everyone') },
                        { value: GROUPS, label: tf('chooseGroups') },
                      ]}
                      className="self-start whitespace-nowrap"
                    />
                  )}
                  {!v.audienceAll
                    ? AUDIENCE_KINDS.map((kind) => (
                        <div key={kind} className="flex flex-col gap-1.5">
                          <span className="text-subtle text-xs">{tf(`kinds.${kind}`)}</span>
                          <ChipGroup
                            aria-label={tf(`kinds.${kind}`)}
                            value={[...picked].filter((p) => p.startsWith(`${kind}:`))}
                            onValueChange={(values) => {
                              const current = (field.value ??
                                []) as AnnouncementFormValues['audience'];
                              const others = current.filter((g) => g.kind !== kind);
                              field.onChange([
                                ...others,
                                ...values.map((x) => ({ kind, id: x.split(':')[1] ?? '' })),
                              ]);
                            }}
                            className="flex-wrap"
                          >
                            {byKind(kind).map((o) => (
                              <Chip key={o.id} value={`${kind}:${o.id}`} size="sm" disabled={sent}>
                                {o.name} · {o.people}
                              </Chip>
                            ))}
                          </ChipGroup>
                        </div>
                      ))
                    : null}
                  <span className="text-subtle text-xs">
                    {tf('reach', { count: reach.data?.people ?? 0 })}
                  </span>
                </div>
              )}
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField name="publishAt" label={tf('publish')}>
                {(field) => (
                  <div className="flex flex-col gap-2">
                    {sent ? null : (
                      <SegmentedControl
                        aria-label={tf('publish')}
                        defaultValue={NOW}
                        value={v.later ? LATER : NOW}
                        onValueChange={(next) => form.setValue('later', next === LATER)}
                        options={[
                          { value: NOW, label: tf('now') },
                          { value: LATER, label: tf('later') },
                        ]}
                        className="self-start whitespace-nowrap"
                      />
                    )}
                    {v.later && !sent ? (
                      <DateTimePicker
                        value={field.value ? new Date(field.value) : null}
                        onValueChange={(d) => field.onChange(d.toISOString())}
                        hour12={!clock24h}
                        disabled={(d) => d < new Date(new Date().toDateString())}
                        placeholder={tf('pickTime')}
                      />
                    ) : null}
                  </div>
                )}
              </FormField>
              <FormField name="endsOn" label={tf('endsOn')} description={tf('endsOnHint')}>
                {(field) => (
                  <DatePicker
                    id={field.id}
                    value={field.value ? fromDateOnly(field.value) : undefined}
                    onValueChange={(d) => field.onChange(toDateOnly(d))}
                    placeholder={tf('noEnd')}
                    disabled={(d) => d < new Date(new Date().toDateString())}
                  />
                )}
              </FormField>
            </div>
            <div className="border-border flex flex-col gap-4 border-t pt-4">
              <FormField name="pinned">
                {(field) => (
                  <Switch
                    id={field.id}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    label={tf('pinned')}
                    description={tf('pinnedHint')}
                  />
                )}
              </FormField>
              <FormField name="needsAck">
                {(field) => (
                  <Switch
                    id={field.id}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    label={tf('needsAck')}
                    description={tf('needsAckHint')}
                    disabled={sent}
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
                    disabled={sent}
                  />
                )}
              </FormField>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => router.back()}>
                {t('cancel')}
              </Button>
              {!sent ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={save.isPending}
                  onClick={form.handleSubmit((values) => submit(values, true))}
                >
                  {tf('saveDraft')}
                </Button>
              ) : null}
              <Button type="submit" disabled={save.isPending}>
                {sent ? tf('save') : v.later ? tf('schedule') : tf('publishNow')}
              </Button>
            </div>
          </Form>
        </section>
        <aside className="sticky top-6 flex flex-col gap-3">
          <span className="text-subtle font-mono text-[10px] tracking-[0.1em] uppercase">
            {tf('preview')}
          </span>
          {v.pinned ? (
            <div className="from-accent-soft to-surface border-accent/40 flex items-center gap-3 rounded-xl border bg-gradient-to-r p-3">
              <span className="bg-accent text-accent-foreground flex size-8 items-center justify-center rounded-lg">
                <MegaphoneIcon size={15} />
              </span>
              <span className="flex-1 text-sm font-semibold">
                {v.title || tf('titlePlaceholder')}
              </span>
              {v.needsAck ? <Button size="sm">{t('gotIt')}</Button> : null}
            </div>
          ) : null}
          <div className="border-border bg-surface flex flex-col gap-1 rounded-xl border p-3 text-sm">
            <span>
              <b>{tf('you')}</b> {v.needsAck ? tf('bellAsk') : tf('bellPost')}{' '}
              {v.title || tf('titlePlaceholder')}
            </span>
            <span className="text-subtle text-xs">
              {firstLine(v.body ?? '') || tf('bodyPlaceholder')}
            </span>
          </div>
          {v.emailAll ? (
            <div className="border-border bg-surface flex items-start gap-2 rounded-xl border p-3 text-sm">
              <MailIcon size={15} className="mt-0.5" />
              <span>{tf('emailNote', { count: reach.data?.people ?? 0 })}</span>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
