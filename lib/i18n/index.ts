import { enMessages, messageCatalogs, type MessageKey } from './messages.ts';
import {
  defaultLocale,
  supportedLocales,
  type Locale,
  type MessageParameters,
} from './types.ts';

export { defaultLocale, enMessages, messageCatalogs, supportedLocales };
export type { Locale, MessageKey, MessageParameters };

export const localeStorageKey = 'closeloop.locale';

export const apiErrorCodes = [
  'INVALID_BODY',
  'INVALID_JSON',
  'INVALID_TEXT',
  'UNKNOWN_FIELD',
  'INVALID_TITLE',
  'INVALID_STATUS',
  'INVALID_IMPACT',
  'INVALID_REOPEN_ANSWERS',
  'TITLE_REQUIRED',
  'TITLE_TOO_LONG',
  'MISSING_ID',
  'INVALID_REOPEN_ACTION',
  'INVALID_REVIEW_DATE',
  'INVALID_LOCAL_DATE',
  'UNKNOWN_ACTION',
  'LOOP_NOT_FOUND',
  'REOPEN_GUARD_REQUIRED',
  'USE_CLOSE_FLOW',
  'CONFLICT',
  'ALREADY_CLOSED',
  'NOT_CLOSED',
  'COOLDOWN_NOT_ALLOWED',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];
export type ApiErrorMessageKey = `error.api.${ApiErrorCode}` & MessageKey;

export type Translator = (
  key: MessageKey,
  parameters?: MessageParameters,
) => string;

export function isLocale(value: unknown): value is Locale {
  return (
    typeof value === 'string' &&
    (supportedLocales as readonly string[]).includes(value)
  );
}

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return defaultLocale;
  const normalized = value.replace('_', '-').toLowerCase();
  if (normalized === 'zh' || normalized.startsWith('zh-')) return 'zh-CN';
  if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
  return defaultLocale;
}

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (
    typeof value === 'string' &&
    (apiErrorCodes as readonly string[]).includes(value)
  );
}

export function apiErrorMessage(locale: Locale, code: unknown): string {
  return translate(locale, apiErrorMessageKey(code));
}

export function apiErrorMessageKey(code: unknown): ApiErrorMessageKey {
  const safeCode: ApiErrorCode = isApiErrorCode(code) ? code : 'INTERNAL_ERROR';
  return `error.api.${safeCode}`;
}

export function translate(
  locale: Locale,
  key: MessageKey,
  parameters: MessageParameters = {},
): string {
  const template = messageCatalogs[locale][key] ?? enMessages[key];
  return template.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (match, name) =>
    Object.hasOwn(parameters, name) ? String(parameters[name]) : match,
  );
}

export function createTranslator(locale: Locale): Translator {
  return (key, parameters) => translate(locale, key, parameters);
}

export function formatNumber(
  value: number,
  locale: Locale = defaultLocale,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(locale, options).format(value);
}

function pluralKey(
  locale: Locale,
  count: number,
  singular: MessageKey,
  plural: MessageKey,
): MessageKey {
  return new Intl.PluralRules(locale).select(count) === 'one'
    ? singular
    : plural;
}

export function formatLoopCount(
  count: number,
  locale: Locale = defaultLocale,
): string {
  return translate(
    locale,
    pluralKey(locale, count, 'count.loop.one', 'count.loop.other'),
    { count: formatNumber(count, locale) },
  );
}

export function formatReopenCount(
  count: number,
  locale: Locale = defaultLocale,
): string {
  return translate(
    locale,
    pluralKey(locale, count, 'count.reopened.one', 'count.reopened.other'),
    { count: formatNumber(count, locale) },
  );
}

export function formatStepCount(
  step: number,
  total: number,
  locale: Locale = defaultLocale,
): string {
  return translate(locale, 'count.step', {
    step: formatNumber(step, locale),
    total: formatNumber(total, locale),
  });
}
