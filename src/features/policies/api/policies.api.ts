import { httpClient } from '@/shared/lib/http-client';
import { POLICIES_ENDPOINTS } from '../constants/policies.constants';
import {
  AdminListSchema,
  PendingSchema,
  PolicyDetailSchema,
  PolicyListSchema,
} from '../schemas/policies.schema';
import {
  ackPolicyAction,
  createPolicyAction,
  publishVersionAction,
  remindPolicyAction,
  requestPolicyUploadAction,
  retirePolicyAction,
  updatePolicyAction,
} from '../server/policies.actions';

export const policiesApi = {
  list: () => httpClient.get(POLICIES_ENDPOINTS.list, {}, PolicyListSchema),
  policy: (id: string) => httpClient.get(POLICIES_ENDPOINTS.policy(id), {}, PolicyDetailSchema),
  manage: () => httpClient.get(POLICIES_ENDPOINTS.manage, {}, AdminListSchema),
  pending: (id: string) => httpClient.get(POLICIES_ENDPOINTS.pending(id), {}, PendingSchema),
  ack: ackPolicyAction,
  requestUpload: requestPolicyUploadAction,
  create: createPolicyAction,
  publish: publishVersionAction,
  update: updatePolicyAction,
  retire: retirePolicyAction,
  remind: remindPolicyAction,
};
