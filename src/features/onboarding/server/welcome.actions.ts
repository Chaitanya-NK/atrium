'use server';

import { after } from 'next/server';
import { createAction } from '@/server/actions/action';
import type { ActionResult, CommonActionCode } from '@/shared/types/api.types';
import {
  BANK_RULES,
  DOCUMENT_RULES,
  KIT_RULES,
  PERSONAL_RULES,
  PLAN_RULES,
  REVEAL_RULES,
  UPLOAD_RULES,
} from '../constants/onboarding.constants';
import {
  AddDocumentsSchema,
  bankFormSchema,
  kitFormSchema,
  personalFormSchema,
  RemoveDocumentSchema,
  RequestDocumentUploadSchema,
  RevealBankSchema,
  planFormSchema,
  type BankFormInput,
} from '../schemas/welcome.schema';
import { emailManagerReady } from './onboarding-email';
import { welcomeRepository } from './welcome.repository';

/** After a joiner's change: once every to-do before day 1 is done, their manager hears, once. */
function tellManagerIfReady(actorId: string, onboardingId: string): void {
  after(async () => {
    const ready = await welcomeRepository.claimReadyEmail(actorId, onboardingId);
    if (ready) await emailManagerReady(ready);
  });
}

// The browser shows translated messages; here only the rules matter.
export const savePersonalAction = createAction({
  input: personalFormSchema({
    addressRequired: 'addressRequired',
    addressTooLong: 'addressTooLong',
    birthDateRequired: 'birthDateRequired',
    phoneInvalid: 'phoneInvalid',
    emergencyNameRequired: 'emergencyNameRequired',
    emergencyNameTooLong: 'emergencyNameTooLong',
    emergencyRelationRequired: 'emergencyRelationRequired',
    emergencyRelationTooLong: 'emergencyRelationTooLong',
    emergencyPhoneInvalid: 'emergencyPhoneInvalid',
  }),
  rules: PERSONAL_RULES,
  run: async ({ session, input }) => {
    await welcomeRepository.savePersonal(session.userId, input);
    tellManagerIfReady(session.userId, input.onboardingId);
  },
});

const saveBank = createAction({
  input: bankFormSchema({
    holderRequired: 'holderRequired',
    holderTooLong: 'holderTooLong',
    accountInvalid: 'accountInvalid',
    accountMismatch: 'accountMismatch',
    ifscInvalid: 'ifscInvalid',
    bankNameTooLong: 'bankNameTooLong',
  }),
  rules: BANK_RULES,
  run: async ({ session, input }) => {
    const saved = await welcomeRepository.saveBank(session.userId, input);
    if (saved) tellManagerIfReady(session.userId, input.onboardingId);
    return saved;
  },
});

type BankCode = (typeof BANK_RULES)[number] | CommonActionCode;

/** Like any action, plus bank_key_missing when the encryption key isn't set up yet. */
export async function saveBankAction(
  input: BankFormInput,
): Promise<ActionResult<undefined, BankCode>> {
  const result = await saveBank(input);
  if (!result.ok) return result;
  return result.data ? { ok: true, data: undefined } : { ok: false, code: 'bank_key_missing' };
}

export const requestDocumentUploadAction = createAction({
  input: RequestDocumentUploadSchema,
  rules: UPLOAD_RULES,
  run: ({ session, input }) => welcomeRepository.requestUpload(session.userId, input.contentType),
});

export const addDocumentsAction = createAction({
  input: AddDocumentsSchema,
  rules: DOCUMENT_RULES,
  run: async ({ session, input }) => {
    await welcomeRepository.addDocuments(session.userId, input);
    tellManagerIfReady(session.userId, input.onboardingId);
  },
});

export const removeDocumentAction = createAction({
  input: RemoveDocumentSchema,
  rules: DOCUMENT_RULES,
  run: ({ session, input }) => welcomeRepository.removeDocument(session.userId, input),
});

export const saveKitAction = createAction({
  input: kitFormSchema({ laptopRequired: 'laptopRequired', noteTooLong: 'noteTooLong' }),
  rules: KIT_RULES,
  run: async ({ session, input }) => {
    await welcomeRepository.saveKit(session.userId, input);
    tellManagerIfReady(session.userId, input.onboardingId);
  },
});

const reveal = createAction({
  input: RevealBankSchema,
  rules: REVEAL_RULES,
  run: ({ session, input }) => welcomeRepository.revealBank(session.userId, input.onboardingId),
});

/** The full account number for HR or Finance; cannot_decrypt if it was saved with another key. */
export async function revealBankAction(input: {
  onboardingId: string;
}): Promise<ActionResult<{ number: string }, (typeof REVEAL_RULES)[number] | CommonActionCode>> {
  const result = await reveal(input);
  if (!result.ok) return result;
  return result.data === null
    ? { ok: false, code: 'cannot_decrypt' }
    : { ok: true, data: { number: result.data } };
}

export const savePlanAction = createAction({
  input: planFormSchema({
    titleTooLong: 'titleTooLong',
    detailsTooLong: 'detailsTooLong',
    titleRequired: 'titleRequired',
  }),
  rules: PLAN_RULES,
  run: ({ session, input }) => welcomeRepository.savePlan(session.userId, input),
});
