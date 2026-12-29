'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Input, toast } from '@kineticui/ui';
import { EMAIL_MAX } from '../constants/exits.constants';
import { useSaveContact } from '../hooks/use-exits';

/** The personal address letters go to. Used by the leaver and by HR. */
export function ContactEmailField({
  employeeId,
  value,
  hint,
}: {
  employeeId: string;
  value: string | null;
  hint: string;
}) {
  const t = useTranslations('exits.contact');
  const save = useSaveContact();
  const [email, setEmail] = useState(value ?? '');
  const [error, setError] = useState<string | null>(null);
  const changed = email.trim().toLowerCase() !== (value ?? '');

  async function onSave() {
    setError(null);
    const result = await save.mutateAsync({ employeeId, email: email.trim() });
    if (result.ok) toast.success(email.trim() ? t('saved') : t('removed'));
    else setError(t(`errors.${result.code}`));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`contact-${employeeId}`} className="text-sm font-medium">
        {t('label')}
      </label>
      <div className="flex gap-2">
        <Input
          id={`contact-${employeeId}`}
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={EMAIL_MAX}
          placeholder={t('placeholder')}
          value={email}
          invalid={!!error}
          onChange={(e) => setEmail(e.target.value)}
          wrapperClassName="min-w-0 flex-1"
        />
        <Button
          variant="outline"
          className="shrink-0"
          onClick={onSave}
          disabled={!changed || save.isPending}
        >
          {save.isPending ? t('saving') : t('save')}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      ) : (
        <p className="text-subtle text-xs">{hint}</p>
      )}
    </div>
  );
}
