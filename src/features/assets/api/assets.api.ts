import { httpClient } from '@/shared/lib/http-client';
import { ASSETS_ENDPOINTS } from '../constants/assets.constants';
import {
  AssetRequestsSchema,
  HandoverSchema,
  LeaversSchema,
  PersonAssetsSchema,
  AssetDetailSchema,
  AssetFormOptionsSchema,
  AssetsOverviewSchema,
  MyAssetsSchema,
} from '../schemas/assets.schema';
import {
  cancelRequestAction,
  createRequestAction,
  decideRequestAction,
  assignAssetAction,
  changeAssetStatusAction,
  saveAssetAction,
  takeBackAssetAction,
} from '../server/assets.actions';

export const assetsApi = {
  list: () => httpClient.get(ASSETS_ENDPOINTS.list, {}, AssetsOverviewSchema),
  get: (id: string) => httpClient.get(ASSETS_ENDPOINTS.asset(id), {}, AssetDetailSchema),
  mine: () => httpClient.get(ASSETS_ENDPOINTS.mine, {}, MyAssetsSchema),
  options: () => httpClient.get(ASSETS_ENDPOINTS.options, {}, AssetFormOptionsSchema),
  save: saveAssetAction,
  assign: assignAssetAction,
  takeBack: takeBackAssetAction,
  changeStatus: changeAssetStatusAction,
  requests: () => httpClient.get(ASSETS_ENDPOINTS.requests, {}, AssetRequestsSchema),
  myRequests: () => httpClient.get(ASSETS_ENDPOINTS.myRequests, {}, AssetRequestsSchema),
  leaving: () => httpClient.get(ASSETS_ENDPOINTS.leaving, {}, LeaversSchema),
  person: (id: string) => httpClient.get(ASSETS_ENDPOINTS.person(id), {}, PersonAssetsSchema),
  handover: (id: string) => httpClient.get(ASSETS_ENDPOINTS.handover(id), {}, HandoverSchema),
  createRequest: createRequestAction,
  cancelRequest: cancelRequestAction,
  decide: decideRequestAction,
};
