/** Who does a task. Must match onboarding_owner in SQL (and its order). */
export enum OnboardingOwner {
  Hr = 'hr',
  It = 'it',
  Manager = 'manager',
  Joiner = 'joiner',
  Buddy = 'buddy',
}

/** Tasks that tick themselves. Must match onboarding_link in SQL. */
export enum OnboardingLink {
  Buddy = 'buddy',
  Laptop = 'laptop',
  Phone = 'phone',
  Accessory = 'accessory',
  AccessCard = 'access_card',
  Personal = 'personal',
  Bank = 'bank',
  Documents = 'documents',
  Kit = 'kit',
  Plan = 'plan',
  Policies = 'policies',
}

/** Must match onboarding_document_kind in SQL. */
export enum DocumentKind {
  IdProof = 'id_proof',
  Contract = 'contract',
}

/** Where a checklist is. Must match onboarding_stage in SQL. */
export enum OnboardingStage {
  Soon = 'soon',
  First30 = 'first30',
  Done = 'done',
}

/** The groups tasks are shown in, by days from the start date. */
export enum OnboardingPhase {
  Before = 'before',
  Day1 = 'day1',
  Week1 = 'week1',
  Month1 = 'month1',
}
