'use client';

import { useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  EmptyState,
  FileButton,
  formatBytes,
  Input,
  RichTextEditor,
  Select,
  Skeleton,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField } from '@kineticui/ui/form';
import { BookOpenIcon, ImageIcon, PaperclipIcon, XIcon } from '@kineticui/icons';
import { AudiencePicker, type AudienceGroup } from '@/features/announcements';
import { ROUTES } from '@/shared/constants/routes';
import {
  ANSWER_MAX,
  FILE_MAX_MB,
  FILE_TYPES,
  FILES_MAX,
  IMAGE_MAX_MB,
  IMAGE_TYPES,
  NOTE_MAX,
  REVIEW_MONTHS,
  TITLE_MAX,
  type KbKind,
  type KbSpace,
} from '../constants/knowledge.constants';
import {
  useEditEntry,
  useOwners,
  usePolicyOptions,
  useRemoveFile,
  useSaveEntry,
  useSpaces,
} from '../hooks/use-knowledge';
import { useFileUploads, useImageUpload, type UploadProblem } from '../hooks/use-uploads';
import {
  createEntryFormSchema,
  type EditEntry,
  type EntryFormValues,
} from '../schemas/knowledge.schema';

const NO_POLICY = 'none';

interface EntryFormScreenProps {
  id: string | null;
  space: KbSpace;
  kind: KbKind;
}

export function EntryFormScreen({ id, space, kind }: EntryFormScreenProps) {
  const t = useTranslations('knowledge.form');
  const spaces = useSpaces();
  const existing = useEditEntry(id);
  if (spaces.isPending || (id && existing.isPending)) {
    return <Skeleton className="m-7 h-[640px] rounded-2xl" />;
  }
  const entry = existing.data?.entry ?? null;
  const target = entry?.space ?? space;
  const canEdit = spaces.data?.spaces.find((s) => s.space === target)?.canEdit ?? false;
  if ((id && !entry) || !canEdit) {
    return (
      <div className="p-8">
        <EmptyState icon={<BookOpenIcon />} title={t('cannotEdit')} />
      </div>
    );
  }
  return (
    <EntryForm
      key={entry?.id ?? `new-${space}-${kind}`}
      entry={entry}
      space={target}
      kind={entry?.kind ?? kind}
    />
  );
}

