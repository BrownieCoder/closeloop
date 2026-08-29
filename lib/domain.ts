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

export const statusLabels: Record<LoopStatus, string> = {
  inbox: '收件箱',
  now: '现在',
  later: '以后',
  waiting: '等待',
  closed: '已关闭',
};

export const impactLabels: Record<Impact, string> = {
  high: '高影响',
  medium: '中影响',
  low: '低影响',
};

export const impactHints: Record<Impact, string> = {
  high: '值得深入分析',
  medium: '建议限制在约30分钟内决定',
  low: '建议5–10分钟内决定，接受足够好的答案',
};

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
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return localDateKey(date) === value;
}

export function dayAfterLocalDateKey(value: string): string | null {
  if (!isValidLocalDateKey(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + 1);
  return localDateKey(date);
}

export function isReviewDue(date: string | null, today = localDateKey()): boolean {
  return Boolean(date && isValidLocalDateKey(date) && date <= today);
}

export function formatLocalDate(date: string | null): string {
  if (!date) return '未设置';
  if (!isValidLocalDateKey(date)) return date;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  const value = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(value);
}

export function formatDateTime(value: string | null): string {
  if (!value) return '未记录';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function validateReopenAnswers(answers: ReopenAnswers): string | null {
  if (!answers.newInformation.trim()) return '请写下发生了什么实质性变化。';
  if (!answers.isNewInformation) return '请选择这是否真的是新信息。';
  if (!answers.lossIfClosed) return '请选择继续关闭可能造成的影响。';
  if (!answers.reversibility) return '请选择原来的决定是否容易修改。';
  if (!answers.newDecision.trim()) return '请写下重新打开后要做的具体决定。';
  return null;
}
