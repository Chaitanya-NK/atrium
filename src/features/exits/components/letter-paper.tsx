import type { FilledLetter } from '@/shared/utils/letters';
import type { Letterhead, Signatory } from '../schemas/exits.schema';

/** A letter on paper, laid out like the PDF, for previews. Always light, like the real thing. */
export function LetterPaper({
  letter,
  letterhead,
  date,
  reference,
  signatory,
  toWhom,
}: {
  letter: FilledLetter;
  letterhead: Letterhead;
  date: string;
  reference: string;
  signatory: Pick<Signatory, 'name' | 'title'> | null;
  toWhom: string;
}) {
  return (
    <article className="mx-auto flex w-full max-w-[560px] flex-col gap-3.5 rounded bg-[#fafafa] px-10 py-9 font-serif text-[#18181b] shadow-sm">
      <header className="flex items-end gap-3 border-b-2 border-[#18181b] pb-3">
        <span className="flex-1 font-sans text-sm font-semibold">{letterhead.companyName}</span>
        <span className="max-w-[190px] text-right font-sans text-[10px] leading-tight text-[#52525b]">
          {letterhead.address}
        </span>
      </header>
      <span className="font-sans text-[11px] text-[#52525b]">
        {date} · Ref {reference}
      </span>
      <h3 className="text-lg font-bold">{letter.heading}</h3>
      <span className="font-sans text-[11px] text-[#52525b]">{toWhom}</span>
      {letter.paragraphs.map((p, i) => (
        <p key={i} className="text-[13px] leading-relaxed">
          {p}
        </p>
      ))}
      {signatory ? (
        <footer className="mt-4 flex flex-col gap-0.5 font-sans text-xs">
          <span className="font-serif text-xl text-[#1e3a8a] italic">{signatory.name}</span>
          <span className="font-semibold">{signatory.name}</span>
          <span className="text-[#52525b]">
            {signatory.title}, {letterhead.companyName}
          </span>
        </footer>
      ) : null}
    </article>
  );
}
