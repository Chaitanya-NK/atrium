/** Must match the sections in profile_update_section. */
export enum ProfileSection {
  Intro = 'intro',
  Contact = 'contact',
  Links = 'links',
  About = 'about',
  Responsibilities = 'responsibilities',
  Projects = 'projects',
}

/** Must match the chat_app enum in SQL. */
export enum ChatApp {
  Slack = 'slack',
  Teams = 'teams',
  GoogleChat = 'google_chat',
  Mattermost = 'mattermost',
}

export enum ProfileHistoryAction {
  ProfileUpdated = 'profile.updated',
  SkillsUpdated = 'skills.updated',
  PhotoUpdated = 'profile.photo_updated',
  PhotoRemoved = 'profile.photo_removed',
}

/** One weekday in the profile's "This week" strip. Attendance (Phase 2) will split Working into office/home. */
export enum WeekDayStatus {
  Working = 'working',
  Leave = 'leave',
  Holiday = 'holiday',
}

/** Which "Recent moments" card a moment fills on a profile. */
export enum ProfileMomentSlot {
  Post = 'post',
  KudosReceived = 'kudos_received',
  KudosGiven = 'kudos_given',
}

/** Tabs on a profile page. The value is what ?tab= holds in the URL. */
export enum ProfileTab {
  Overview = 'overview',
  About = 'about',
  Skills = 'skills',
  Activity = 'activity',
}
