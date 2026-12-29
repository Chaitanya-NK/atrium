import type { ReactElement } from 'react';
import type { NotificationKindName } from '@/server/notifications/kinds';

/** A file sent with an email, such as a letter as a PDF. */
export interface EmailAttachment {
  fileName: string;
  contentType: string;
  content: Uint8Array;
}

/** What a feature asks for: who, what about, and the React Email template to render. */
export interface EmailRequest {
  to: string;
  subject: string;
  body: ReactElement;
  attachments?: readonly EmailAttachment[];
  /**
   * The notification kind it belongs to: the recipient's email choices for it apply, and it's
   * skipped if they turned it off. Leave out for emails that must always go (sign-in, invites).
   */
  kind?: NotificationKindName;
}

/** A rendered message, ready for a transport. */
export interface OutgoingEmail {
  from: string;
  replyTo: string | undefined;
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments: readonly EmailAttachment[];
}
