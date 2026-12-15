import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import {
  PEOPLE_PAGE_SIZE,
  PHOTO_EXTENSIONS,
  PROFILE_MOMENTS_PAGE_SIZE,
  PHOTO_MAX_BYTES,
  PHOTO_STORAGE_PREFIX,
  PhotoType,
} from '../constants/people.constants';
import {
  DirectoryRowSchema,
  ProfileMomentCardRowSchema,
  type ProfileMomentsCursor,
  type ProfileMomentsPage,
  HistoryEntry,
  HistoryRowSchema,
  MyProfile,
  MyProfileRowSchema,
  PersonOption,
  PersonOptionSchema,
  ProfileDetails,
  ProfileDetailsRowSchema,
  ProfileRowSchema,
  SectionInput,
  SetSkillsInput,
  SkillOption,
  SkillOptionSchema,
  type DirectoryPage,
  type DirectoryQuery,
  type PersonProfile,
  AskMeAboutRowSchema,
  ClearPhotoRowSchema,
  PhotoRowSchema,
  ProfileOverviewRowSchema,
  SetPhotoRowSchema,
  type PhotoUploadTarget,
  type ProfileOverview,
  type SetAskMeAboutInput,
  IdRowSchema,
} from '../schemas/people.schema';
import { toColumns } from '../utils/profile.utils';
import { randomUUID } from 'node:crypto';
import { storage } from '@/server/storage/s3';

/** The database no longer points at the file, so a failed delete only leaves a harmless orphan. */
async function removeQuietly(key: string): Promise<void> {
  const failed = await storage.remove([key]).catch(() => [key]);
  if (failed.length > 0) console.error('Failed to delete old profile photo from storage', failed);
}

export const peopleRepository = {
  async listDirectory(actorId: string, query: DirectoryQuery): Promise<DirectoryPage> {
    const offset = (query.page - 1) * PEOPLE_PAGE_SIZE;
    const rows = await callFn(
      'people_list_directory',
      [actorId, query.search || null, PEOPLE_PAGE_SIZE, offset],
      DirectoryRowSchema,
    );
    return {
      total: rows[0]?.total_count ?? 0,
      people: rows.map((row) => ({
        id: row.employee_id,
        name: row.name,
        email: row.email,
        title: row.title,
        department: row.department,
        location: row.location,
        managerName: row.manager_name,
      })),
    };
  },

  async getProfile(actorId: string, employeeId: string): Promise<PersonProfile | null> {
    const [row] = await callFn('people_get_profile', [actorId, employeeId], ProfileRowSchema);
    if (!row) return null;
    return {
      id: row.employee_id,
      name: row.name,
      email: row.email,
      title: row.title,
      department: row.department,
      location: row.location,
      empCode: row.emp_code,
      joinDate: row.join_date,
    };
  },

  listOptions(actorId: string): Promise<PersonOption[]> {
    return callFn('people_list_options', [actorId], PersonOptionSchema);
  },

  async getMine(actorId: string): Promise<MyProfile | null> {
    const [row] = await callFn('profile_get_mine', [actorId], MyProfileRowSchema);
    return row ?? null;
  },

  async getDetails(actorId: string, employeeId: string): Promise<ProfileDetails | null> {
    const [row] = await callFn(
      'people_get_profile_details',
      [actorId, employeeId],
      ProfileDetailsRowSchema,
    );
    return row ?? null;
  },

  listHistory(actorId: string, employeeId: string): Promise<HistoryEntry[]> {
    return callFn('people_list_profile_history', [actorId, employeeId], HistoryRowSchema);
  },

  updateSection(actorId: string, input: SectionInput): Promise<void> {
    // jsonb parameters are sent as JSON text; Postgres parses them on arrival.
    return execFn('profile_update_section', [
      actorId,
      input.section,
      JSON.stringify(toColumns(input.data)),
    ]);
  },

  setSkills(actorId: string, input: SetSkillsInput): Promise<void> {
    return execFn('profile_set_skills', [actorId, JSON.stringify(input.skills)]);
  },

  searchSkills(actorId: string, query: string | null): Promise<SkillOption[]> {
    return callFn('skills_search', [actorId, query], SkillOptionSchema);
  },

  /** One page of the Activity tab. Asks for one extra row to know whether there's more. */
  async listMoments(
    actorId: string,
    employeeId: string,
    cursor: ProfileMomentsCursor | null,
  ): Promise<ProfileMomentsPage> {
    const rows = await callFn(
      'people_list_moments',
      [
        actorId,
        employeeId,
        cursor?.createdAt ?? null,
        cursor?.id ?? null,
        PROFILE_MOMENTS_PAGE_SIZE + 1,
      ],
      ProfileMomentCardRowSchema,
    );
    const items = rows.slice(0, PROFILE_MOMENTS_PAGE_SIZE);
    const last = items.at(-1);
    return {
      items,
      nextCursor:
        rows.length > PROFILE_MOMENTS_PAGE_SIZE && last
          ? { createdAt: last.createdAt, id: last.id }
          : null,
    };
  },

  async getOverview(actorId: string, employeeId: string): Promise<ProfileOverview | null> {
    const [row] = await callFn(
      'people_get_profile_overview',
      [actorId, employeeId],
      ProfileOverviewRowSchema,
    );
    return row ?? null;
  },

  async setAskMeAbout(actorId: string, input: SetAskMeAboutInput): Promise<string[]> {
    const [row] = await callFn(
      'profile_set_ask_me_about',
      [actorId, JSON.stringify(input.topics)],
      AskMeAboutRowSchema,
    );
    if (!row) throw new Error('profile_set_ask_me_about returned no row');
    return row.ask_me_about;
  },

  /** A short-lived link to someone's photo, or null when they have none. */
  async getPhotoUrl(actorId: string, employeeId: string): Promise<string | null> {
    const [row] = await callFn('people_get_photo', [actorId, employeeId], PhotoRowSchema);
    return row ? storage.signedUrl(row.storage_key) : null;
  },

  async requestPhotoUpload(actorId: string, contentType: PhotoType): Promise<PhotoUploadTarget> {
    // Same rule as moments: the key is ours, never the user's file name.
    const key = `${PHOTO_STORAGE_PREFIX}/${randomUUID()}.${PHOTO_EXTENSIONS[contentType]}`;
    const [row] = await callFn('upload_create', [actorId, key, contentType], IdRowSchema);
    if (!row) throw new Error('upload_create returned no row');
    const target = await storage.createUpload(key, contentType, PHOTO_MAX_BYTES);
    return { uploadId: row.id, ...target };
  },

  async setPhoto(actorId: string, uploadId: string): Promise<{ photoVersion: number }> {
    const [row] = await callFn('profile_set_photo', [actorId, uploadId], SetPhotoRowSchema);
    if (!row) throw new Error('profile_set_photo returned no row');
    if (row.old_storage_key) await removeQuietly(row.old_storage_key);
    return { photoVersion: row.photo_version };
  },

  async clearPhoto(actorId: string): Promise<void> {
    const [row] = await callFn('profile_clear_photo', [actorId], ClearPhotoRowSchema);
    if (row?.old_storage_key) await removeQuietly(row.old_storage_key);
  },
};
