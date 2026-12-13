import { z } from 'zod';

export interface LoginSchemaMessages {
  emailRequired: string;
  emailInvalid: string;
  passwordRequired: string;
}

/** Messages are passed in, so the browser shows translated text and the server reuses the same rules. */
export function createLoginSchema(messages: LoginSchemaMessages) {
  return z.object({
    email: z.string().trim().min(1, messages.emailRequired).pipe(z.email(messages.emailInvalid)),
    password: z.string().min(1, messages.passwordRequired),
  });
}

export type LoginInput = z.infer<ReturnType<typeof createLoginSchema>>;
