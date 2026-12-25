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
