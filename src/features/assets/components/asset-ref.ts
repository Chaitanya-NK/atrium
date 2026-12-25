/** What the assign, take back and status dialogs need to know about the asset. */
export interface AssetRef {
  id: string;
  tag: string;
  name: string;
  /** Who has it now, if anyone. */
  holderName: string | null;
  assignedOn: string | null;
}
