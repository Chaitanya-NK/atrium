/** Must match project_status in SQL. */
export enum ProjectStatus {
  Planning = 'planning',
  Active = 'active',
  OnHold = 'on_hold',
  Completed = 'completed',
}

/** Set by hand by the lead. Must match project_health in SQL. */
export enum ProjectHealth {
  OnTrack = 'on_track',
  AtRisk = 'at_risk',
  Blocked = 'blocked',
}

/** Must match milestone_status in SQL. */
export enum MilestoneStatus {
  Upcoming = 'upcoming',
  InProgress = 'in_progress',
  Done = 'done',
}

/** The Projects page's two views; the value is what ?view= holds. */
export enum ProjectsView {
  Cards = 'cards',
  Timeline = 'timeline',
}

/** The status chips: open is everything not completed. */
export enum ProjectsFilter {
  Open = 'open',
  Active = 'active',
  Planning = 'planning',
  OnHold = 'on_hold',
  Completed = 'completed',
}

/** Whose weeks the allocation grid shows. The value is what the API and ?view= take. */
export enum AllocationView {
  Direct = 'direct',
  Under = 'under',
  Company = 'company',
}
