/** Must match exit_letter_kind in SQL. */
export enum LetterKind {
  Relieving = 'relieving',
  Experience = 'experience',
}

/** Must match exit_reason in SQL. */
export enum ExitReason {
  Resigned = 'resigned',
  EndOfContract = 'end_of_contract',
  LetGo = 'let_go',
  Other = 'other',
}

/** Must match exit_main_reason in SQL. */
export enum ExitMainReason {
  Pay = 'pay',
  Growth = 'growth',
  Manager = 'manager',
  WorkLife = 'work_life',
  Relocation = 'relocation',
  Studies = 'studies',
  Personal = 'personal',
  Other = 'other',
}

/** Must match exit_answer in SQL. */
export enum ExitAnswer {
  Yes = 'yes',
  Maybe = 'maybe',
  No = 'no',
}

/** What leavers rate, 1 to 5. Keys match the insights' rating areas. */
export enum RatingArea {
  Manager = 'manager',
  Growth = 'growth',
  Pay = 'pay',
  Balance = 'balance',
  Team = 'team',
}

/** Who's looking at the insights. */
export enum InsightsViewer {
  Hr = 'hr',
  Ceo = 'ceo',
}
