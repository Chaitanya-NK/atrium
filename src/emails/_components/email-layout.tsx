import type { ReactNode } from 'react';
import { Body, Container, Head, Hr, Html, Preview, Section, Text } from 'react-email';
import { EMAIL_THEME } from './email-theme';

interface EmailLayoutProps {
  /** The grey line inboxes show next to the subject. */
  preview: string;
  children: ReactNode;
}

/**
 * The frame every Atrium email shares. Emails get inline styles and a light background:
 * mail clients ignore stylesheets and dark themes unevenly, so this is what renders everywhere.
 */
export function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={EMAIL_THEME.body}>
        <Container style={EMAIL_THEME.container}>
          <Section style={EMAIL_THEME.header}>
            <Text style={EMAIL_THEME.brand}>Atrium</Text>
          </Section>
          <Section style={EMAIL_THEME.content}>{children}</Section>
          <Hr style={EMAIL_THEME.rule} />
          <Text style={EMAIL_THEME.footer}>
            Sent by Atrium, your company&apos;s people app. You can&apos;t reply to this address.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
