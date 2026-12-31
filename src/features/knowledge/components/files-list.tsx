import { formatBytes } from '@kineticui/ui';
import { DownloadIcon, PaperclipIcon } from '@kineticui/icons';
import { KNOWLEDGE_ENDPOINTS } from '../constants/knowledge.constants';
import type { KbFile } from '../schemas/knowledge.schema';

/** An entry's files, each a download. */
export function FilesList({ files }: { files: readonly KbFile[] }) {
  return (
    <ul className="flex flex-wrap gap-2.5">
      {files.map((f) => (
        <li key={f.id}>
          <a
            href={KNOWLEDGE_ENDPOINTS.file(f.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="border-border bg-surface hover:border-border-strong flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition-colors"
          >
            <PaperclipIcon size={15} className="text-subtle" aria-hidden />
            <span className="max-w-64 truncate">{f.name}</span>
            <span className="text-subtle text-xs">{formatBytes(f.size)}</span>
            <DownloadIcon size={14} className="text-subtle" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
