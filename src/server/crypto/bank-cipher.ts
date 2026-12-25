import 'server-only';
import { getSecrets } from '@/config/secrets';
import { openWith, sealWith } from './aes-gcm';

/** null: BANK_DETAILS_KEY isn't in the secret yet. */
async function bankKey(): Promise<Buffer | null> {
  const { BANK_DETAILS_KEY } = await getSecrets();
  return BANK_DETAILS_KEY ? Buffer.from(BANK_DETAILS_KEY, 'base64') : null;
}

/** Bank account numbers, encrypted with the key from Secrets Manager. */
export const bankCipher = {
  async seal(plain: string): Promise<string | null> {
    const key = await bankKey();
    return key ? sealWith(key, plain) : null;
  },
  /** null: no key, or a number saved with another key. */
  async open(sealed: string): Promise<string | null> {
    const key = await bankKey();
    if (!key) return null;
    try {
      return openWith(key, sealed);
    } catch {
      return null;
    }
  },
};
