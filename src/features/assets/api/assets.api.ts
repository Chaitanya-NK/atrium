import { httpClient } from '@/shared/lib/http-client';
import { ASSETS_ENDPOINTS } from '../constants/assets.constants';
import {
  AssetDetailSchema,
  AssetFormOptionsSchema,
  AssetsOverviewSchema,
  MyAssetsSchema,
} from '../schemas/assets.schema';
import {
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
};
