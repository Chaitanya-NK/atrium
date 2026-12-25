'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { KIND_ORDER, REQUEST_DETAILS_MAX, REQUEST_REASON_MAX } from '../constants/assets.constants';
import { AssetRequestKind } from '../enums/assets.enums';
import { useCreateRequest } from '../hooks/use-assets';
import { requestFormSchema, type MyAsset, type RequestFormInput } from '../schemas/assets.schema';

const FIELD_RULES = {
  details_invalid: 'details',
  reason_too_long: 'reason',
  kind_required: 'assetKind',
} as const satisfies Record<string, keyof RequestFormInput>;

interface RequestDialogProps {
  /** null: closed. 'new': ask for something. An asset: report a problem with it. */
  target: 'new' | MyAsset | null;
  onClose: () => void;
}

/** Ask IT for something, or tell IT something's wrong with what you have. */
export function RequestDialog({ target, onClose }: RequestDialogProps) {
  const t = useTranslations('assets.request');
  const tk = useTranslations('assets.kind');
  const create = useCreateRequest();
  const [failure, setFailure] = useState<string | null>(null);
  const problem = target !== null && target !== 'new' ? target : null;

  const schema = useMemo(
    () =>
      requestFormSchema({
        kindRequired: t('errors.kindRequired'),
        detailsRequired: problem ? t('errors.problemRequired') : t('errors.detailsRequired'),
        detailsTooLong: t('errors.tooLong', { max: REQUEST_DETAILS_MAX }),
        reasonTooLong: t('errors.tooLong', { max: REQUEST_REASON_MAX }),
      }),
    [t, problem],
  );
  const form = useForm<RequestFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: problem ? AssetRequestKind.Problem : AssetRequestKind.New,
      assetKind: '',
      assetId: problem?.id ?? '',
      details: '',
      reason: '',
    },
  });

  async function onSubmit(values: RequestFormInput) {
    setFailure(null);
    const result = await create.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(problem ? t('reported') : t('sent'));
    onClose();
  }

  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {problem ? t('problemTitle', { tag: problem.tag, name: problem.name }) : t('newTitle')}
          </DialogTitle>
          <DialogDescription>{problem ? t('problemSubtitle') : t('newSubtitle')}</DialogDescription>
        </DialogHeader>
        {failure ? (
          <p
            role="alert"
            className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
          >
            {failure}
          </p>
        ) : null}
        <Form form={form} onSubmit={onSubmit}>
          {problem ? (
            <FormField name="details" label={t('whatsWrong')} required>
              {(field) => (
                <Textarea
                  {...field}
                  rows={3}
                  maxLength={REQUEST_DETAILS_MAX}
                  placeholder={t('whatsWrongPlaceholder')}
                />
              )}
            </FormField>
          ) : (
            <>
              <FormField name="assetKind" label={t('kind')} required>
                {(field) => (
                  <Select
                    id={field.id}
                    aria-label={t('kind')}
                    placeholder={t('kindPlaceholder')}
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                    options={KIND_ORDER.map((k) => ({ value: k, label: tk(k) }))}
                  />
                )}
              </FormField>
              <FormField name="details" label={t('what')} required>
                {(field) => (
                  <Input
                    {...field}
                    maxLength={REQUEST_DETAILS_MAX}
                    placeholder={t('whatPlaceholder')}
                    autoComplete="off"
                  />
                )}
              </FormField>
              <FormField name="reason" label={t('why')}>
                {(field) => (
                  <Textarea
                    {...field}
                    rows={2}
                    maxLength={REQUEST_REASON_MAX}
                    placeholder={t('whyPlaceholder')}
                  />
                )}
              </FormField>
            </>
          )}
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('sending')} successLabel={t('sentShort')}>
              {problem ? t('report') : t('send')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
