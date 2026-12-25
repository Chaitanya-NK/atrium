'use server';

import { createAction } from '@/server/actions/action';
import { after } from 'next/server';
import {
  ASSIGN_RULES,
  CANCEL_REQUEST_RULES,
  CREATE_REQUEST_RULES,
  DECIDE_RULES,
  SAVE_ASSET_RULES,
  STATUS_RULES,
  TAKE_BACK_RULES,
} from '../constants/assets.constants';
import { AssetKind, AssetRequestKind } from '../enums/assets.enums';
import {
  assetFormSchema,
  CancelRequestSchema,
  decideFormSchema,
  requestFormSchema,
  assignFormSchema,
  statusFormSchema,
  takeBackFormSchema,
} from '../schemas/assets.schema';
import { assetsRepository } from './assets.repository';
import { emailItAboutRequest } from './request-email';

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

/** Plain English for IT's email; the app itself shows translated names. */
const KIND_LABEL: Record<AssetKind, string> = {
  [AssetKind.Laptop]: 'Laptop',
  [AssetKind.Phone]: 'Phone',
  [AssetKind.Accessory]: 'Accessory',
  [AssetKind.AccessCard]: 'Access card',
  [AssetKind.Key]: 'Key',
};

export const createRequestAction = createAction({
  input: requestFormSchema({
    kindRequired: 'kindRequired',
    detailsRequired: 'detailsRequired',
    detailsTooLong: 'detailsTooLong',
    reasonTooLong: 'reasonTooLong',
  }),
  rules: CREATE_REQUEST_RULES,
  run: async ({ session, input }) => {
    const created = await assetsRepository.createRequest(session.userId, input);
    const isNew = input.kind === AssetRequestKind.New;
    // After the answer goes back, so the person doesn't wait on the emails.
    after(() =>
      emailItAboutRequest({
        requester: created.requester,
        kind: input.kind,
        subject:
          isNew && input.assetKind
            ? `${KIND_LABEL[input.assetKind]} · ${input.details.slice(0, 60)}`
            : (created.assetLabel ?? ''),
        details: input.details,
        reason: isNew ? input.reason || null : null,
        notify: created.notify,
      }),
    );
    return { requestId: created.requestId };
  },
});

export const cancelRequestAction = createAction({
  input: CancelRequestSchema,
  rules: CANCEL_REQUEST_RULES,
  run: ({ session, input }) => assetsRepository.cancelRequest(session.userId, input),
});

export const decideRequestAction = createAction({
  input: decideFormSchema({
    assetRequired: 'assetRequired',
    noteRequired: 'noteRequired',
    noteTooLong: 'noteTooLong',
  }),
  rules: DECIDE_RULES,
  run: ({ session, input }) => assetsRepository.decide(session.userId, input),
});
