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
