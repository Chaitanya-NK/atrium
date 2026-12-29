/** Must match policy_category in SQL. */
export enum PolicyCategory {
  People = 'people',
  It = 'it',
  Finance = 'finance',
  Other = 'other',
}

/** Where the viewer stands with a policy. Must match policies_list in SQL. */
export enum PolicyState {
  Due = 'due',
  Done = 'done',
  Reference = 'reference',
}
