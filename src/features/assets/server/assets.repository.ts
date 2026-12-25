import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  AssetEventRowSchema,
  AssetFormOptionsRowSchema,
  AssetRowSchema,
  AssetSummaryRowSchema,
  AssetViewerRowSchema,
  MyAssetRowSchema,
  NewStatusRowSchema,
  SavedAssetRowSchema,
  type AssetDetail,
  type AssetFormOptions,
  type AssetFormValues,
  type AssetsOverview,
  type AssignFormValues,
  type MyAsset,
  type StatusFormValues,
  type TakeBackFormValues,
} from '../schemas/assets.schema';
import type { AssetStatus } from '../enums/assets.enums';

const today = () => todayIn(APP_TIME_ZONE);

export const assetsRepository = {
  /** Whether the viewer has an Assets page (readScope) and can change assets. */
  async viewer(actorId: string): Promise<{ canManage: boolean; canRead: boolean }> {
    const [row] = await callFn('asset_viewer', [actorId], AssetViewerRowSchema);
    return { canManage: row?.can_manage ?? false, canRead: Boolean(row?.read_scope) };
  },

  /** null: the viewer has no Assets page (the route answers 404). */
  async list(actorId: string): Promise<AssetsOverview | null> {
    const [viewer] = await callFn('asset_viewer', [actorId], AssetViewerRowSchema);
    if (!viewer?.read_scope) return null;
    const assets = await callFn('asset_list', [actorId], AssetSummaryRowSchema);
    return { assets, canManage: viewer.can_manage };
  },

  /** null: no such asset, or not the viewer's to see. */
  async get(actorId: string, assetId: string): Promise<AssetDetail | null> {
    const [[asset], history] = await Promise.all([
      callFn('asset_get', [actorId, assetId], AssetRowSchema),
      callFn('asset_history', [actorId, assetId], AssetEventRowSchema),
    ]);
    if (!asset) return null;
    return {
      id: asset.id,
      tag: asset.tag,
      kind: asset.kind,
      name: asset.name,
      serial: asset.serial,
      specs: asset.specs,
      status: asset.status,
      holder: asset.holder,
      holderLeaving: asset.holder_status === 'notice_period',
      assignedOn: asset.assigned_on,
      handedWith: asset.handed_with,
      locationId: asset.location_id,
      location: asset.location,
      purchasedOn: asset.purchased_on,
      cost: asset.cost,
      warrantyUntil: asset.warranty_until,
      notes: asset.notes,
      createdBy: asset.created_by,
      createdOn: asset.created_on,
      canManage: asset.can_manage,
      seesCost: asset.sees_cost,
      history,
    };
  },

  mine(actorId: string): Promise<MyAsset[]> {
    return callFn('asset_mine', [actorId], MyAssetRowSchema);
  },

  async options(actorId: string): Promise<AssetFormOptions> {
    const [row] = await callFn('asset_form_options', [actorId], AssetFormOptionsRowSchema);
    if (!row) throw new Error('asset_form_options returned no row');
    return row;
  },

  async save(actorId: string, input: AssetFormValues): Promise<{ assetId: string }> {
    const isNew = input.assetId === '';
    const [row] = await callFn(
      'asset_save',
      [
        actorId,
        input.assetId || null,
        input.kind,
        input.tag,
        input.name,
        input.serial || null,
        input.specs || null,
        input.locationId || null,
        input.purchasedOn || null,
        input.cost,
        input.warrantyUntil || null,
        input.notes || null,
        isNew ? input.assignTo || null : null,
        isNew && input.assignTo ? input.assignedOn || null : null,
        isNew && input.assignTo ? input.handedWith || null : null,
        today(),
      ],
      SavedAssetRowSchema,
    );
    if (!row) throw new Error('asset_save returned no row');
    return { assetId: row.asset_id };
  },

  assign(actorId: string, input: AssignFormValues): Promise<void> {
    return execFn('asset_assign', [
      actorId,
      input.assetId,
      input.employeeId,
      input.on,
      input.handedWith || null,
      input.note || null,
      today(),
    ]);
  },

  async takeBack(actorId: string, input: TakeBackFormValues): Promise<{ status: AssetStatus }> {
    const [row] = await callFn(
      'asset_take_back',
      [actorId, input.assetId, input.condition, input.on, input.note || null, today()],
      NewStatusRowSchema,
    );
    if (!row) throw new Error('asset_take_back returned no row');
    return row;
  },

  async changeStatus(actorId: string, input: StatusFormValues): Promise<{ status: AssetStatus }> {
    const [row] = await callFn(
      'asset_change_status',
      [actorId, input.assetId, input.action, input.on, input.note || null, today()],
      NewStatusRowSchema,
    );
    if (!row) throw new Error('asset_change_status returned no row');
    return row;
  },
};
