/** Search text with the matched words (between « and ») in bold. Plain text only, no HTML. */
export function Snippet({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/«|»/);
  return (
    <span className={className}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="text-foreground font-semibold">
            {part}
          </strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}
