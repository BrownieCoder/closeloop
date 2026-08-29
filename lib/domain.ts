import {
  defaultLocale,
  translate,
  type Locale,
  type MessageKey,
} from './i18n/index.ts';

export type LoopStatus = 'inbox' | 'now' | 'later' | 'waiting' | 'closed';
export type Impact = 'high' | 'medium' | 'low';
export type ReopenRecommendation = 'keepClosed' | 'reopen';
export type ReopenAction = 'reopenNow' | 'tomorrow';

export type NewInformationAnswer = 'yes' | 'no' | 'unsure';
export type LossAnswer = 'significant' | 'limited' | 'none';
export type ReversibilityAnswer = 'easy' | 'costly' | 'hard';

export interface ReopenAnswers {
  newInformation: string;
  isNewInformation: NewInformationAnswer;
  lossIfClosed: LossAnswer;
  reversibility: ReversibilityAnswer;
  newDecision: string;
}

export interface ReopenHistoryEntry {
  id: string;
  reopenDate: string;
  previousClosedDate: string;
  previousDecision: string | null;
  newInformation: string;
  reason: string;
  answers: Pick<
    ReopenAnswers,
    'isNewInformation' | 'lossIfClosed' | 'reversibility'
  >;
  impactAtReopen: Impact | null;
  recommendation: ReopenRecommendation;
  chosenAction: ReopenAction;
  targetStatus: 'now' | 'later';
}

export interface ClosureHistoryEntry {
  id: string;
  closedAt: string;
  decision: string | null;
}

export interface LoopItem {
  id: string;
  title: string;
  status: LoopStatus;
  impact: Impact | null;
  note: string | null;
  waitingFor: string | null;
  decision: string | null;
  nextReviewDate: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  reopenCount: number;
  reopenHistory: ReopenHistoryEntry[];
  closureHistory: ClosureHistoryEntry[];
}

export type { Locale } from './i18n/index.ts';

export const statusLabelKeys: Record<LoopStatus, MessageKey> = {
  inbox: 'status.inbox',
  now: 'status.now',
  later: 'status.later',
  waiting: 'status.waiting',
  closed: 'status.closed',
};

export const impactLabelKeys: Record<Impact, MessageKey> = {
  high: 'impact.high',
  medium: 'impact.medium',
  low: 'impact.low',
};

export const impactHintKeys: Record<Impact, MessageKey> = {
  high: 'impactHint.high',
  medium: 'impactHint.medium',
  low: 'impactHint.low',
};

export function getStatusLabels(
  locale: Locale = defaultLocale,
): Record<LoopStatus, string> {
  return {
    inbox: translate(locale, statusLabelKeys.inbox),
    now: translate(locale, statusLabelKeys.now),
    later: translate(locale, statusLabelKeys.later),
    waiting: translate(locale, statusLabelKeys.waiting),
    closed: translate(locale, statusLabelKeys.closed),
  };
}

export function getImpactLabels(
  locale: Locale = defaultLocale,
): Record<Impact, string> {
  return {
    high: translate(locale, impactLabelKeys.high),
    medium: translate(locale, impactLabelKeys.medium),
    low: translate(locale, impactLabelKeys.low),
  };
}

export function getImpactHints(
  locale: Locale = defaultLocale,
): Record<Impact, string> {
  return {
    high: translate(locale, impactHintKeys.high),
    medium: translate(locale, impactHintKeys.medium),
    low: translate(locale, impactHintKeys.low),
  };
}

// Compatibility exports for callers that have not adopted LocaleProvider yet.
// New UI code should use the locale-aware getters above.
export const statusLabels: Record<LoopStatus, string> = getStatusLabels();
export const impactLabels: Record<Impact, string> = getImpactLabels();
export const impactHints: Record<Impact, string> = getImpactHints();

export function evaluateReopen(
  impact: Impact | null,
  answers: ReopenAnswers,
): ReopenRecommendation {
  const hardReopen =
    impact === 'high' ||
    answers.isNewInformation === 'yes' ||
    answers.lossIfClosed === 'significant' ||
    answers.reversibility === 'hard';

  if (hardReopen) return 'reopen';

  const keepSignals = [
    answers.isNewInformation === 'no',
    impact === 'low',
    answers.lossIfClosed === 'none',
    answers.reversibility === 'easy',
  ].filter(Boolean).length;

  return keepSignals >= 3 ? 'keepClosed' : 'reopen';
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function tomorrowDateKey(date = new Date()): string {
  const tomorrow = new Date(date);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return localDateKey(tomorrow);
}

export function isValidLocalDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return localDateKey(date) === value;
}

export function dayAfterLocalDateKey(value: string): string | null {
  if (!isValidLocalDateKey(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + 1);
  return localDateKey(date);
}

export function isReviewDue(
  date: string | null,
  today = localDateKey(),
): boolean {
  return Boolean(date && isValidLocalDateKey(date) && date <= today);
}

export function formatLocalDate(
  date: string | null,
  locale: Locale = defaultLocale,
): string {
  if (!date) return translate(locale, 'date.notSet');
  if (!isValidLocalDateKey(date)) return date;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const value = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(value);
}

export function formatDateTime(
  value: string | null,
  locale: Locale = defaultLocale,
): string {
  if (!value) return translate(locale, 'date.notRecorded');
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export const reopenValidationErrorCodes = [
  'REOPEN_NEW_INFORMATION_REQUIRED',
  'REOPEN_IS_NEW_INFORMATION_REQUIRED',
  'REOPEN_LOSS_IF_CLOSED_REQUIRED',
  'REOPEN_REVERSIBILITY_REQUIRED',
  'REOPEN_NEW_DECISION_REQUIRED',
] as const;

export type ReopenValidationErrorCode =
  (typeof reopenValidationErrorCodes)[number];

export const reopenValidationMessageKeys: Record<
  ReopenValidationErrorCode,
  MessageKey
> = {
  REOPEN_NEW_INFORMATION_REQUIRED: 'reopen.validation.newInformationRequired',
  REOPEN_IS_NEW_INFORMATION_REQUIRED:
    'reopen.validation.isNewInformationRequired',
  REOPEN_LOSS_IF_CLOSED_REQUIRED: 'reopen.validation.lossIfClosedRequired',
  REOPEN_REVERSIBILITY_REQUIRED: 'reopen.validation.reversibilityRequired',
  REOPEN_NEW_DECISION_REQUIRED: 'reopen.validation.newDecisionRequired',
};

export function getReopenValidationErrorCode(
  answers: ReopenAnswers,
): ReopenValidationErrorCode | null {
  if (!answers.newInformation.trim()) return 'REOPEN_NEW_INFORMATION_REQUIRED';
  if (!answers.isNewInformation) return 'REOPEN_IS_NEW_INFORMATION_REQUIRED';
  if (!answers.lossIfClosed) return 'REOPEN_LOSS_IF_CLOSED_REQUIRED';
  if (!answers.reversibility) return 'REOPEN_REVERSIBILITY_REQUIRED';
  if (!answers.newDecision.trim()) return 'REOPEN_NEW_DECISION_REQUIRED';
  return null;
}

export function translateReopenValidationError(
  code: ReopenValidationErrorCode,
  locale: Locale = defaultLocale,
): string {
  return translate(locale, reopenValidationMessageKeys[code]);
}

export function validateReopenAnswers(
  answers: ReopenAnswers,
  locale: Locale = defaultLocale,
): string | null {
  const code = getReopenValidationErrorCode(answers);
  return code ? translateReopenValidationError(code, locale) : null;
}
