/** App field name → employee_profiles column. One table, used by every section save. */
export const FIELD_COLUMNS = {
  preferredName: 'preferred_name',
  pronouns: 'pronouns',
  bio: 'bio',
  phone: 'phone',
  sharePhone: 'share_phone',
  chatApp: 'chat_app',
  chatHandle: 'chat_handle',
  meetingUrl: 'meeting_url',
  homeCity: 'home_city',
  desk: 'desk',
  linkedinUrl: 'linkedin_url',
  githubUrl: 'github_url',
  xUrl: 'x_url',
  websiteUrl: 'website_url',
  aboutMd: 'about_md',
  responsibilitiesMd: 'responsibilities_md',
  projectsMd: 'projects_md',
} as const;

type FieldName = keyof typeof FIELD_COLUMNS;

const isField = (key: string): key is FieldName => key in FIELD_COLUMNS;

/** { linkedinUrl: '…' } → { linkedin_url: '…' }, for the jsonb argument. */
export function toColumns(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) => {
      if (!isField(key)) throw new Error(`Unknown profile field: ${key}`);
      return [FIELD_COLUMNS[key], value];
    }),
  );
}
