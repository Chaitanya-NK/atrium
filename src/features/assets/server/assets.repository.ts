import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { todayIn } from '@/shared/utils/date.utils';
import {
  AssetEventRowSchema,
  AssetRequestRowSchema,
  CreatedRequestRowSchema,
  HandoverRowSchema,
  LeaverRowSchema,
  PersonAssetRowSchema,
  AssetFormOptionsRowSchema,
  AssetRowSchema,
  AssetSummaryRowSchema,
  AssetViewerRowSchema,
  MyAssetRowSchema,
  NewStatusRowSchema,
  SavedAssetRowSchema,
  type AssetDetail,
  type AssetRequest,
  type CancelRequestInput,
  type DecideFormValues,
  type Handover,
  type Leaver,
  type PersonAsset,
  type RequestFormValues,
  type AssetFormOptions,
  type AssetFormValues,
  type AssetsOverview,
  type AssignFormValues,
  type MyAsset,
  type StatusFormValues,
  type TakeBackFormValues,
} from '../schemas/assets.schema';
import { HolderState, type AssetStatus } from '../enums/assets.enums';

const today = () => todayIn(APP_TIME_ZONE);

export const assetsRepository = {
  /** Whether the viewer has an Assets page, sees every asset, and can change them. */
  async viewer(
    actorId: string,
  ): Promise<{ canManage: boolean; canRead: boolean; seesAll: boolean }> {
    const [row] = await callFn('asset_viewer', [actorId], AssetViewerRowSchema);
    return {
      canManage: row?.can_manage ?? false,
      canRead: Boolean(row?.read_scope),
      seesAll: row?.read_scope === 'all',
    };
  },

  /** null: the viewer has no Assets page (the route answers 404). */
  async list(actorId: string): Promise<AssetsOverview | null> {
    const [viewer] = await callFn('asset_viewer', [actorId], AssetViewerRowSchema);
    if (!viewer?.read_scope) return null;
    const assets = await callFn('asset_list', [actorId], AssetSummaryRowSchema);
    return { assets, canManage: viewer.can_manage, seesAll: viewer.read_scope === 'all' };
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
      holderState:
        asset.holder_status === 'notice_period'
          ? HolderState.Leaving
          : asset.holder_status === 'exited'
            ? HolderState.Left
            : HolderState.Here,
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

  /** Files a request; the IT people to tell come back for the server to email, not the browser. */
  async createRequest(
    actorId: string,
    input: RequestFormValues,
  ): Promise<{
    requestId: string;
    requester: string;
    assetLabel: string | null;
    notify: { email: string; name: string }[];
  }> {
    const isNew = input.kind === 'new';
    const [row] = await callFn(
      'asset_request_create',
      [
        actorId,
        input.kind,
        isNew ? input.assetKind || null : null,
        isNew ? null : input.assetId || null,
        input.details,
        isNew ? input.reason || null : null,
      ],
      CreatedRequestRowSchema,
    );
    if (!row) throw new Error('asset_request_create returned no row');
    return {
      requestId: row.request_id,
      requester: row.requester,
      assetLabel: row.asset_label,
      notify: row.notify,
    };
  },

  cancelRequest(actorId: string, input: CancelRequestInput): Promise<void> {
    return execFn('asset_request_cancel', [actorId, input.requestId]);
  },

  myRequests(actorId: string): Promise<AssetRequest[]> {
    return callFn('asset_my_requests', [actorId], AssetRequestRowSchema);
  },

  requests(actorId: string): Promise<AssetRequest[]> {
    return callFn('asset_request_list', [actorId], AssetRequestRowSchema);
  },

  decide(actorId: string, input: DecideFormValues): Promise<void> {
    return execFn('asset_request_decide', [
      actorId,
      input.requestId,
      input.decision,
      input.assetId || null,
      input.note || null,
      today(),
    ]);
  },

  leavers(actorId: string): Promise<Leaver[]> {
    return callFn('asset_leavers', [actorId], LeaverRowSchema);
  },

  /** null: no such person. */
  async handover(actorId: string, employeeId: string): Promise<Handover | null> {
    const [row] = await callFn('asset_handover', [actorId, employeeId], HandoverRowSchema);
    return row ?? null;
  },

  personAssets(actorId: string, employeeId: string): Promise<PersonAsset[]> {
    return callFn('asset_person_list', [actorId, employeeId], PersonAssetRowSchema);
  },
};
