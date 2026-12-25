'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
  CurrencyInput,
  DatePicker,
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
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import {
  ASSET_NAME_MAX,
  ASSET_NOTES_MAX,
  ASSET_SERIAL_MAX,
  ASSET_SPECS_MAX,
  HANDED_WITH_MAX,
  KIND_ORDER,
} from '../constants/assets.constants';
import { AssetKind } from '../enums/assets.enums';
import { useAssetOptions, useSaveAsset } from '../hooks/use-assets';
import { assetFormSchema, type AssetDetail, type AssetFormInput } from '../schemas/assets.schema';

/** The office select can't hold an empty value. */
const NO_OFFICE = 'none';

/** Rules the database checks that belong to one field: the message goes under that field. */
const FIELD_RULES = {
  tag_invalid: 'tag',
  tag_taken: 'tag',
  name_invalid: 'name',
  serial_too_long: 'serial',
  serial_taken: 'serial',
  specs_too_long: 'specs',
  notes_too_long: 'notes',
  location_not_found: 'locationId',
  cost_invalid: 'cost',
  purchased_in_future: 'purchasedOn',
  warranty_before_purchase: 'warrantyUntil',
  employee_not_active: 'assignTo',
  date_required: 'assignedOn',
  date_in_future: 'assignedOn',
  handed_with_too_long: 'handedWith',
} as const satisfies Record<string, keyof AssetFormInput>;

interface AssetFormDialogProps {
  /** null: add an asset. */
  asset: AssetDetail | null;
  today: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Add an asset (and hand it to someone straight away if you like), or change its details. */
export function AssetFormDialog({ asset, today, open, onOpenChange }: AssetFormDialogProps) {
  const t = useTranslations('assets.form');
  const tk = useTranslations('assets.kind');
  const locale = useLocale();
  const save = useSaveAsset();
  const options = useAssetOptions(open);
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      assetFormSchema({
        tagInvalid: t('errors.tagInvalid'),
        tagWrongKind: t('errors.tagWrongKind'),
        nameRequired: t('errors.nameRequired'),
        nameTooLong: t('errors.nameTooLong', { max: ASSET_NAME_MAX }),
        serialTooLong: t('errors.serialTooLong', { max: ASSET_SERIAL_MAX }),
        specsTooLong: t('errors.specsTooLong', { max: ASSET_SPECS_MAX }),
        notesTooLong: t('errors.notesTooLong', { max: ASSET_NOTES_MAX }),
        costInvalid: t('errors.costInvalid'),
        warrantyBeforePurchase: t('errors.warrantyBeforePurchase'),
        assignedOnRequired: t('errors.assignedOnRequired'),
        handedWithTooLong: t('errors.handedWithTooLong', { max: HANDED_WITH_MAX }),
      }),
    [t],
  );
  const defaults: AssetFormInput = {
    assetId: asset?.id ?? '',
    kind: asset?.kind ?? AssetKind.Laptop,
    tag: asset?.tag ?? '',
    name: asset?.name ?? '',
    serial: asset?.serial ?? '',
    specs: asset?.specs ?? '',
    locationId: asset?.locationId ?? '',
    purchasedOn: asset?.purchasedOn ?? '',
    cost: asset?.cost ?? null,
    warrantyUntil: asset?.warrantyUntil ?? '',
    notes: asset?.notes ?? '',
    assignTo: '',
    assignedOn: today,
    handedWith: '',
  };
  const form = useForm<AssetFormInput>({ resolver: zodResolver(schema), defaultValues: defaults });
  const [kind, assignTo] = useWatch({ control: form.control, name: ['kind', 'assignTo'] });

  // A new asset gets the next free tag of its kind, until IT types their own.
  const nextTags = options.data?.nextTags;
  useEffect(() => {
    if (!asset && nextTags && form.getValues('tag') === '') {
      form.setValue('tag', nextTags[form.getValues('kind')]);
    }
  }, [asset, nextTags, form]);
  function chooseKind(next: AssetKind) {
    form.setValue('kind', next);
    const current = form.getValues('tag');
    if (!asset && nextTags && (current === '' || Object.values(nextTags).includes(current))) {
      form.setValue('tag', nextTags[next]);
    }
  }

  const people = (options.data?.people ?? []).map((p) => ({
    value: p.id,
    label: t('personOption', { name: p.name, title: p.title, count: p.assets }),
  }));
  const offices = [
    { value: NO_OFFICE, label: t('noOffice') },
    ...(options.data?.locations ?? []).map((l) => ({ value: l.id, label: l.name })),
  ];

  function handleOpenChange(next: boolean) {
    if (!next) {
      form.reset(defaults);
      setFailure(null);
    }
    onOpenChange(next);
  }