function EntryForm({
  entry,
  space,
  kind,
}: {
  entry: EditEntry | null;
  space: KbSpace;
  kind: KbKind;
}) {
  const t = useTranslations('knowledge.form');
  const tk = useTranslations('knowledge');
  const router = useRouter();
  const save = useSaveEntry();
  const policies = usePolicyOptions();
  const owners = useOwners(space, true);
  const publish = useRef(false);
  const editorBox = useRef<HTMLDivElement>(null);
  const selection = useRef<Range | null>(null);
  const images = useImageUpload(space);
  const files = useFileUploads(entry?.id ?? null);
  const removeFile = useRemoveFile();

  const schema = useMemo(
    () =>
      createEntryFormSchema({
        titleRequired: t('errors.titleRequired'),
        titleTooLong: t('errors.titleTooLong', { max: TITLE_MAX }),
        answerRequired: t('errors.answerRequired'),
        answerTooLong: t('errors.answerTooLong', { max: ANSWER_MAX }),
        noteTooLong: t('errors.noteTooLong', { max: NOTE_MAX }),
        audienceRequired: t('errors.audienceRequired'),
      }),
    [t],
  );
  const form = useForm<EntryFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: entry?.id ?? null,
      space,
      kind,
      title: entry?.title ?? '',
      body: entry?.body ?? '',
      policyId: entry?.policyId ?? null,
      ownerId: entry?.ownerId ?? null,
      audienceAll: entry?.audienceAll ?? true,
      audience: entry?.audience.map((a) => ({ kind: a.kind, id: a.id })) ?? [],
      reviewMonths: String(entry?.reviewMonths ?? 6),
      note: '',
    },
  });
  const v = useWatch({ control: form.control });

  const problem = (p: UploadProblem, maxMb: number) =>
    toast.error(t(`uploadErrors.${p}`, { max: maxMb }));

  /** Remembers where the cursor was in the editor, so a picture lands there. */
  const keepSelection = () => {
    const sel = window.getSelection();
    const editable = editorBox.current?.querySelector('[contenteditable]');
    if (sel && sel.rangeCount > 0 && editable?.contains(sel.anchorNode)) {
      selection.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const insertImage = async ([file]: File[]) => {
    if (!file) return;
    const result = await images.upload(file);
    if ('problem' in result) {
      problem(result.problem, IMAGE_MAX_MB);
      return;
    }
    const editable = editorBox.current?.querySelector<HTMLElement>('[contenteditable]');
    if (!editable) return;
    editable.focus();
    const sel = window.getSelection();
    const range = selection.current ?? document.createRange();
    if (!selection.current) {
      range.selectNodeContents(editable);
      range.collapse(false);
    }
    sel?.removeAllRanges();
    sel?.addRange(range);
    // The editor hears the change through its input event and passes on the new HTML.
    document.execCommand('insertImage', false, result.src);
  };

  const addFiles = async (picked: File[]) => {
    const p = await files.upload(picked);
    if (p) problem(p, FILE_MAX_MB);
    else toast.success(t('filesAdded', { count: picked.length }));
  };

  const submit = async (values: EntryFormValues) => {
    const result = await save.mutateAsync({ values, publish: publish.current });
    if (!result.ok) {
      const key = `errors.${result.code}` as Parameters<typeof tk>[0];
      toast.error(tk.has(key) ? tk(key) : tk('errors.failed'));
      return;
    }
    if (publish.current) {
      toast.success(t('published'));
      router.push(ROUTES.knowledgeEntry(result.data.id));
    } else if (!entry) {
      // Files can be attached once the entry exists.
      toast.success(kind === 'article' ? t('draftSaved') : t('draftSavedAddFile'));
      router.replace(ROUTES.editKnowledgeEntry(result.data.id));
    } else {
      toast.success(t('draftSaved'));
      form.setValue('note', '');
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          {entry ? t('editTitle', { kind: tk(`kinds.${kind}`) }) : t(`newTitle.${kind}`)}
        </h1>
        <p className="text-muted mt-1">{t('subtitle', { space: tk(`spaces.${space}.name`) })}</p>
      </header>
      <Form form={form} onSubmit={submit}>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
            <FormField name="title" label={kind === 'faq' ? t('question') : t('title')} required>
              {(field) => <Input {...field} maxLength={TITLE_MAX} />}
            </FormField>

            {kind === 'article' ? (
              <FormField name="body" label={t('body')}>
                {(field) => (
                  <div ref={editorBox} className="flex flex-col gap-2">
                    <div onKeyUp={keepSelection} onMouseUp={keepSelection}>
                      <RichTextEditor
                        defaultValue={entry?.body ?? ''}
                        onChange={(html) => field.onChange(html)}
                        placeholder={t('bodyPlaceholder')}
                        minHeight={360}
                      />
                    </div>
                    <FileButton
                      onFiles={insertImage}
                      accept={IMAGE_TYPES.join(',')}
                      disabled={images.busy}
                    >
                      {({ open }) => (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="self-start"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={open}
                          disabled={images.busy}
                        >
                          <ImageIcon size={14} aria-hidden />{' '}
                          {images.busy ? t('uploading') : t('addPicture')}
                        </Button>
                      )}
                    </FileButton>
                  </div>
                )}
              </FormField>
            ) : (
              <FormField
                name="body"
                label={kind === 'faq' ? t('answer') : t('description')}
                description={kind === 'faq' ? t('answerHint') : t('descriptionHint')}
                required={kind === 'faq'}
              >
                {(field) => (
                  <Textarea
                    {...field}
                    rows={kind === 'faq' ? 5 : 3}
                    maxLength={kind === 'faq' ? ANSWER_MAX : 2000}
                  />
                )}
              </FormField>
            )}

            {kind !== 'faq' ? (
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">
                  {kind === 'file' ? t('theFile') : t('attachments')}
                </span>
                {entry ? (
                  <>
                    {entry.files.length > 0 ? (
                      <ul className="flex flex-wrap gap-2">
                        {entry.files.map((f) => (
                          <li
                            key={f.id}
                            className="bg-surface-raised flex items-center gap-2 rounded-full py-1 ps-3 pe-1 text-sm"
                          >
                            <PaperclipIcon size={13} aria-hidden /> {f.name}
                            <span className="text-subtle text-xs">{formatBytes(f.size)}</span>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={t('removeFile', { name: f.name })}
                              onClick={() => removeFile.mutate(f.id)}
                            >
                              <XIcon size={13} aria-hidden />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {entry.files.length < FILES_MAX ? (
                      <FileButton
                        onFiles={addFiles}
                        accept={FILE_TYPES.join(',')}
                        multiple={kind !== 'file'}
                        disabled={files.busy}
                      >
                        {({ open }) => (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="self-start"
                            onClick={open}
                            disabled={files.busy}
                          >
                            <PaperclipIcon size={14} aria-hidden />{' '}
                            {files.busy ? t('uploading') : t('attach')}
                          </Button>
                        )}
                      </FileButton>
                    ) : null}
                    <span className="text-subtle text-xs">
                      {t('fileHint', { max: FILE_MAX_MB })}
                    </span>
                  </>
                ) : (
                  <span className="text-subtle text-sm">{t('saveFirst')}</span>
                )}
              </div>
            ) : null}
          </section>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-5">
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-display text-[15px] font-semibold">{t('who')}</h2>
              <FormField name="audience">
                {(field) => (
                  <AudiencePicker
                    all={v.audienceAll ?? true}
                    onAllChange={(next) =>
                      form.setValue('audienceAll', next, { shouldDirty: true })
                    }
                    value={(field.value ?? []) as AudienceGroup[]}
                    onChange={field.onChange}
                  />
                )}
              </FormField>
            </section>
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <h2 className="font-display text-[15px] font-semibold">{t('fresh')}</h2>
              <FormField name="reviewMonths" label={t('reviewEvery')} description={t('reviewHint')}>
                {(field) => (
                  <Select
                    id={field.id}
                    aria-label={t('reviewEvery')}
                    value={field.value}
                    onValueChange={field.onChange}
                    options={REVIEW_MONTHS.map((m) => ({
                      value: String(m),
                      label: t('months', { count: m }),
                    }))}
                  />
                )}
              </FormField>
              <FormField name="ownerId" label={t('owner')}>
                {(field) => (
                  <Select
                    id={field.id}
                    aria-label={t('owner')}
                    value={field.value ?? ''}
                    placeholder={t('ownerYou')}
                    onValueChange={field.onChange}
                    options={(owners.data?.options ?? []).map((o) => ({
                      value: o.id,
                      label: o.name,
                    }))}
                  />
                )}
              </FormField>
              <FormField name="policyId" label={t('policy')}>
                {(field) => (
                  <Select
                    id={field.id}
                    aria-label={t('policy')}
                    value={field.value ?? NO_POLICY}
                    onValueChange={(next) => field.onChange(next === NO_POLICY ? null : next)}
                    options={[
                      { value: NO_POLICY, label: t('noPolicy') },
                      ...(policies.data?.options ?? []).map((p) => ({
                        value: p.id,
                        label: p.name,
                      })),
                    ]}
                  />
                )}
              </FormField>
            </section>
            <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
              <FormField
                name="note"
                label={t('note')}
                description={t('noteHint', { version: (entry?.version ?? 0) + 1 })}
              >
                {(field) => (
                  <Input {...field} maxLength={NOTE_MAX} placeholder={t('notePlaceholder')} />
                )}
              </FormField>
            </section>
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => router.back()}>
                {t('cancel')}
              </Button>
              <Button
                type="submit"
                variant="outline"
                disabled={save.isPending}
                onClick={() => {
                  publish.current = false;
                }}
              >
                {t('saveDraft')}
              </Button>
              <Button
                type="submit"
                disabled={save.isPending || images.busy || files.busy}
                onClick={() => {
                  publish.current = true;
                }}
              >
                {t('publish')}
              </Button>
            </div>
          </aside>
        </div>
      </Form>
    </div>
  );
}
