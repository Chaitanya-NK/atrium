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
  Select,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { firstName } from '@/shared/utils/string.utils';
import { ASSET_NOTE_MAX } from '../constants/assets.constants';
import { RequestDecision } from '../enums/assets.enums';
import { useDecideRequest } from '../hooks/use-assets';
import {
  decideFormSchema,
  type AssetRequest,
  type AssetSummary,
  type DecideFormInput,
} from '../schemas/assets.schema';

const FIELD_RULES = {
  wrong_kind: 'assetId',
  not_in_stock: 'assetId',
  note_required: 'note',
  note_too_long: 'note',
} as const satisfies Record<string, keyof DecideFormInput>;

interface DecideDialogProps {
  request: AssetRequest;
  /** null: closed. */
  decision: RequestDecision | null;
  /** For 'give': what's in stock of the kind they asked for. */
  stock: readonly AssetSummary[];
  onClose: () => void;
}

/** IT's answer to a request: give something from stock, repair, handled, or decline. */
export function DecideDialog({ request, decision, stock, onClose }: DecideDialogProps) {
  const t = useTranslations('assets.decide');
  const decide = useDecideRequest();
  const [failure, setFailure] = useState<string | null>(null);
  const name = firstName(request.person?.name ?? '');

  const schema = useMemo(
    () =>
      decideFormSchema({
        assetRequired: t('errors.assetRequired'),
        noteRequired: t('errors.note_required'),
        noteTooLong: t('errors.note_too_long', { max: ASSET_NOTE_MAX }),
      }),
    [t],
  );
  const form = useForm<DecideFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      requestId: request.id,
      decision: decision ?? RequestDecision.Decline,
      assetId: stock[0]?.id ?? '',
      note: '',
    },
  });

  async function onSubmit(values: DecideFormInput) {
    setFailure(null);
    const result = await decide.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    const given = stock.find((a) => a.id === values.assetId);
    toast.success(
      t(`done.${values.decision}`, { name, tag: given?.tag ?? request.asset?.tag ?? '' }),
    );
    onClose();
  }

  if (!decision) return null;
  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t(`${decision}.title`, { name })}</DialogTitle>
          <DialogDescription>
            {request.asset && decision !== RequestDecision.Give
              ? `${request.asset.tag} · ${request.asset.name}: “${request.details}”`
              : `“${request.details}”`}
          </DialogDescription>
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
          {decision === RequestDecision.Give ? (
            stock.length === 0 ? (
              <p className="border-warning/40 bg-warning-soft rounded-xl border px-4 py-3 text-sm">
                {t('give.noStock')}
              </p>
            ) : (
              <FormField name="assetId" label={t('give.asset')} required>
                {(field) => (
                  <Select
                    id={field.id}
                    aria-label={t('give.asset')}
                    value={field.value}
                    onValueChange={field.onChange}
                    options={stock.map((a) => ({
                      value: a.id,
                      label: `${a.tag} · ${a.name}`,
                      description: [a.specs, a.location].filter(Boolean).join(' · ') || undefined,
                    }))}
                  />
                )}
              </FormField>
            )
          ) : null}
          <FormField
            name="note"
            label={decision === RequestDecision.Decline ? t('reason') : t('note')}
            required={decision === RequestDecision.Decline}
            description={t(`${decision}.noteHint`)}
          >
            {(field) => (
              <Textarea
                {...field}
                rows={2}
                maxLength={ASSET_NOTE_MAX}
                placeholder={t(`${decision}.notePlaceholder`)}
              />
            )}
          </FormField>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <FormSubmit
              pendingLabel={t('saving')}
              successLabel={t('savedShort')}
              disabled={decision === RequestDecision.Give && stock.length === 0}
            >
              {t(`${decision}.submit`)}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
