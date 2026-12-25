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

export const listRequestsHandler = createHandler({
  run: async ({ session }) => {
    const viewer = await assetsRepository.viewer(session.userId);
    if (!viewer.canManage) return null;
    return { requests: await assetsRepository.requests(session.userId) };
  },
});

export const myRequestsHandler = createHandler({
  run: async ({ session }) => ({ requests: await assetsRepository.myRequests(session.userId) }),
});

export const leaversHandler = createHandler({
  run: async ({ session }) => {
    const overview = await assetsRepository.viewer(session.userId);
    if (!overview.seesAll) return null;
    return { leavers: await assetsRepository.leavers(session.userId) };
  },
});

export const handoverHandler = createHandler({
  params: AssetParamsSchema,
  run: async ({ session, params }) => {
    const viewer = await assetsRepository.viewer(session.userId);
    if (!viewer.seesAll) return null;
    return assetsRepository.handover(session.userId, params.id);
  },
});

export const personAssetsHandler = createHandler({
  params: AssetParamsSchema,
  run: async ({ session, params }) => ({
    assets: await assetsRepository.personAssets(session.userId, params.id),
  }),
});
