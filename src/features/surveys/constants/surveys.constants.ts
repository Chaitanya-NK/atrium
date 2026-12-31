import { RoleKey } from '@/shared/enums/role-key.enum';

/** Who can create surveys (the database checks survey.manage again). */
export const SURVEY_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Hr, RoleKey.Ceo, RoleKey.Admin];

export const QUESTION_KINDS = ['enps', 'rating', 'single', 'multi', 'comment'] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export const SURVEY_STATES = ['open', 'scheduled', 'draft', 'closed'] as const;
export type SurveyState = (typeof SURVEY_STATES)[number];
export const REPEAT_WEEKS = [1, 2, 4] as const;

export const TITLE_MAX = 120;
export const ABOUT_MAX = 1000;
export const QUESTION_MAX = 300;
export const LABEL_MAX = 40;
export const OPTION_MAX = 80;
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 8;
export const QUESTIONS_MAX = 20;
export const COMMENT_MAX = 2000;
export const OPEN_DAYS_MAX = 14;
/** A survey for one round stays open at most this many days. */
export const ONCE_MAX_DAYS = 60;
/** Results show, and groups can be picked, only from this many people up. */
export const MIN_PEOPLE = 5;

export const ANSWER_RULES = [
  'not_found',
  'closed',
  'already_answered',
  'missing_answer',
  'invalid_answer',
  'comment_too_long',
] as const;
export const SAVE_RULES = [
  'invalid_title',
  'about_too_long',
  'needs_dates',
  'in_the_past',
  'closes_before_opens',
  'too_long_open',
  'invalid_repeat',
  'invalid_open_days',
  'no_questions',
  'too_many_questions',
  'invalid_question',
  'invalid_options',
  'no_audience',
  'invalid_audience',
  'group_too_small',
  'too_few_people',
  'not_found',
  'started',
] as const;
export const STOP_RULES = ['not_found', 'not_repeating'] as const;
export const DELETE_RULES = ['not_found', 'started'] as const;

export const SURVEYS_ENDPOINTS = {
  mine: '/api/v1/surveys',
  questions: (roundId: string) => `/api/v1/surveys/rounds/${roundId}/questions`,
  manage: '/api/v1/surveys/manage',
  templates: '/api/v1/surveys/templates',
  survey: (id: string) => `/api/v1/surveys/${id}`,
  rounds: (surveyId: string) => `/api/v1/surveys/${surveyId}/rounds`,
  results: (roundId: string) => `/api/v1/surveys/rounds/${roundId}/results`,
  export: (roundId: string) => `/api/v1/surveys/rounds/${roundId}/export`,
} as const;

export const surveysKeys = {
  all: ['surveys'] as const,
  mine: () => [...surveysKeys.all, 'mine'] as const,
  questions: (roundId: string) => [...surveysKeys.all, 'questions', roundId] as const,
  manage: () => [...surveysKeys.all, 'manage'] as const,
  templates: () => [...surveysKeys.all, 'templates'] as const,
  survey: (id: string) => [...surveysKeys.all, 'survey', id] as const,
  rounds: (id: string) => [...surveysKeys.all, 'rounds', id] as const,
  results: (roundId: string) => [...surveysKeys.all, 'results', roundId] as const,
};
