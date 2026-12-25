import 'server-only';
import { createHandler } from '@/server/http/handler';
import { AssetParamsSchema } from '../schemas/assets.schema';
import { assetsRepository } from './assets.repository';

export const listAssetsHandler = createHandler({
  run: ({ session }) => assetsRepository.list(session.userId),
});

export const getAssetHandler = createHandler({
  params: AssetParamsSchema,
  run: ({ session, params }) => assetsRepository.get(session.userId, params.id),
});

export const myAssetsHandler = createHandler({
  run: async ({ session }) => ({ assets: await assetsRepository.mine(session.userId) }),
});

export const assetOptionsHandler = createHandler({
  run: async ({ session }) => {
    const viewer = await assetsRepository.viewer(session.userId);
    if (!viewer.canManage) return null;
    return assetsRepository.options(session.userId);
  },
});
