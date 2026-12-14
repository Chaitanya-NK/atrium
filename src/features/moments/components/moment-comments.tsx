'use client';

import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useTranslations } from 'next-intl';
import { Avatar, Button, Input, Skeleton } from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { avatarColor } from '@/shared/utils/avatar.utils';
import { MOMENT_COMMENT_MAX_LENGTH } from '../constants/moments.constants';
import { useComposerOptions } from '../hooks/use-composer-options';
import { useAddComment, useDeleteComment, useMomentComments } from '../hooks/use-moment-detail';
import { CommentBodySchema, type CommentBodyInput } from '../schemas/moment.schema';

interface MomentCommentsProps {
  momentId: string;
  now: Date;
}

export function MomentComments({ momentId, now }: MomentCommentsProps) {
  const t = useTranslations('moments.detail');
  const format = useFormatter();
  const comments = useMomentComments(momentId);
  const remove = useDeleteComment(momentId);

  return (
    <section className="border-border flex flex-col gap-4 border-t pt-4">
      {comments.isPending ? (
        <Skeleton className="h-16 rounded-xl" />
      ) : comments.isError ? (
        <p className="text-danger text-sm">{t('commentsFailed')}</p>
      ) : comments.data.length === 0 ? (
        <p className="text-muted text-sm">{t('noComments')}</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {comments.data.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <Avatar alt={c.authorName} size="sm" color={avatarColor(c.authorEmployeeId)} />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="bg-surface-raised rounded-xl px-3 py-2.5">
                  <Link
                    href={ROUTES.person(c.authorEmployeeId)}
                    className="text-[13px] font-semibold hover:underline"
                  >
                    {c.authorName}
                  </Link>
                  <p className="mt-0.5 text-sm leading-normal break-words whitespace-pre-wrap">
                    {c.body}
                  </p>
                </div>
                <p className="text-muted flex gap-2 px-1 text-xs">
                  <span>{format.relativeTime(new Date(c.createdAt), now)}</span>
                  {c.isMine ? (
                    <>
                      <span aria-hidden>·</span>
                      <button
                        type="button"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate(c.id)}
                        className="hover:text-danger disabled:opacity-50"
                      >
                        {t('deleteComment')}
                      </button>
                    </>
                  ) : null}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <CommentForm momentId={momentId} />
    </section>
  );
}

function CommentForm({ momentId }: { momentId: string }) {
  const t = useTranslations('moments.detail');
  const me = useComposerOptions().data?.me;
  const add = useAddComment(momentId);
  const form = useForm<CommentBodyInput>({
    resolver: zodResolver(CommentBodySchema),
    defaultValues: { body: '' },
  });
  const body = useWatch({ control: form.control, name: 'body' });

  const onSubmit = form.handleSubmit((values) =>
    add.mutate(values.body, { onSuccess: () => form.reset() }),
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2.5">
        <Avatar alt={me?.name ?? ''} size="sm" color={me ? avatarColor(me.id) : undefined} />
        <Input
          {...form.register('body')}
          aria-label={t('commentLabel')}
          placeholder={t('commentPlaceholder')}
          maxLength={MOMENT_COMMENT_MAX_LENGTH}
          wrapperClassName="h-10 flex-1"
        />
        <Button type="submit" disabled={body.trim() === ''} loading={add.isPending}>
          {t('send')}
        </Button>
      </div>
      {add.isError ? <p className="text-danger pl-11 text-xs">{t('commentFailed')}</p> : null}
    </form>
  );
}
