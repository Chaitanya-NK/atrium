import type { ReactNode } from 'react';
import { Button, Column, Heading, Hr, Link, Row, Section, Text } from 'react-email';
import { EMAIL_THEME } from './email-theme';

/** The pill above a heading: what kind of email this is. */
export function EmailEyebrow({ children }: { children: ReactNode }) {
  return <Text style={EMAIL_THEME.eyebrow}>{children}</Text>;
}

export function EmailHeading({ children }: { children: ReactNode }) {
  return (
    <Heading as="h1" className="atrium-heading" style={EMAIL_THEME.heading}>
      {children}
    </Heading>
  );
}

export function EmailText({ children }: { children: ReactNode }) {
  return <Text style={EMAIL_THEME.text}>{children}</Text>;
}

/** The one thing to click, with an optional line under it. */
export function EmailButton({
  href,
  children,
  hint,
}: {
  href: string;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <Section style={EMAIL_THEME.buttonRow}>
      <Button href={href} className="atrium-button" style={EMAIL_THEME.button}>
        {children}
      </Button>
      {hint ? <Text style={EMAIL_THEME.buttonHint}>{hint}</Text> : null}
    </Section>
  );
}

/** A grey panel of label/value rows, e.g. when and where a request came from. */
export function EmailDetails({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string }[];
}) {
  return (
    <Section style={EMAIL_THEME.panel}>
      <Text style={EMAIL_THEME.panelTitle}>{title}</Text>
      {rows.map((row) => (
        <Row key={row.label}>
          <Column className="atrium-detail-label" style={EMAIL_THEME.detailLabel}>
            {row.label}
          </Column>
          <Column style={EMAIL_THEME.detailValue}>{row.value}</Column>
        </Row>
      ))}
    </Section>
  );
}

/** A boxed note: what to do if something looks wrong. */
export function EmailNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Section style={EMAIL_THEME.notice}>
      <Text style={EMAIL_THEME.noticeTitle}>{title}</Text>
      <Text style={EMAIL_THEME.noticeText}>{children}</Text>
    </Section>
  );
}

/** "Button not working?" with the raw link, for clients that strip buttons. */
export function EmailFallbackLink({ href, label }: { href: string; label: string }) {
  return (
    <>
      <Hr style={EMAIL_THEME.rule} />
      <Text style={EMAIL_THEME.small}>{label}</Text>
      <Text style={EMAIL_THEME.linkBox}>
        <Link href={href} style={EMAIL_THEME.link}>
          {href}
        </Link>
      </Text>
    </>
  );
}
