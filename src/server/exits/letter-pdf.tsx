import 'server-only';
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import type { Letterhead, Signatory } from './letter-types';
import type { FilledLetter } from '@/shared/utils/letters';

const s = StyleSheet.create({
  page: { paddingVertical: 56, paddingHorizontal: 64, fontFamily: 'Times-Roman', fontSize: 11.5 },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderBottomWidth: 1.5,
    borderBottomColor: '#18181b',
    paddingBottom: 10,
    marginBottom: 22,
  },
  company: { flexGrow: 1, fontFamily: 'Helvetica-Bold', fontSize: 13 },
  address: {
    width: 180,
    textAlign: 'right',
    fontFamily: 'Helvetica',
    fontSize: 8.5,
    color: '#52525b',
  },
  meta: { fontFamily: 'Helvetica', fontSize: 9, color: '#52525b', marginBottom: 18 },
  heading: { fontFamily: 'Times-Bold', fontSize: 17, marginBottom: 12 },
  to: { fontFamily: 'Helvetica', fontSize: 9, color: '#52525b', marginBottom: 14 },
  para: { lineHeight: 1.55, marginBottom: 10 },
  sign: { marginTop: 36 },
  signature: { fontFamily: 'Times-Italic', fontSize: 18, color: '#1e3a8a', marginBottom: 4 },
  signName: { fontFamily: 'Helvetica-Bold', fontSize: 10 },
  signTitle: { fontFamily: 'Helvetica', fontSize: 9.5, color: '#52525b' },
});

export interface LetterPdfInput {
  letter: FilledLetter;
  letterhead: Letterhead;
  /** "4 January 2027": letters are dated the last working day. */
  date: string;
  reference: string;
  signatory: Pick<Signatory, 'name' | 'title'> | null;
}

/** One A4 letter on the letterhead. Built-in fonts only: no files to load, works anywhere. */
export function renderLetterPdf({
  letter,
  letterhead,
  date,
  reference,
  signatory,
}: LetterPdfInput): Promise<Buffer> {
  return renderToBuffer(
    <Document title={letter.heading} author={letterhead.companyName} creator="Atrium">
      <Page size="A4" style={s.page}>
        <View style={s.head}>
          <Text style={s.company}>{letterhead.companyName}</Text>
          <Text style={s.address}>{letterhead.address}</Text>
        </View>
        <Text style={s.meta}>
          {date} · Ref {reference}
        </Text>
        <Text style={s.heading}>{letter.heading}</Text>
        <Text style={s.to}>To whom it may concern</Text>
        {letter.paragraphs.map((p, i) => (
          <Text key={i} style={s.para}>
            {p}
          </Text>
        ))}
        {signatory ? (
          <View style={s.sign}>
            <Text style={s.signature}>{signatory.name}</Text>
            <Text style={s.signName}>{signatory.name}</Text>
            <Text style={s.signTitle}>
              {signatory.title}, {letterhead.companyName}
            </Text>
          </View>
        ) : null}
      </Page>
    </Document>,
  );
}

/** "LUM031/REL". */
export function letterReference(empCode: string, kind: string): string {
  return `${empCode}/${kind === 'relieving' ? 'REL' : 'EXP'}`;
}

/** "varun-chatterjee-relieving-letter.pdf". */
export function letterFileName(name: string, heading: string): string {
  const slug = `${name} ${heading}`
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug.slice(0, 100) || 'letter'}.pdf`;
}
