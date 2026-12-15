import type { ReactElement } from 'react';

/** What a feature asks for: who, what about, and the React Email template to render. */
export interface EmailRequest {
  to: string;
  subject: string;
  body: ReactElement;
}

/** A rendered message, ready for a transport. */
export interface OutgoingEmail {
  from: string;
  replyTo: string | undefined;
  to: string;
  subject: string;
  html: string;
  text: string;
}
