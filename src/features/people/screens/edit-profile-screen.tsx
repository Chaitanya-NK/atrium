'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Field, Input, Skeleton, Switch, Textarea } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import { UserIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import {
  PROFILE_LIMITS,
  PROFILE_UPDATE_RULES,
  PRONOUN_SUGGESTIONS,
} from '../constants/people.constants';
import { useMyProfile, useUpdateMyProfile } from '../hooks/use-my-profile';
import { EditProfileSchema, type EditProfileInput, type MyProfile } from '../schemas/people.schema';

type SaveError = (typeof PROFILE_UPDATE_RULES)[number] | 'generic';
const isRule = (code: string): code is (typeof PROFILE_UPDATE_RULES)[number] =>
  (PROFILE_UPDATE_RULES as readonly string[]).includes(code);

const LINK_FIELDS = ['linkedin', 'github', 'x', 'website'] as const;

export function EditProfileScreen() {
  const t = useTranslations('people.editProfile');
  const mine = useMyProfile();

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-7 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {mine.data ? (
          <Link
            href={ROUTES.person(mine.data.employeeId)}
            className="text-accent text-sm hover:underline"
          >
            {t('viewProfile')}
          </Link>
        ) : null}
      </header>

      {mine.isPending ? (
        <Skeleton className="h-[520px] rounded-2xl" />
      ) : mine.data ? (
        <ProfileForm profile={mine.data} />
      ) : (
        <EmptyState icon={<UserIcon />} title={t('errors.generic')} />
      )}
    </div>
  );
}

function ProfileForm({ profile }: { profile: MyProfile }) {
  const t = useTranslations('people.editProfile');
  const tl = useTranslations('people.about.links');
  const save = useUpdateMyProfile();
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const form = useForm<EditProfileInput>({
    resolver: zodResolver(EditProfileSchema),
    defaultValues: profile.form,
  });
  const { errors, isDirty } = form.formState;
  const bio = useWatch({ control: form.control, name: 'bio' });

  const onSubmit = form.handleSubmit((values) => {
    setSaveError(null);
    save.mutate(values, {
      onSuccess: (result) => {
        if (result.ok) {
          form.reset(values); // the saved values become the new "clean" state
          setSavedAt(Date.now());
        } else {
          setSaveError(isRule(result.code) ? result.code : 'generic');
        }
      },
      onError: () => setSaveError('generic'),
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
        <h2 className="text-[15px] font-semibold">{t('contact')}</h2>
        <Field
          label={t('phone')}
          htmlFor="phone"
          error={errors.phone ? t('errors.phone') : undefined}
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
      </section>

      <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
        <h2 className="text-[15px] font-semibold">{t('aboutYou')}</h2>
        <Field
          label={t('pronouns')}
          htmlFor="pronouns"
          error={errors.pronouns ? t('errors.pronouns') : undefined}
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
        <Field label={t('bio')} htmlFor="bio" error={errors.bio ? t('errors.bio') : undefined}>
          <Textarea
            id="bio"
            rows={4}
            maxLength={PROFILE_LIMITS.bio}
            placeholder={t('bioPlaceholder')}
            {...form.register('bio')}
          />
          <span className="text-subtle self-end font-mono text-xs">
            {bio.length} / {PROFILE_LIMITS.bio}
          </span>
        </Field>
      </section>

      <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
        <h2 className="text-[15px] font-semibold">{t('links')}</h2>
        {LINK_FIELDS.map((name) => (
          <Field
            key={name}
            label={tl(name)}
            htmlFor={name}
            error={errors[name] ? t('errors.link') : undefined}
          >
            <Input
              id={name}
              type="url"
              inputMode="url"
              placeholder="https://"
              invalid={!!errors[name]}
              {...form.register(name)}
            />
          </Field>
        ))}
      </section>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={!isDirty} loading={save.isPending}>
          {t('save')}
        </Button>
        {saveError ? <span className="text-danger text-sm">{t(`errors.${saveError}`)}</span> : null}
        {savedAt && !isDirty ? (
          <span className={cn('text-accent text-sm')}>{t('saved')}</span>
        ) : null}
      </div>
    </form>
  );
}
