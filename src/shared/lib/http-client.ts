import { z } from 'zod';
import { ApiError } from './api-error';

type QueryValue = string | number | undefined;

const EnvelopeSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), data: z.unknown() }),
  z.object({ ok: z.literal(false), code: z.string() }),
]);

async function get<TSchema extends z.ZodType>(
  url: string,
  query: Record<string, QueryValue>,
  schema: TSchema,
): Promise<z.infer<TSchema>> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const queryString = params.toString();

  const response = await fetch(queryString ? `${url}?${queryString}` : url, {
    headers: { Accept: 'application/json' },
  });

  const envelope = EnvelopeSchema.parse(await response.json());
  if (!envelope.ok) throw new ApiError(envelope.code, response.status);
  return schema.parse(envelope.data);
}

export const httpClient = { get };
