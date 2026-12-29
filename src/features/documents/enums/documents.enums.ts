/** Must match document_category in SQL (and its order). */
export enum DocumentCategory {
  Id = 'id',
  Contract = 'contract',
  Education = 'education',
  Payroll = 'payroll',
}

/** Who added a document. Must match document_source in SQL. */
export enum DocumentSource {
  Self = 'self',
  Hr = 'hr',
  Welcome = 'welcome',
}
