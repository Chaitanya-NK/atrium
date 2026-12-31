'use client';

import { useTranslations } from 'next-intl';
import { Button, toast } from '@kineticui/ui';
import { ThumbsDownIcon, ThumbsUpIcon } from '@kineticui/icons';
import { useVote } from '../hooks/use-knowledge';

/** "Was this helpful?": one vote per person, which they can change. */
export function HelpfulVote({ id, myVote }: { id: string; myVote: boolean | null }) {
  const t = useTranslations('knowledge.entry');
  const vote = useVote();
  const send = async (helpful: boolean | null) => {
    const result = await vote.mutateAsync({ id, helpful });
    if (!result.ok) toast.error(t('voteFailed'));
  };

  return (
    <section className="border-border bg-surface flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-4">
      {myVote === null ? (
        <>
          <span className="flex-1 text-sm font-medium">{t('helpful')}</span>
          <Button size="sm" variant="outline" onClick={() => send(true)} disabled={vote.isPending}>
            <ThumbsUpIcon size={14} aria-hidden /> {t('yes')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => send(false)} disabled={vote.isPending}>
            <ThumbsDownIcon size={14} aria-hidden /> {t('no')}
          </Button>
        </>
      ) : (
        <>
          <span className="text-muted flex-1 text-sm">
            {myVote ? t('thanksYes') : t('thanksNo')}
          </span>
          <Button size="sm" variant="ghost" onClick={() => send(null)} disabled={vote.isPending}>
            {t('changeVote')}
          </Button>
        </>
      )}
    </section>
  );
}
