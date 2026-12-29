/** Must match document_category in SQL (and its order). */
export enum DocumentCategory {
  Id = 'id',
  Contract = 'contract',
  Education = 'education',
  Payroll = 'payroll',
  /** HR's letters: relieving and experience. Only HR adds them. */
  Letters = 'letters',
}

/** Who added a document. Must match document_source in SQL. */
export enum DocumentSource {
  Self = 'self',
  Hr = 'hr',
  Welcome = 'welcome',
}
