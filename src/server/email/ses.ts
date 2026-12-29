import 'server-only';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { awsClientConfig } from '@/config/aws';
import type { OutgoingEmail } from './email.types';

const ses = new SESv2Client(awsClientConfig());
const CHARSET = 'UTF-8';

/** Hands one message to SES. Returns SES's message id, useful when tracing a delivery. */
export async function sendViaSes(email: OutgoingEmail): Promise<string> {
  const result = await ses.send(
    new SendEmailCommand({
      FromEmailAddress: email.from,
      Destination: { ToAddresses: [email.to] },
      ReplyToAddresses: email.replyTo ? [email.replyTo] : undefined,
      Content: {
        Simple: {
          Subject: { Data: email.subject, Charset: CHARSET },
          Body: {
            Html: { Data: email.html, Charset: CHARSET },
            Text: { Data: email.text, Charset: CHARSET },
          },
          Attachments:
            email.attachments.length > 0
              ? email.attachments.map((a) => ({
                  FileName: a.fileName,
                  ContentType: a.contentType,
                  RawContent: a.content,
                  ContentDisposition: 'ATTACHMENT' as const,
                }))
              : undefined,
        },
      },
    }),
  );
  return result.MessageId ?? '';
}
