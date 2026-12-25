'use server';

import { createAction } from '@/server/actions/action';
import {
  ASSIGN_RULES,
  SAVE_ASSET_RULES,
  STATUS_RULES,
  TAKE_BACK_RULES,
} from '../constants/assets.constants';
import {
  assetFormSchema,
  assignFormSchema,
  statusFormSchema,
  takeBackFormSchema,
} from '../schemas/assets.schema';
import { assetsRepository } from './assets.repository';

// The browser shows translated messages; here only the rules matter.
const dateMessages = { dateRequired: 'dateRequired', noteTooLong: 'noteTooLong' };

export const saveAssetAction = createAction({
  input: assetFormSchema({
    tagInvalid: 'tagInvalid',
    tagWrongKind: 'tagWrongKind',
    nameRequired: 'nameRequired',
    nameTooLong: 'nameTooLong',
    serialTooLong: 'serialTooLong',
    specsTooLong: 'specsTooLong',
    notesTooLong: 'notesTooLong',
    costInvalid: 'costInvalid',
    warrantyBeforePurchase: 'warrantyBeforePurchase',
    assignedOnRequired: 'assignedOnRequired',
    handedWithTooLong: 'handedWithTooLong',
  }),
  rules: SAVE_ASSET_RULES,
  run: ({ session, input }) => assetsRepository.save(session.userId, input),
});

export const assignAssetAction = createAction({
  input: assignFormSchema({
    personRequired: 'personRequired',
    dateRequired: 'dateRequired',
    handedWithTooLong: 'handedWithTooLong',
    noteTooLong: 'noteTooLong',
  }),
  rules: ASSIGN_RULES,
  run: ({ session, input }) => assetsRepository.assign(session.userId, input),
});

export const takeBackAssetAction = createAction({
  input: takeBackFormSchema(dateMessages),
  rules: TAKE_BACK_RULES,
  run: ({ session, input }) => assetsRepository.takeBack(session.userId, input),
});

export const changeAssetStatusAction = createAction({
  input: statusFormSchema(dateMessages),
  rules: STATUS_RULES,
  run: ({ session, input }) => assetsRepository.changeStatus(session.userId, input),
});
