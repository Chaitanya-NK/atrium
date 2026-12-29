'use client';

import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog } from 'radix-ui';
import { useTranslations } from 'next-intl';
import {
  Button,
  Field,
  Input,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { XIcon } from '@kineticui/icons';
import { ChatAppLogo, LINK_LOGOS, LinkLogo, MeetingLogo, meetingLogo } from '@/shared/icons/brands';
import { PROFILE_LIMITS, PRONOUN_SUGGESTIONS } from '../constants/people.constants';
import { ChatApp, ProfileSection } from '../enums/profile.enums';
import { useSectionSaver } from '../hooks/use-my-profile';
import {
  ContactSchema,
  IntroSchema,
  LinksSchema,
  type ContactInput,
  type IntroInput,
  type LinksInput,
  type ProfileDetails,
} from '../schemas/people.schema';
import { toContactForm, toIntroForm, toLinksForm } from '../utils/profile.utils';
import { EditButton } from './edit-button';

const HEADER_TABS = [ProfileSection.Intro, ProfileSection.Contact, ProfileSection.Links] as const;
const CHAT_APPS = [ChatApp.Slack, ChatApp.Teams, ChatApp.GoogleChat, ChatApp.Mattermost] as const;
const LINK_FIELDS = [
  { name: 'linkedinUrl', label: 'linkedin' },
  { name: 'githubUrl', label: 'github' },
  { name: 'xUrl', label: 'x' },
  { name: 'websiteUrl', label: 'website' },
] as const;

interface EditorProps {
  employeeId: string;
  details: ProfileDetails;
}

export function ProfileHeaderEditor({ employeeId, details }: EditorProps) {
  const t = useTranslations('people.edit');
  const [open, setOpen] = useState(false);

  return (
    <>
      <EditButton label={t('editHeader')} onClick={() => setOpen(true)} />
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
          <Dialog.Content
            aria-describedby={undefined}
            className="border-border bg-surface fixed top-1/2 left-1/2 z-50 flex max-h-[88vh] w-[min(94vw,560px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl border p-5 outline-none"
          >
            <div className="flex items-center">
              <Dialog.Title className="text-[15px] font-semibold">{t('editHeader')}</Dialog.Title>
              <Dialog.Close
                aria-label={t('cancel')}
                className="text-subtle hover:bg-surface-raised ml-auto rounded-lg p-1.5"
              >
                <XIcon size={16} />
              </Dialog.Close>
            </div>
            <Tabs defaultValue={ProfileSection.Intro} variant="pill">
              <TabsList className="self-start">
                {HEADER_TABS.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    {t(`tabs.${tab}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value={ProfileSection.Intro}>
                <IntroForm employeeId={employeeId} details={details} />
              </TabsContent>
              <TabsContent value={ProfileSection.Contact}>
                <ContactForm employeeId={employeeId} details={details} />
              </TabsContent>
              <TabsContent value={ProfileSection.Links}>
                <LinksForm employeeId={employeeId} details={details} />
              </TabsContent>
            </Tabs>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

function SaveRow({
  isDirty,
  saver,
}: {
  isDirty: boolean;
  saver: ReturnType<typeof useSectionSaver>;
}) {
  const t = useTranslations('people.edit');
  return (
    <div className="flex items-center gap-3 pt-1">
      <Button type="submit" disabled={!isDirty} loading={saver.isPending}>
        {t('save')}
      </Button>
      {saver.error ? (
        <span className="text-danger text-sm">{t(`errors.${saver.error}`)}</span>
      ) : null}
      {saver.saved && !isDirty ? <span className="text-accent text-sm">{t('saved')}</span> : null}
    </div>
  );
}

function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-full border px-3 py-1 text-xs transition-colors',
            value === option.value
              ? 'border-accent bg-accent text-accent-foreground'
              : 'border-border bg-surface-raised hover:border-accent/50',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function IntroForm({ employeeId, details }: EditorProps) {
  const t = useTranslations('people.edit');
  const saver = useSectionSaver(employeeId);
  const form = useForm<IntroInput>({
    resolver: zodResolver(IntroSchema),
    defaultValues: toIntroForm(details),
  });
  const { errors, isDirty } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    saver.save({ section: ProfileSection.Intro, data: values }, () => form.reset(values)),
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field
        label={t('preferredName')}
        hint={t('preferredNameHint')}
        htmlFor="preferredName"
        error={errors.preferredName ? t('errors.fieldLength') : undefined}
      >
        <Input
          id="preferredName"
          maxLength={PROFILE_LIMITS.preferredName}
          {...form.register('preferredName')}
        />
      </Field>
      <Field
        label={t('pronouns')}
        htmlFor="pronouns"
        error={errors.pronouns ? t('errors.fieldLength') : undefined}
      >
        <Input
          id="pronouns"
          placeholder={t('pronounsPlaceholder')}
          maxLength={PROFILE_LIMITS.pronouns}
          {...form.register('pronouns')}
        />
        <div className="flex flex-wrap gap-1.5">
          {PRONOUN_SUGGESTIONS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => form.setValue('pronouns', p, { shouldDirty: true })}
              className="border-border text-muted hover:border-accent/50 hover:text-foreground rounded-full border px-2.5 py-0.5 text-xs"
            >
              {p}
            </button>
          ))}
        </div>
      </Field>
      <Field
        label={t('bio')}
        htmlFor="bio"
        error={errors.bio ? t('errors.fieldLength') : undefined}
      >
        <Input
          id="bio"
          placeholder={t('bioPlaceholder')}
          maxLength={PROFILE_LIMITS.bio}
          {...form.register('bio')}
        />
      </Field>
      <SaveRow isDirty={isDirty} saver={saver} />
    </form>
  );
}

function ContactForm({ employeeId, details }: EditorProps) {
  const t = useTranslations('people.edit');
  const tc = useTranslations('people.card');
  const saver = useSectionSaver(employeeId);
  const form = useForm<ContactInput>({
    resolver: zodResolver(ContactSchema),
    defaultValues: toContactForm(details),
  });
  const { errors, isDirty } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    saver.save({ section: ProfileSection.Contact, data: values }, () => form.reset(values)),
  );

  const meetingUrl = useWatch({ control: form.control, name: 'meetingUrl' });

  const chatOptions = [
    { value: '' as const, label: t('chatNone') },
    ...CHAT_APPS.map((app) => ({
      value: app,
      label: (
        <span className="flex items-center gap-1.5">
          <ChatAppLogo app={app} size={12} />
          {tc(`chatApps.${app}`)}
        </span>
      ),
    })),
  ];

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field
        label={t('phone')}
        htmlFor="phone"
        error={errors.phone ? t('errors.fieldPhone') : undefined}
      >
        <Input
          id="phone"
          type="tel"
          autoComplete="tel"
          placeholder={t('phonePlaceholder')}
          invalid={!!errors.phone}
          {...form.register('phone')}
        />
      </Field>
      <Controller
        control={form.control}
        name="sharePhone"
        render={({ field }) => (
          <Switch
            label={t('sharePhone')}
            description={t('sharePhoneHint')}
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />

      <Field label={t('chatApp')}>
        <Controller
          control={form.control}
          name="chatApp"
          render={({ field }) => (
            <Chips
              label={t('chatApp')}
              options={chatOptions}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </Field>
      <Field
        label={t('chatHandle')}
        htmlFor="chatHandle"
        error={errors.chatHandle ? t('errors.fieldChat') : undefined}
      >
        <Input
          id="chatHandle"
          placeholder={t('chatHandlePlaceholder')}
          maxLength={PROFILE_LIMITS.chatHandle}
          invalid={!!errors.chatHandle}
          {...form.register('chatHandle')}
        />
      </Field>
      <Field
        label={t('meetingUrl')}
        htmlFor="meetingUrl"
        error={errors.meetingUrl ? t('errors.fieldLink') : undefined}
      >
        <Input
          id="meetingUrl"
          type="url"
          inputMode="url"
          placeholder={t('urlPlaceholder')}
          invalid={!!errors.meetingUrl}
          leading={
            meetingUrl && meetingLogo(meetingUrl) ? (
              <MeetingLogo url={meetingUrl} size={14} className="text-subtle" />
            ) : undefined
          }
          {...form.register('meetingUrl')}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t('homeCity')}
          htmlFor="homeCity"
          error={errors.homeCity ? t('errors.fieldLength') : undefined}
        >
          <Input
            id="homeCity"
            placeholder={t('homeCityPlaceholder')}
            maxLength={PROFILE_LIMITS.homeCity}
            {...form.register('homeCity')}
          />
        </Field>
        <Field
          label={t('desk')}
          htmlFor="desk"
          error={errors.desk ? t('errors.fieldLength') : undefined}
        >
          <Input
            id="desk"
            placeholder={t('deskPlaceholder')}
            maxLength={PROFILE_LIMITS.desk}
            {...form.register('desk')}
          />
        </Field>
      </div>
      <SaveRow isDirty={isDirty} saver={saver} />
    </form>
  );
}

function LinksForm({ employeeId, details }: EditorProps) {
  const t = useTranslations('people.edit');
  const tc = useTranslations('people.card');
  const saver = useSectionSaver(employeeId);
  const form = useForm<LinksInput>({
    resolver: zodResolver(LinksSchema),
    defaultValues: toLinksForm(details),
  });
  const { errors, isDirty } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    saver.save({ section: ProfileSection.Links, data: values }, () => form.reset(values)),
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {LINK_FIELDS.map(({ name, label }) => (
        <Field
          key={name}
          label={tc(`links.${label}`)}
          htmlFor={name}
          error={errors[name] ? t('errors.fieldLink') : undefined}
        >
          <Input
            id={name}
            type="url"
            inputMode="url"
            placeholder={t('urlPlaceholder')}
            invalid={!!errors[name]}
            leading={
              LINK_LOGOS[label] ? (
                <LinkLogo link={label} size={14} className="text-subtle" />
              ) : undefined
            }
            {...form.register(name)}
          />
        </Field>
      ))}
      <SaveRow isDirty={isDirty} saver={saver} />
    </form>
  );
}
