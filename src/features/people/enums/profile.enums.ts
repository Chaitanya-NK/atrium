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
}
