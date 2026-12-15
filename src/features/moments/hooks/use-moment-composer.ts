'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MomentKind } from '../enums/moment.enums';
import { MomentBodySchema, type MomentBodyInput } from '../schemas/moment.schema';
import type { ComposerDraft } from '../types/moment.types';
import { useMomentImagePicker } from './use-moment-image-picker';
import { useCreateMoment } from './use-moment-mutations';

/** Everything the composer knows. The component only lays it out. */
export function useMomentComposer(draft?: ComposerDraft) {
  const create = useCreateMoment();
  const picker = useMomentImagePicker();
  const form = useForm<MomentBodyInput>({
    resolver: zodResolver(MomentBodySchema),
    defaultValues: { body: draft?.body ?? '' },
  });
  const body = useWatch({ control: form.control, name: 'body' });

  const [kind, setKind] = useState<MomentKind>(draft?.kind ?? MomentKind.Post);
  const [taggedIds, setTaggedIds] = useState<string[]>(draft?.taggedIds ?? []);
  const [showTags, setShowTags] = useState((draft?.taggedIds.length ?? 0) > 0);
  const [kudosToId, setKudosToId] = useState<string | null>(draft?.kudosToId ?? null);
  const [kudosValue, setKudosValue] = useState<string | null>(null);

  const isKudos = kind === MomentKind.Kudos;
  const isAnnouncement = kind === MomentKind.Announcement;
  const hasContent = body.trim() !== '' || picker.uploadIds.length > 0;
  const kudosComplete =
    !isKudos || (kudosToId !== null && kudosValue !== null && body.trim() !== '');
  const canPost = hasContent && kudosComplete && !picker.isUploading && !create.isPending;

  function reset() {
    form.reset({ body: '' });
    picker.reset();
    setKind(MomentKind.Post);
    setTaggedIds([]);
    setShowTags(false);
    setKudosToId(null);
    setKudosValue(null);
  }

  const submit = form.handleSubmit((values) =>
    create.mutate(
      {
        kind,
        body: values.body,
        uploadIds: picker.uploadIds,
        taggedIds,
        kudosToId: isKudos ? kudosToId : null,
        kudosValue: isKudos ? kudosValue : null,
      },
      { onSuccess: reset },
    ),
  );

  return {
    form,
    body,
    picker,
    create,
    isKudos,
    isAnnouncement,
    /** Clicking the active mode again goes back to a normal post. */
    toggleKind: (next: MomentKind) =>
      setKind((current) => (current === next ? MomentKind.Post : next)),
    taggedIds,
    setTaggedIds,
    showTags,
    toggleTags: () => setShowTags((open) => !open),
    kudosToId,
    setKudosToId,
    kudosValue,
    setKudosValue,
    canPost,
    submit,
  };
}
