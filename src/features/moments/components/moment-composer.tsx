'use client';

import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, Textarea } from '@kineticui/ui';
import { MOMENT_MAX_LENGTH } from '../constants/moments.constants';
import { useCreateMoment } from '../hooks/use-moment-mutations';
import { CreateMomentSchema, type CreateMomentInput } from '../schemas/moment.schema';

export function MomentComposer() {
  const t = useTranslations('moments');
  const create = useCreateMoment();
  const form = useForm<CreateMomentInput>({
    resolver: zodResolver(CreateMomentSchema),
    defaultValues: { body: '' },
  });
  const body = useWatch({ control: form.control, name: 'body' });

  const onSubmit = form.handleSubmit((values) =>
    create.mutate(values, { onSuccess: () => form.reset() }),
  );

  return (
    <form
      onSubmit={onSubmit}
      className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
    >
      <Textarea
        {...form.register('body')}
        rows={3}
        maxLength={MOMENT_MAX_LENGTH}
        placeholder={t('placeholder')}
      />
      <div className="flex items-center gap-3">
        <span className="text-subtle font-mono text-xs">
          {t('count', { count: body.length, max: MOMENT_MAX_LENGTH })}
        </span>
        {create.isError ? <span className="text-danger text-xs">{t('postFailed')}</span> : null}
        <Button
          type="submit"
          className="ml-auto"
          disabled={body.trim() === ''}
          loading={create.isPending}
        >
          {t('post')}
        </Button>
      </div>
    </form>
  );
}
