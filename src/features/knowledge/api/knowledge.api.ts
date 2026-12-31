import { httpClient } from '@/shared/lib/http-client';
import { KNOWLEDGE_ENDPOINTS, type KbSpace } from '../constants/knowledge.constants';
import {
  EditGetSchema,
  EntriesSchema,
  EntryGetSchema,
  FeedSchema,
  OptionsSchema,
  SearchResultsSchema,
  SpacesSchema,
  VersionsSchema,
} from '../schemas/knowledge.schema';
import {
  addFilesAction,
  claimImageAction,
  deleteEntryAction,
  discardDraftAction,
  markReviewedAction,
  removeFileAction,
  requestFileUploadAction,
  requestImageUploadAction,
  restoreVersionAction,
  saveEntryAction,
  voteAction,
} from '../server/knowledge.actions';

export const knowledgeApi = {
  spaces: () => httpClient.get(KNOWLEDGE_ENDPOINTS.spaces, {}, SpacesSchema),
  entries: (space: KbSpace) =>
    httpClient.get(KNOWLEDGE_ENDPOINTS.entries(space), {}, EntriesSchema),
  owners: (space: KbSpace) => httpClient.get(KNOWLEDGE_ENDPOINTS.owners(space), {}, OptionsSchema),
  feed: (which: 'popular' | 'recent') =>
    httpClient.get(KNOWLEDGE_ENDPOINTS.feed, { which }, FeedSchema),
  entry: (id: string) => httpClient.get(KNOWLEDGE_ENDPOINTS.entry(id), {}, EntryGetSchema),
  edit: (id: string) => httpClient.get(KNOWLEDGE_ENDPOINTS.edit(id), {}, EditGetSchema),
  versions: (id: string) => httpClient.get(KNOWLEDGE_ENDPOINTS.versions(id), {}, VersionsSchema),
  policies: () => httpClient.get(KNOWLEDGE_ENDPOINTS.policies, {}, OptionsSchema),
  search: (q: string) => httpClient.get(KNOWLEDGE_ENDPOINTS.search, { q }, SearchResultsSchema),
  suggest: (team: KbSpace, text: string) =>
    httpClient.get(KNOWLEDGE_ENDPOINTS.suggest, { team, text }, SearchResultsSchema),
  save: saveEntryAction,
  restore: restoreVersionAction,
  discardDraft: discardDraftAction,
  markReviewed: markReviewedAction,
  remove: deleteEntryAction,
  vote: voteAction,
  requestFileUpload: requestFileUploadAction,
  addFiles: addFilesAction,
  removeFile: removeFileAction,
  requestImageUpload: requestImageUploadAction,
  claimImage: claimImageAction,
};
