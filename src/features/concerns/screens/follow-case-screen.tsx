'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Field, Input, Skeleton } from '@kineticui/ui';
import { KeyIcon } from '@kineticui/icons';
import { CaseView } from '../components/case-view';
import { ConcernRuleError, useCase } from '../hooks/use-concerns';
import type { CaseRef } from '../schemas/concerns.schema';
import { normalCode } from '../utils/concerns.utils';

const pretty = (plain: string) => `RC-${plain.slice(0, 4)}-${plain.slice(4, 8)}-${plain.slice(8)}`;

/**
 * Opening an anonymous case with its code. The code lives only in this page's memory: it is
 * never put in the address, saved in the browser or sent anywhere but the server, by POST.
 */
export function FollowCaseScreen() {
  const t = useTranslations('concerns.follow');
  const tc = useTranslations('concerns');
  const [typed, setTyped] = useState('');
  const [ref, setRef] = useState<CaseRef | null>(null);
  const query = useCase(ref);
  const plain = normalCode(typed);

  const found = query.data?.found ? query.data.concern : null;
  if (found && ref?.code) {
    return (
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-7 py-6">
        <CaseView concern={found} caseRef={ref} code={pretty(ref.code)} />
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => {
            setRef(null);
            setTyped('');
          }}
        >
          {t('forget')}
        </Button>
      </div>
    );
  }

  const ruleError = query.error instanceof ConcernRuleError ? query.error.code : null;
  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5 px-7 py-10">
      <EmptyState icon={<KeyIcon />} title={t('title')} description={t('subtitle')} />
      <form
        className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (plain) setRef({ id: null, code: plain });
        }}
      >
        <Field label={t('code')} htmlFor="case-code" hint={t('codeHint')}>
          <Input
            id="case-code"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              if (ref) setRef(null);
            }}
            placeholder="RC-XXXX-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            className="font-mono tracking-wider uppercase"
          />
        </Field>
        {query.isFetching ? <Skeleton className="h-4 w-40" /> : null}
        {query.data && !query.data.found ? (
          <p className="text-danger text-sm">{t('wrong')}</p>
        ) : null}
        {ruleError ? (
          <p className="text-danger text-sm">
            {tc.has(`errors.${ruleError}` as 'errors.failed')
              ? tc(`errors.${ruleError}` as 'errors.failed')
              : tc('errors.failed')}
          </p>
        ) : null}
        <Button type="submit" disabled={!plain || query.isFetching} className="self-start">
          {t('open')}
        </Button>
      </form>
    </div>
  );
}
