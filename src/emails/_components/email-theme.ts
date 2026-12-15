import type { CSSProperties } from 'react';

/** Atrium's colours as plain values: email clients can't read CSS variables. */
export const EMAIL_COLORS = {
  ink: '#111114',
  text: '#3f3f46',
  muted: '#71717a',
  subtle: '#a1a1aa',
  page: '#f2f2ef',
  card: '#ffffff',
  panel: '#f7f7f4',
  border: '#e7e7e3',
  accent: '#c6f432',
  accentInk: '#3d5a00',
  accentSoft: '#eefbc4',
  warnSoft: '#fff7e8',
  warnBorder: '#f3dfb4',
  warnInk: '#7a4b00',
} as const;

/**
 * Small-screen tweaks. Inline styles can't hold media queries, so these live in <head> and
 * use !important to win over the inline values. Gmail, Apple Mail and Outlook mobile read them;
 * clients that don't simply keep the desktop layout.
 */
export const EMAIL_RESPONSIVE_CSS = `
  @media only screen and (max-width: 480px) {
    .atrium-card-body { padding: 28px 22px 30px !important; }
    .atrium-heading { font-size: 23px !important; line-height: 29px !important; }
    .atrium-button { display: block !important; text-align: center !important; }
    .atrium-detail-label { width: 88px !important; }
  }
`;

const FONT_STACK =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_STACK = "'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace";

/** Every style the emails use, in one place. */
export const EMAIL_THEME = {
  body: {
    backgroundColor: EMAIL_COLORS.page,
    fontFamily: FONT_STACK,
    margin: 0,
    padding: '40px 0',
  },
  container: { maxWidth: 560, margin: '0 auto', padding: '0 16px' },

  // Brand row above the card
  brandRow: { padding: '0 4px 20px' },
  brandMark: {
    backgroundColor: EMAIL_COLORS.ink,
    borderRadius: 9,
    color: EMAIL_COLORS.accent,
    fontSize: 16,
    fontWeight: 800,
    height: 30,
    lineHeight: '30px',
    textAlign: 'center',
    width: 30,
  },
  brandName: {
    color: EMAIL_COLORS.ink,
    fontSize: 17,
    fontWeight: 700,
    letterSpacing: '-0.01em',
    margin: 0,
    paddingLeft: 10,
  },
  brandTag: { color: EMAIL_COLORS.muted, fontSize: 12, margin: 0, textAlign: 'right' },

  // The card
  card: {
    backgroundColor: EMAIL_COLORS.card,
    border: `1px solid ${EMAIL_COLORS.border}`,
    borderRadius: 20,
    overflow: 'hidden',
  },
  accentBar: { backgroundColor: EMAIL_COLORS.accent, height: 6, lineHeight: '6px', fontSize: 1 },
  cardBody: { padding: '36px 40px 40px' },

  // Type
  eyebrow: {
    backgroundColor: EMAIL_COLORS.accentSoft,
    borderRadius: 999,
    color: EMAIL_COLORS.accentInk,
    display: 'inline-block',
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.04em',
    margin: '0 0 18px',
    padding: '5px 12px',
    textTransform: 'uppercase',
  },
  heading: {
    color: EMAIL_COLORS.ink,
    fontSize: 26,
    fontWeight: 700,
    letterSpacing: '-0.02em',
    lineHeight: '32px',
    margin: '0 0 14px',
  },
  text: { color: EMAIL_COLORS.text, fontSize: 15, lineHeight: '24px', margin: '0 0 16px' },
  strong: { color: EMAIL_COLORS.ink, fontWeight: 600 },
  small: { color: EMAIL_COLORS.muted, fontSize: 13, lineHeight: '20px', margin: '0 0 8px' },

  // Call to action
  buttonRow: { padding: '8px 0 6px' },
  button: {
    backgroundColor: EMAIL_COLORS.ink,
    borderRadius: 12,
    color: '#ffffff',
    display: 'inline-block',
    fontSize: 15,
    fontWeight: 600,
    padding: '14px 26px',
    textDecoration: 'none',
  },
  buttonHint: { color: EMAIL_COLORS.muted, fontSize: 13, lineHeight: '20px', margin: '12px 0 0' },

  // Panels
  panel: {
    backgroundColor: EMAIL_COLORS.panel,
    border: `1px solid ${EMAIL_COLORS.border}`,
    borderRadius: 14,
    margin: '28px 0 0',
    padding: '6px 18px',
  },
  panelTitle: {
    color: EMAIL_COLORS.muted,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: '0.08em',
    margin: '12px 0 4px',
    textTransform: 'uppercase',
  },
  detailLabel: { color: EMAIL_COLORS.muted, fontSize: 13, padding: '7px 0', width: 110 },
  detailValue: { color: EMAIL_COLORS.ink, fontSize: 13, fontWeight: 500, padding: '7px 0' },
  notice: {
    backgroundColor: EMAIL_COLORS.warnSoft,
    border: `1px solid ${EMAIL_COLORS.warnBorder}`,
    borderRadius: 14,
    margin: '16px 0 0',
    padding: '16px 18px',
  },
  noticeTitle: { color: EMAIL_COLORS.warnInk, fontSize: 14, fontWeight: 600, margin: '0 0 4px' },
  noticeText: { color: EMAIL_COLORS.text, fontSize: 13, lineHeight: '20px', margin: 0 },

  // Fallback link
  rule: { borderColor: EMAIL_COLORS.border, borderTopWidth: 1, margin: '28px 0 20px' },
  linkBox: {
    color: EMAIL_COLORS.text,
    fontFamily: MONO_STACK,
    fontSize: 12,
    lineHeight: '18px',
    margin: '6px 0 0',
    wordBreak: 'break-all',
  },
  link: { color: EMAIL_COLORS.accentInk, textDecoration: 'underline' },

  // Below the card
  footer: { padding: '22px 8px 0', textAlign: 'center' },
  footerText: { color: EMAIL_COLORS.subtle, fontSize: 12, lineHeight: '18px', margin: '0 0 4px' },
} satisfies Record<string, CSSProperties>;
