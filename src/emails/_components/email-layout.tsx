import type { ReactNode } from 'react';
import {
  Body,
  Column,
  Container,
  Font,
  Head,
  Html,
  Preview,
  Row,
  Section,
  Text,
} from 'react-email';
import { EMAIL_RESPONSIVE_CSS, EMAIL_THEME } from './email-theme';

interface EmailLayoutProps {
  /** The grey line inboxes show next to the subject. */
  preview: string;
  /** Small label at the top right, e.g. "Security". */
  tag?: string;
  /** Why this person got this email, shown under the card. */
  reason: string;
  children: ReactNode;
}

/**
 * The frame every Atrium email shares: brand row, a white card with a lime top edge, and a
 * footer. Inline styles and tables only: that's what renders the same in Gmail, Outlook and
 * Apple Mail.
 */
export function EmailLayout({ preview, tag, reason, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head>
        {/* Ask clients not to auto-invert the design in dark mode. */}
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <Font
          fontFamily="Inter"
          fallbackFontFamily="Helvetica"
          webFont={{
            url: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiA.woff2',
            format: 'woff2',
          }}
          fontWeight={400}
          fontStyle="normal"
        />
        <style>{EMAIL_RESPONSIVE_CSS}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body style={EMAIL_THEME.body}>
        <Container style={EMAIL_THEME.container}>
          <Section style={EMAIL_THEME.brandRow}>
            <Row>
              <Column style={{ width: 30 }}>
                <Text data-skip-in-text style={{ ...EMAIL_THEME.brandMark, margin: 0 }}>
                  A
                </Text>
              </Column>
              <Column>
                <Text style={EMAIL_THEME.brandName}>Atrium</Text>
              </Column>
              {tag ? (
                <Column>
                  <Text style={EMAIL_THEME.brandTag}>{tag}</Text>
                </Column>
              ) : null}
            </Row>
          </Section>

          <Section style={EMAIL_THEME.card}>
            {/* Decoration: data-skip-in-text keeps it out of the plain-text copy. */}
            <Section data-skip-in-text style={EMAIL_THEME.accentBar}>
              &nbsp;
            </Section>
            {/* A Column, not a Section: it puts the class and the padding on the same cell,
                so the phone padding in EMAIL_RESPONSIVE_CSS replaces the desktop one. */}
            <Row>
              <Column className="atrium-card-body" style={EMAIL_THEME.cardBody}>
                {children}
              </Column>
            </Row>
          </Section>

          <Section style={EMAIL_THEME.footer}>
            <Text style={EMAIL_THEME.footerText}>{reason}</Text>
            <Text style={EMAIL_THEME.footerText}>
              Atrium · your company&apos;s people app · this address doesn&apos;t receive replies
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
