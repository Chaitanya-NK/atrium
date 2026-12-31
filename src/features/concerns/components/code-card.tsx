'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Checkbox, CopyButton } from '@kineticui/ui';
import { KeyIcon } from '@kineticui/icons';

/** The case code, once, right after an anonymous report. Nobody can show it again. */
export function CodeCard({
  code,
  failed,
  onOpen,
}: {
  code: string;
  failed: readonly string[];
  onOpen: () => void;
}) {
  const t = useTranslations('concerns.code');
  const [saved, setSaved] = useState(false);
  return (
    <section className="border-accent/40 bg-surface flex flex-col gap-4 rounded-2xl border p-6">
      <div className="flex items-center gap-3">
        <span className="bg-accent-soft text-accent-soft-foreground flex size-10 items-center justify-center rounded-xl">
          <KeyIcon size={20} aria-hidden />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold">{t('title')}</h2>
          <p className="text-muted text-sm">{t('subtitle')}</p>
        </div>
      </div>
      <div className="bg-background border-border flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3">
        <code className="flex-1 font-mono text-2xl font-semibold tracking-wider select-all">
          {code}
        </code>
        <CopyButton value={code} label={t('copy')} copiedLabel={t('copied')} />
      </div>
      <ul className="text-muted flex list-disc flex-col gap-1 pl-5 text-sm">
        <li>{t('only')}</li>
        <li>{t('noEmail')}</li>
        <li>{t('where')}</li>
      </ul>
      {failed.length > 0 ? (
        <p className="text-warning text-sm">{t('filesFailed', { names: failed.join(', ') })}</p>
      ) : null}
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox
          checked={saved}
          onCheckedChange={(on) => setSaved(on === true)}
          className="mt-0.5"
        />
        <span>{t('saved')}</span>
      </label>
      <Button onClick={onOpen} disabled={!saved} className="self-start">
        {t('open')}
      </Button>
    </section>
  );
}
