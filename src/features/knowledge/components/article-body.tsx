import { cn } from '@kineticui/core';

/**
 * An article's HTML. It was cleaned on the server before it was saved (only headings, text
 * styles, quotes, code, lists, safe links and our own pictures), so it can be shown as is.
 */
export function ArticleBody({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        'text-[15px] leading-relaxed text-pretty',
        '[&_h2]:font-display [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:my-3',
        '[&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:font-semibold',
        '[&_blockquote]:border-warning [&_blockquote]:bg-warning-soft [&_blockquote]:my-4 [&_blockquote]:rounded-e-xl [&_blockquote]:border-s-[3px] [&_blockquote]:px-4 [&_blockquote]:py-3',
        '[&_pre]:border-border [&_pre]:bg-background [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[13px]',
        '[&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:ps-6',
        '[&_a]:text-accent [&_a]:underline [&_img]:my-4 [&_img]:max-w-full [&_img]:rounded-xl',
        className,
      )}
      // Cleaned on the server (see clean-html.ts) before it was stored.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
