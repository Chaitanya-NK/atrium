/** Must match asset_kind in SQL. */
export enum AssetKind {
  Laptop = 'laptop',
  Phone = 'phone',
  Accessory = 'accessory',
  AccessCard = 'access_card',
  Key = 'key',
}

/** Must match asset_status in SQL. */
export enum AssetStatus {
  InStock = 'in_stock',
  InUse = 'in_use',
  InRepair = 'in_repair',
  Retired = 'retired',
  Lost = 'lost',
}

/** How it came back. Must match asset_condition in SQL. */
export enum AssetCondition {
  Good = 'good',
  NeedsRepair = 'needs_repair',
  Damaged = 'damaged',
  NotReturned = 'not_returned',
}

/** Lines in an asset's history. Must match asset_event_kind in SQL. */
export enum AssetEventKind {
  Added = 'added',
  Assigned = 'assigned',
  Returned = 'returned',
  SentToRepair = 'sent_to_repair',
  BackFromRepair = 'back_from_repair',
  Retired = 'retired',
  Lost = 'lost',
  Found = 'found',
  Updated = 'updated',
}

/** The moves asset_change_status takes. */
export enum AssetStatusAction {
  Repair = 'repair',
  Repaired = 'repaired',
  Retire = 'retire',
  Found = 'found',
}

/** Where a warranty stands today. */
export enum WarrantyState {
  None = 'none',
  Ok = 'ok',
  EndsSoon = 'ends_soon',
  Ended = 'ended',
}

/** Must match asset_request_kind in SQL. */
export enum AssetRequestKind {
  New = 'new',
  Problem = 'problem',
}

/** Must match asset_request_status in SQL. */
export enum AssetRequestStatus {
  Waiting = 'waiting',
  Done = 'done',
  Declined = 'declined',
  Cancelled = 'cancelled',
}

/** IT's answers to a request. Keep in step with asset_request_decide. */
export enum RequestDecision {
  Give = 'give',
  Repair = 'repair',
  Handled = 'handled',
  Decline = 'decline',
}

/** Where one item on a leaver's checklist stands. */
export enum LeaverItemState {
  WithThem = 'with_them',
  Collected = 'collected',
  NotReturned = 'not_returned',
}

/** The Assets page's tabs; the value is what ?tab= holds. */
export enum AssetsTab {
  All = 'all',
  Requests = 'requests',
  Leaving = 'leaving',
}

/** Where the person who has an asset stands with the company. */
export enum HolderState {
  Here = 'here',
  Leaving = 'leaving',
  Left = 'left',
}
