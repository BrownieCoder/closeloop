'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  formatDateTime as formatDomainDateTime,
  formatLocalDate as formatDomainLocalDate,
  getImpactHints,
  getImpactLabels,
  getStatusLabels,
  validateReopenAnswers as validateDomainReopenAnswers,
  type Impact,
  type LoopStatus,
  type ReopenAnswers,
} from '@/lib/domain';
import {
  apiErrorMessage as getApiErrorMessage,
  createTranslator,
  defaultLocale,
  formatLoopCount as formatLocalizedLoopCount,
  formatNumber as formatLocalizedNumber,
  formatReopenCount as formatLocalizedReopenCount,
  formatStepCount as formatLocalizedStepCount,
  isLocale,
  localeStorageKey,
  normalizeLocale,
  type Locale,
  type Translator,
} from '@/lib/i18n';

export interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Translator;
  apiErrorMessage: (code: unknown) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatLoopCount: (count: number) => string;
  formatReopenCount: (count: number) => string;
  formatStepCount: (step: number, total: number) => string;
  formatLocalDate: (value: string | null) => string;
  formatDateTime: (value: string | null) => string;
  statusLabels: Record<LoopStatus, string>;
  impactLabels: Record<Impact, string>;
  impactHints: Record<Impact, string>;
  validateReopenAnswers: (answers: ReopenAnswers) => string | null;
}

function createI18nValue(
  locale: Locale,
  setLocale: (locale: Locale) => void,
): I18nContextValue {
  return {
    locale,
    setLocale,
    t: createTranslator(locale),
    apiErrorMessage: (code) => getApiErrorMessage(locale, code),
    formatNumber: (value, options) =>
      formatLocalizedNumber(value, locale, options),
    formatLoopCount: (count) => formatLocalizedLoopCount(count, locale),
    formatReopenCount: (count) => formatLocalizedReopenCount(count, locale),
    formatStepCount: (step, total) =>
      formatLocalizedStepCount(step, total, locale),
    formatLocalDate: (value) => formatDomainLocalDate(value, locale),
    formatDateTime: (value) => formatDomainDateTime(value, locale),
    statusLabels: getStatusLabels(locale),
    impactLabels: getImpactLabels(locale),
    impactHints: getImpactHints(locale),
    validateReopenAnswers: (answers) =>
      validateDomainReopenAnswers(answers, locale),
  };
}

const fallbackValue = createI18nValue(defaultLocale, () => undefined);
const LocaleContext = createContext<I18nContextValue>(fallbackValue);

function persistLocale(locale: Locale) {
  try {
    window.localStorage.setItem(localeStorageKey, locale);
  } catch {
    // The in-memory preference still works when storage is unavailable.
  }
}

export function LocaleProvider({
  children,
  initialLocale = defaultLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(() =>
    normalizeLocale(initialLocale),
  );
  const [preferencesReady, setPreferencesReady] = useState(false);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(normalizeLocale(nextLocale));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(localeStorageKey);
        if (isLocale(stored)) setLocaleState(stored);
      } catch {
        // Keep the default English locale when storage is unavailable.
      }
      setPreferencesReady(true);
    }, 0);

    function syncFromAnotherTab(event: StorageEvent) {
      if (event.key === localeStorageKey && isLocale(event.newValue)) {
        setLocaleState(event.newValue);
      }
    }

    window.addEventListener('storage', syncFromAnotherTab);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', syncFromAnotherTab);
    };
  }, []);

  useEffect(() => {
    if (!preferencesReady) return;
    document.documentElement.lang = locale;
    document.documentElement.dataset.locale = locale;
    const manifest = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    );
    if (manifest) {
      manifest.href =
        locale === 'zh-CN'
          ? '/manifest.zh-CN.webmanifest'
          : '/manifest.webmanifest';
    }
    persistLocale(locale);
  }, [locale, preferencesReady]);

  const value = useMemo(
    () => createI18nValue(locale, setLocale),
    [locale, setLocale],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  return useContext(LocaleContext);
}
