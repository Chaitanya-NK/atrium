import type { CSSProperties } from 'react';

const FONT =
  "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** Atrium's colours, as plain values: email clients can't read CSS variables. */
export const EMAIL_COLORS = {
  ink: '#111114',
  muted: '#52525b',
  subtle: '#a1a1aa',
  page: '#f4f4f5',
  card: '#ffffff',
  border: '#e4e4e7',
  accent: '#c6f432',
} as const;

/** Every style the emails use, in one place. */
export const EMAIL_THEME = {
  body: { backgroundColor: EMAIL_COLORS.page, fontFamily: FONT, margin: 0, padding: '32px 0' },
  container: {
    backgroundColor: EMAIL_COLORS.card,
    border: `1px solid ${EMAIL_COLORS.border}`,
    borderRadius: 16,
    maxWidth: 520,
    margin: '0 auto',
    overflow: 'hidden',
  },
  header: { backgroundColor: EMAIL_COLORS.ink, padding: '18px 32px' },
  brand: { color: EMAIL_COLORS.accent, fontSize: 18, fontWeight: 700, margin: 0 },
  content: { padding: '28px 32px 8px' },
  heading: { color: EMAIL_COLORS.ink, fontSize: 22, fontWeight: 600, margin: '0 0 12px' },
  text: { color: EMAIL_COLORS.muted, fontSize: 15, lineHeight: '24px', margin: '0 0 16px' },
  button: {
    backgroundColor: EMAIL_COLORS.accent,
    borderRadius: 10,
    color: EMAIL_COLORS.ink,
    display: 'inline-block',
    fontSize: 15,
    fontWeight: 600,
    padding: '12px 22px',
    textDecoration: 'none',
  },
  small: { color: EMAIL_COLORS.subtle, fontSize: 13, lineHeight: '20px', margin: '16px 0 0' },
  rule: { borderColor: EMAIL_COLORS.border, margin: '20px 32px 0' },
  footer: {
    color: EMAIL_COLORS.subtle,
    fontSize: 12,
    lineHeight: '18px',
    padding: '12px 32px 24px',
    margin: 0,
  },
} satisfies Record<string, CSSProperties>;
