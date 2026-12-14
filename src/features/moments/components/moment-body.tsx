import { cn } from '@kineticui/core';
import { splitBodyTopics } from '../utils/moment.utils';

interface MomentBodyProps {
  body: string;
  onTopic: (topic: string) => void;
  /** Render inside another paragraph (used by the kudos block). */
  inline?: boolean;
}

export function MomentBody({ body, onTopic, inline = false }: MomentBodyProps) {
  const Tag = inline ? 'span' : 'p';
  return (
    <Tag className="text-sm leading-relaxed break-words whitespace-pre-wrap">
      {splitBodyTopics(body).map((part, i) => {
        const { topic } = part;
        return topic ? (
          <button
            key={i}
            type="button"
            onClick={() => onTopic(topic)}
            className="text-accent hover:underline"
          >
            {part.text}
          </button>
        ) : (
          <span key={i} className={cn(inline && 'inline')}>
            {part.text}
          </span>
        );
      })}
    </Tag>
  );
}
