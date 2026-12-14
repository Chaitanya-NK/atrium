export enum PickedImageStatus {
  Uploading = 'uploading',
  Ready = 'ready',
  Failed = 'failed',
}

export enum ImageRejection {
  TooMany = 'too_many',
  WrongType = 'wrong_type',
  TooLarge = 'too_large',
}

export enum MomentKind {
  Post = 'post',
  Kudos = 'kudos',
  Announcement = 'announcement',
}

/** Must match the filters accepted by moment_list_feed. */
export enum MomentFeedFilter {
  Everyone = 'everyone',
  MyTeams = 'my_teams',
  Kudos = 'kudos',
  Announcements = 'announcements',
}

export enum CelebrationKind {
  Birthday = 'birthday',
  Anniversary = 'anniversary',
  NewJoiner = 'new_joiner',
}

export enum CropAspect {
  Original = 'original',
  Square = 'square',
  Landscape = 'landscape',
  Wide = 'wide',
}
