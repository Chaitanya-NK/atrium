import { useTranslations } from 'next-intl';
import { Combobox } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import type { CompanyValue } from '../schemas/moment.schema';

interface KudosFieldsProps {
  people: { value: string; label: string }[];
  values: CompanyValue[];
  toId: string | null;
  onToChange: (id: string | null) => void;
  value: string | null;
  onValueChange: (key: string) => void;
}

export function KudosFields({
  people,
  values,
  toId,
  onToChange,
  value,
  onValueChange,
}: KudosFieldsProps) {
  const t = useTranslations('moments');
  return (
    <div className="border-accent/40 bg-accent/5 flex flex-col gap-2.5 rounded-xl border p-3">
      <Combobox
        aria-label={t('kudosRecipient')}
        options={people}
        value={toId ?? ''}
        onValueChange={(id) => onToChange(id || null)}
        placeholder={t('kudosToPlaceholder')}
        searchPlaceholder={t('searchPeople')}
        emptyText={t('noPeople')}
      />
      <div role="radiogroup" aria-label={t('kudosValue')} className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <button
            key={v.key}
            type="button"
            role="radio"
            aria-checked={value === v.key}
            onClick={() => onValueChange(v.key)}
            className={cn(
              'rounded-full border px-3 py-1 text-xs transition-colors',
              value === v.key
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border bg-surface-raised hover:border-accent/50',
            )}
          >
            {v.name}
          </button>
        ))}
      </div>
    </div>
  );
}
