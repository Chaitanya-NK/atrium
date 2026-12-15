import { PencilIcon } from '@kineticui/icons';

export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="text-subtle hover:bg-surface-raised hover:text-foreground rounded-lg p-1.5"
    >
      <PencilIcon size={15} />
    </button>
  );
}