  async function onSubmit(values: AssetFormInput) {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    const tagNow = values.tag.trim().toUpperCase();
    if (asset) toast.success(t('saved', { tag: tagNow }));
    else if (values.assignTo) {
      const who = options.data?.people.find((p) => p.id === values.assignTo)?.name ?? '';
      toast.success(t('addedAndAssigned', { tag: tagNow, name: who }));
    } else toast.success(t('added', { tag: tagNow }));
    handleOpenChange(false);
  }

  const date = (field: { id: string; value: string; onChange: (v: string) => void }) => (
    <DatePicker
      id={field.id}
      locale={locale}
      placeholder={t('datePlaceholder')}
      value={field.value ? fromDateOnly(field.value) : undefined}
      onValueChange={(d) => field.onChange(d ? toDateOnly(d) : '')}
    />
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{asset ? t('editTitle', { tag: asset.tag }) : t('addTitle')}</DialogTitle>
          <DialogDescription>{asset ? t('editSubtitle') : t('addSubtitle')}</DialogDescription>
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
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <FormField name="kind" label={t('kind')} required>
              {(field) => (
                <Select
                  id={field.id}
                  aria-label={t('kind')}
                  value={field.value}
                  onValueChange={(v) => chooseKind(v as AssetKind)}
                  options={KIND_ORDER.map((k) => ({ value: k, label: tk(k) }))}
                />
              )}
            </FormField>
            <FormField name="tag" label={t('tag')} required>
              {(field) => (
                <Input {...field} className="font-mono" autoComplete="off" maxLength={7} />
              )}
            </FormField>
          </div>
          <FormField name="name" label={t('name')} required>
            {(field) => (
              <Input
                {...field}
                maxLength={ASSET_NAME_MAX}
                placeholder={t(`namePlaceholder.${kind}`)}
                autoComplete="off"
              />
            )}
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="serial" label={t('serial')}>
              {(field) => (
                <Input
                  {...field}
                  className="font-mono"
                  maxLength={ASSET_SERIAL_MAX}
                  autoComplete="off"
                />
              )}
            </FormField>
            <FormField name="specs" label={t('specs')}>
              {(field) => (
                <Input
                  {...field}
                  maxLength={ASSET_SPECS_MAX}
                  placeholder={t('specsPlaceholder')}
                  autoComplete="off"
                />
              )}
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="locationId" label={t('office')}>
              {(field) => (
                <Select
                  id={field.id}
                  aria-label={t('office')}
                  value={field.value || NO_OFFICE}
                  onValueChange={(v) => field.onChange(v === NO_OFFICE ? '' : v)}
                  options={offices}
                />
              )}
            </FormField>
            <FormField name="cost" label={t('cost')}>
              {(field) => (
                <CurrencyInput
                  aria-label={t('cost')}
                  currency="INR"
                  selectable={false}
                  value={field.value}
                  onValueChange={(v) => field.onChange(v)}
                  min={0}
                  placeholder="0"
                />
              )}
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="purchasedOn" label={t('purchasedOn')}>
              {date}
            </FormField>
            <FormField name="warrantyUntil" label={t('warrantyUntil')}>
              {date}
            </FormField>
          </div>
          <FormField name="notes" label={t('notes')} description={t('notesHint')}>
            {(field) => <Textarea {...field} rows={2} maxLength={ASSET_NOTES_MAX} />}
          </FormField>

          {asset ? null : (
            <fieldset className="border-border flex flex-col gap-3 rounded-2xl border p-4">
              <legend className="px-1 text-sm font-semibold">{t('assignNow')}</legend>
              <FormField name="assignTo" label={t('person')}>
                {(field) => (
                  <Combobox
                    aria-label={t('person')}
                    options={people}
                    value={field.value}
                    onValueChange={(id) => field.onChange(id)}
                    placeholder={t('personPlaceholder')}
                    searchPlaceholder={t('searchPeople')}
                    emptyText={t('noPeople')}
                  />
                )}
              </FormField>
              {assignTo ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField name="assignedOn" label={t('assignedOn')} required>
                    {date}
                  </FormField>
                  <FormField name="handedWith" label={t('handedWith')}>
                    {(field) => (
                      <Input
                        {...field}
                        maxLength={HANDED_WITH_MAX}
                        placeholder={t('handedWithPlaceholder')}
                        autoComplete="off"
                      />
                    )}
                  </FormField>
                </div>
              ) : (
                <p className="text-subtle text-sm">{t('intoStock')}</p>
              )}
            </fieldset>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="ghost" type="button" onClick={() => handleOpenChange(false)}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('savedShort')}>
              {asset ? t('save') : assignTo ? t('addAndAssign') : t('add')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
