'use server';

import { createAction } from '@/server/actions/action';
import type { ActionResult, CommonActionCode } from '@/shared/types/api.types';
import {
  BANK_RULES,
  DOCUMENT_RULES,
  KIT_RULES,
  PERSONAL_RULES,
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
  type BankFormInput,
} from '../schemas/welcome.schema';
import { welcomeRepository } from './welcome.repository';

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
  run: ({ session, input }) => welcomeRepository.savePersonal(session.userId, input),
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
  run: ({ session, input }) => welcomeRepository.saveBank(session.userId, input),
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
  run: ({ session, input }) => welcomeRepository.addDocuments(session.userId, input),
});

export const removeDocumentAction = createAction({
  input: RemoveDocumentSchema,
  rules: DOCUMENT_RULES,
  run: ({ session, input }) => welcomeRepository.removeDocument(session.userId, input),
});

export const saveKitAction = createAction({
  input: kitFormSchema({ laptopRequired: 'laptopRequired', noteTooLong: 'noteTooLong' }),
  rules: KIT_RULES,
  run: ({ session, input }) => welcomeRepository.saveKit(session.userId, input),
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
