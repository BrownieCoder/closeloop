'use client';

import {
  type KeyboardEvent,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronRight,
  CircleDot,
  Clock3,
  Inbox,
  ListChecks,
  Monitor,
  Moon,
  Pencil,
  RotateCcw,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/components/locale-provider';
import {
  evaluateReopen,
  isReviewDue,
  localDateKey,
  tomorrowDateKey,
  type Impact,
  type LoopItem,
  type LoopStatus,
  type ReopenAction,
  type ReopenAnswers,
} from '@/lib/domain';
import {
  DAILY_ENCOURAGEMENTS,
  encouragementForDate,
} from '@/lib/encouragement';
import {
  isThemeMode,
  nextThemeMode,
  resolveThemeMode,
  themeStorageKey,
  type ResolvedTheme,
  type ThemeMode,
} from '@/lib/theme';
import {
  apiErrorMessageKey,
  type MessageKey,
  type Translator,
} from '@/lib/i18n';

type View = 'home' | 'inbox' | 'later' | 'waiting' | 'review' | 'search';

const emptyReopenAnswers: ReopenAnswers = {
  newInformation: '',
  isNewInformation: '' as ReopenAnswers['isNewInformation'],
  lossIfClosed: '' as ReopenAnswers['lossIfClosed'],
  reversibility: '' as ReopenAnswers['reversibility'],
  newDecision: '',
};

const viewLabelKeys: Record<View, MessageKey> = {
  home: 'nav.home',
  inbox: 'nav.inbox',
  later: 'nav.later',
  waiting: 'nav.waiting',
  review: 'nav.review',
  search: 'nav.search',
};

const statusDescriptionKeys: Record<LoopStatus, MessageKey> = {
  inbox: 'statusDescription.inbox',
  now: 'statusDescription.now',
  later: 'statusDescription.later',
  waiting: 'statusDescription.waiting',
  closed: 'statusDescription.closed',
};

class ApiRequestError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'ApiRequestError';
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('content-type', 'application/json');
  const response = await fetch(url, {
    ...init,
    headers,
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string | { code?: string };
  };
  if (!response.ok) {
    const code =
      typeof data.error === 'object' && data.error?.code
        ? data.error.code
        : 'INTERNAL_ERROR';
    throw new ApiRequestError(code);
  }
  return data;
}

function applyThemeMode(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveThemeMode(
    mode,
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(resolved);
  root.dataset.themeMode = mode;
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((meta) =>
      meta.setAttribute('content', resolved === 'dark' ? '#111712' : '#f7f7f3'),
    );
  return resolved;
}

function statusDescription(t: Translator, status: LoopStatus) {
  return t(statusDescriptionKeys[status]);
}

export function CloseLoopApp() {
  const { t } = useI18n();
  const [loops, setLoops] = useState<LoopItem[]>([]);
  const [view, setView] = useState<View>('home');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [notice, setNotice] = useState('');
  const [captureTitle, setCaptureTitle] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [closeTargetId, setCloseTargetId] = useState<string | null>(null);
  const [reopenTargetId, setReopenTargetId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const [themeReady, setThemeReady] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(themeStorageKey);
    const initial = isThemeMode(saved) ? saved : 'system';
    const timer = window.setTimeout(() => {
      setThemeMode(initial);
      setResolvedTheme(applyThemeMode(initial));
      setThemeReady(true);
    }, 0);

    function syncFromAnotherTab(event: StorageEvent) {
      if (event.key !== themeStorageKey) return;
      setThemeMode(isThemeMode(event.newValue) ? event.newValue : 'system');
    }

    window.addEventListener('storage', syncFromAnotherTab);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', syncFromAnotherTab);
    };
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const syncTheme = () => setResolvedTheme(applyThemeMode(themeMode));
    syncTheme();
    window.localStorage.setItem(themeStorageKey, themeMode);
    if (themeMode === 'system') media.addEventListener('change', syncTheme);
    return () => media.removeEventListener('change', syncTheme);
  }, [themeMode, themeReady]);

  useEffect(() => {
    let active = true;
    requestJson<{ loops: LoopItem[] }>('/api/loops')
      .then((data) => {
        if (active) setLoops(data.loops);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(
            caught instanceof ApiRequestError
              ? apiErrorMessageKey(caught.code)
              : 'error.loadFailed',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    } else if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(
            registrations.map((registration) => registration.unregister()),
          ),
        )
        .catch(() => undefined);
    }
    return () => {
      active = false;
    };
  }, []);

  const byId = useCallback(
    (id: string | null) => loops.find((item) => item.id === id) ?? null,
    [loops],
  );

  function replaceLoop(updated: LoopItem) {
    setLoops((current) =>
      current
        .map((item) => (item.id === updated.id ? updated : item))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    );
  }

  async function capture(event?: SyntheticEvent<HTMLFormElement>) {
    event?.preventDefault();
    const title = captureTitle.trim();
    if (!title || saving) return;
    setSaving(true);
    setError(null);
    try {
      const data = await requestJson<{ loop: LoopItem }>('/api/loops', {
        method: 'POST',
        body: JSON.stringify({ title }),
      });
      setLoops((current) => [data.loop, ...current]);
      setCaptureTitle('');
      setNotice(t('notice.captured'));
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? apiErrorMessageKey(caught.code)
          : 'error.captureFailed',
      );
    } finally {
      setSaving(false);
    }
  }

  function captureKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  async function updateLoop(id: string, patch: Record<string, unknown>) {
    if (saving) return false;
    setSaving(true);
    setError(null);
    try {
      const data = await requestJson<{ loop: LoopItem }>('/api/loops', {
        method: 'PATCH',
        body: JSON.stringify({ id, action: 'update', ...patch }),
      });
      replaceLoop(data.loop);
      setNotice(t('notice.saved'));
      return true;
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? apiErrorMessageKey(caught.code)
          : 'error.saveFailed',
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function closeLoop(id: string, decision: string) {
    if (saving) return false;
    setSaving(true);
    setError(null);
    try {
      const data = await requestJson<{ loop: LoopItem }>('/api/loops', {
        method: 'PATCH',
        body: JSON.stringify({ id, action: 'close', decision }),
      });
      replaceLoop(data.loop);
      setSelectedId(null);
      setCloseTargetId(null);
      setNotice(t('notice.closed'));
      return true;
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? apiErrorMessageKey(caught.code)
          : 'error.closeFailed',
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function reopenLoop(
    id: string,
    answers: ReopenAnswers,
    reopenAction: ReopenAction,
  ) {
    if (saving) return false;
    setSaving(true);
    setError(null);
    try {
      const data = await requestJson<{ loop: LoopItem }>('/api/loops', {
        method: 'PATCH',
        body: JSON.stringify({
          id,
          action: 'reopen',
          answers,
          reopenAction,
          localToday: localDateKey(),
          localTomorrow: tomorrowDateKey(),
        }),
      });
      replaceLoop(data.loop);
      setSelectedId(null);
      setReopenTargetId(null);
      setNotice(
        reopenAction === 'tomorrow'
          ? t('notice.reviewTomorrow')
          : t('notice.reopened'),
      );
      return true;
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? apiErrorMessageKey(caught.code)
          : 'error.reopenFailed',
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function deleteLoop(id: string) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await requestJson<{ ok: true }>('/api/loops', {
        method: 'DELETE',
        body: JSON.stringify({ id }),
      });
      setLoops((current) => current.filter((item) => item.id !== id));
      setSelectedId(null);
      setDeleteTargetId(null);
      setNotice(t('notice.deleted'));
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? apiErrorMessageKey(caught.code)
          : 'error.deleteFailed',
      );
    } finally {
      setSaving(false);
    }
  }

  const counts = useMemo(
    () => ({
      inbox: loops.filter((item) => item.status === 'inbox').length,
      now: loops.filter((item) => item.status === 'now').length,
      later: loops.filter((item) => item.status === 'later').length,
      waiting: loops.filter((item) => item.status === 'waiting').length,
    }),
    [loops],
  );

  const selected = byId(selectedId);
  const closeTarget = byId(closeTargetId);
  const reopenTarget = byId(reopenTargetId);
  const deleteTarget = byId(deleteTargetId);

  return (
    <div className="app-shell min-h-dvh bg-background text-foreground">
      <aside className="desktop-sidebar" aria-label={t('nav.main')}>
        <div className="sidebar-brand">CloseLoop</div>
        <nav className="mt-10 space-y-1">
          <SideNavButton
            icon={CircleDot}
            label={t('nav.home')}
            active={view === 'home'}
            onClick={() => setView('home')}
          />
          <SideNavButton
            icon={Inbox}
            label={t('nav.inbox')}
            count={counts.inbox}
            active={view === 'inbox'}
            onClick={() => setView('inbox')}
          />
          <SideNavButton
            icon={Clock3}
            label={t('nav.later')}
            count={counts.later}
            active={view === 'later'}
            onClick={() => setView('later')}
          />
          <SideNavButton
            icon={RotateCcw}
            label={t('nav.waiting')}
            count={counts.waiting}
            active={view === 'waiting'}
            onClick={() => setView('waiting')}
          />
          <SideNavButton
            icon={ListChecks}
            label={t('nav.review')}
            active={view === 'review'}
            onClick={() => setView('review')}
          />
          <SideNavButton
            icon={Search}
            label={t('nav.search')}
            active={view === 'search'}
            onClick={() => setView('search')}
          />
        </nav>
        <div className="mt-auto pt-8">
          <div className="preferences-stack">
            <LanguageToggle />
            <ThemeToggle
              mode={themeMode}
              resolved={resolvedTheme}
              onChange={setThemeMode}
            />
          </div>
          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            {t('app.tagline')}
          </p>
        </div>
      </aside>

      <div className="app-main min-w-0">
        <header className="mobile-header">
          <span className="font-display text-lg font-semibold tracking-[-0.025em]">
            CloseLoop
          </span>
          <div className="mobile-header-actions">
            <LanguageToggle compact />
            <ThemeToggle
              compact
              mode={themeMode}
              resolved={resolvedTheme}
              onChange={setThemeMode}
            />
          </div>
        </header>

        <main className="content-column">
          {error && (
            <div role="alert" className="error-banner">
              <span>{t(error)}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label={t('error.dismissLabel')}
              >
                {t('common.close')}
              </button>
            </div>
          )}
          {loading ? (
            <QuietLoading />
          ) : (
            <>
              {view === 'home' && (
                <HomeView
                  loops={loops}
                  counts={counts}
                  title={captureTitle}
                  setTitle={setCaptureTitle}
                  onCapture={capture}
                  onKeyDown={captureKeyDown}
                  saving={saving}
                  onOpen={(id) => setSelectedId(id)}
                  onNavigate={setView}
                />
              )}
              {view === 'inbox' && (
                <InboxView
                  loops={loops.filter((item) => item.status === 'inbox')}
                  saving={saving}
                  onOpen={(id) => setSelectedId(id)}
                  onUpdate={updateLoop}
                  onClose={(id) => setCloseTargetId(id)}
                />
              )}
              {(view === 'later' || view === 'waiting') && (
                <StatusView
                  status={view}
                  loops={loops.filter((item) => item.status === view)}
                  onOpen={(id) => setSelectedId(id)}
                />
              )}
              {view === 'review' && (
                <WeeklyReview
                  loops={loops}
                  onOpen={(id) => setSelectedId(id)}
                />
              )}
              {view === 'search' && (
                <SearchView loops={loops} onOpen={(id) => setSelectedId(id)} />
              )}
            </>
          )}
        </main>

        <nav className="mobile-bottom-nav" aria-label={t('nav.main')}>
          <MobileNavButton
            icon={CircleDot}
            label={t('nav.home')}
            active={view === 'home'}
            onClick={() => setView('home')}
          />
          <MobileNavButton
            icon={Inbox}
            label={t('nav.inbox')}
            active={view === 'inbox'}
            count={counts.inbox}
            onClick={() => setView('inbox')}
          />
          <MobileNavButton
            icon={ListChecks}
            label={t('nav.reviewShort')}
            active={view === 'review'}
            onClick={() => setView('review')}
          />
          <MobileNavButton
            icon={Search}
            label={t('nav.search')}
            active={view === 'search'}
            onClick={() => setView('search')}
          />
        </nav>
      </div>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {notice}
      </div>

      <LoopDetailDialog
        key={selected?.id ?? 'detail-closed'}
        item={selected}
        saving={saving}
        onClose={() => setSelectedId(null)}
        onSave={updateLoop}
        onRequestClose={(id) => {
          setSelectedId(null);
          setCloseTargetId(id);
        }}
        onRequestReopen={(id) => {
          setSelectedId(null);
          setReopenTargetId(id);
        }}
        onRequestDelete={(id) => {
          setSelectedId(null);
          setDeleteTargetId(id);
        }}
      />
      <CloseDialog
        key={closeTarget?.id ?? 'close-closed'}
        item={closeTarget}
        saving={saving}
        onClose={() => setCloseTargetId(null)}
        onConfirm={closeLoop}
      />
      <ReopenGuard
        key={reopenTarget?.id ?? 'reopen-closed'}
        item={reopenTarget}
        saving={saving}
        onClose={() => setReopenTargetId(null)}
        onReopen={reopenLoop}
      />
      <DeleteDialog
        item={deleteTarget}
        saving={saving}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={deleteLoop}
      />
    </div>
  );
}

function SideNavButton({
  icon: Icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: typeof CircleDot;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className="side-nav-button"
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
      {count !== undefined && (
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {count}
        </span>
      )}
    </button>
  );
}

function MobileNavButton({
  icon: Icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: typeof CircleDot;
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className="mobile-nav-button"
    >
      <span className="relative">
        <Icon aria-hidden="true" />
        {Boolean(count) && <span className="nav-dot" />}
      </span>
      <span>{label}</span>
    </button>
  );
}

function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === 'en' ? 'zh-CN' : 'en';
  const currentLabel = t(locale === 'en' ? 'language.en' : 'language.zh-CN');
  const nextLabel = t(nextLocale === 'en' ? 'language.en' : 'language.zh-CN');

  if (compact) {
    return (
      <button
        type="button"
        className="language-compact-toggle"
        onClick={() => setLocale(nextLocale)}
        aria-label={`${t('language.label')}: ${nextLabel}`}
        title={`${t('language.label')}: ${nextLabel}`}
      >
        {t(locale === 'en' ? 'language.zh-CNShort' : 'language.enShort')}
      </button>
    );
  }

  return (
    <fieldset className="language-picker">
      <legend className="sr-only">{t('language.label')}</legend>
      <div className="language-picker-heading">
        <span>{t('language.label')}</span>
        <span>{currentLabel}</span>
      </div>
      <div className="language-segments">
        {(
          [
            ['en', t('language.enShort'), 'language.en'],
            ['zh-CN', t('language.zh-CNShort'), 'language.zh-CN'],
          ] as const
        ).map(([value, shortLabel, labelKey]) => (
          <button
            key={value}
            type="button"
            aria-label={t(labelKey)}
            aria-pressed={locale === value}
            onClick={() => setLocale(value)}
          >
            <span>{shortLabel}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ThemeToggle({
  compact = false,
  mode,
  resolved,
  onChange,
}: {
  compact?: boolean;
  mode: ThemeMode;
  resolved: ResolvedTheme;
  onChange: (mode: ThemeMode) => void;
}) {
  const { t } = useI18n();
  const currentLabel = t(resolved === 'dark' ? 'theme.dark' : 'theme.light');

  if (compact) {
    const Icon = mode === 'system' ? Monitor : mode === 'dark' ? Moon : Sun;
    const label =
      mode === 'system'
        ? t('theme.autoCurrent', { current: currentLabel })
        : currentLabel;
    return (
      <Button
        type="button"
        variant="ghost"
        size="lg"
        onClick={() => onChange(nextThemeMode(mode))}
        aria-label={t('theme.toggleLabel', { label })}
        title={t('theme.title', { label })}
        className="theme-compact-toggle"
      >
        <Icon aria-hidden="true" />
        <span>{label}</span>
      </Button>
    );
  }

  const options: Array<{
    value: ThemeMode;
    label: string;
    icon: typeof Monitor;
  }> = [
    { value: 'system', label: t('theme.system'), icon: Monitor },
    { value: 'light', label: t('theme.light'), icon: Sun },
    { value: 'dark', label: t('theme.dark'), icon: Moon },
  ];

  return (
    <fieldset className="theme-picker">
      <legend className="sr-only">{t('theme.modeLabel')}</legend>
      <div className="theme-picker-heading">
        <span>{t('theme.label')}</span>
        <span>
          {mode === 'system'
            ? t('theme.followingSystem', { current: currentLabel })
            : t('theme.fixed', { current: currentLabel })}
        </span>
      </div>
      <div className="theme-segments">
        {options.map((option) => {
          const Icon = option.icon;
          const selected = mode === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
            >
              <Icon aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function QuietLoading() {
  const { t } = useI18n();
  return (
    <div
      className="py-24 text-center text-sm text-muted-foreground"
      aria-live="polite"
    >
      {t('app.loading')}
    </div>
  );
}

function PageHeading({
  view,
  title,
  description,
}: {
  view: Exclude<View, 'home'>;
  title: string;
  description: string;
}) {
  const { t } = useI18n();
  return (
    <header className="page-heading">
      <p className="eyebrow">{t(viewLabelKeys[view])}</p>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

function HomeView({
  loops,
  counts,
  title,
  setTitle,
  onCapture,
  onKeyDown,
  saving,
  onOpen,
  onNavigate,
}: {
  loops: LoopItem[];
  counts: { inbox: number; now: number; later: number; waiting: number };
  title: string;
  setTitle: (value: string) => void;
  onCapture: (event: SyntheticEvent<HTMLFormElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  saving: boolean;
  onOpen: (id: string) => void;
  onNavigate: (view: View) => void;
}) {
  const { locale, t, formatLoopCount } = useI18n();
  const now = loops.filter((item) => item.status === 'now');
  const [dailyEncouragement, setDailyEncouragement] = useState<string>(
    DAILY_ENCOURAGEMENTS[0],
  );

  useEffect(() => {
    const refreshEncouragement = () => {
      setDailyEncouragement(encouragementForDate(new Date(), locale));
    };
    const timer = window.setTimeout(refreshEncouragement, 0);

    window.addEventListener('focus', refreshEncouragement);
    document.addEventListener('visibilitychange', refreshEncouragement);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refreshEncouragement);
      document.removeEventListener('visibilitychange', refreshEncouragement);
    };
  }, [locale]);

  return (
    <>
      <section aria-labelledby="capture-heading">
        <p className="daily-encouragement">
          <span aria-hidden="true" />
          {dailyEncouragement}
        </p>
        <h1 id="capture-heading" className="home-question">
          {t('home.question')}
        </h1>
        <form
          onSubmit={onCapture}
          className="capture-surface mt-5 flex items-end gap-3"
        >
          <label htmlFor="quick-capture" className="sr-only">
            {t('home.quickCapture')}
          </label>
          <textarea
            id="quick-capture"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={500}
            placeholder={t('home.capturePlaceholder')}
            className="min-h-14 flex-1 resize-none bg-transparent py-1 text-[17px] leading-7 outline-none placeholder:text-muted-foreground/75"
          />
          <Button
            type="submit"
            size="icon-lg"
            aria-label={t('home.captureAction')}
            disabled={!title.trim() || saving}
            className="mb-0.5 size-11 rounded-full"
          >
            <ArrowUp aria-hidden="true" />
          </Button>
        </form>
        <p className="mt-2 text-sm text-muted-foreground">
          {t('home.captureHint')}
        </p>
      </section>

      <section className="mt-12" aria-labelledby="now-heading">
        <div className="section-heading">
          <h2 id="now-heading">{t('home.now')}</h2>
          <span>{formatLoopCount(counts.now)}</span>
        </div>
        {now.length ? (
          <LoopList loops={now} onOpen={onOpen} />
        ) : (
          <EmptyState title={t('home.emptyTitle')} body={t('home.emptyBody')} />
        )}
      </section>

      <nav
        aria-label={t('nav.otherLists')}
        className="quiet-counts mt-5 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card"
      >
        <button
          type="button"
          onClick={() => onNavigate('inbox')}
          className="quiet-count"
        >
          <Inbox aria-hidden="true" />
          {t('nav.inbox')} <span>{counts.inbox}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('later')}
          className="quiet-count"
        >
          {t('nav.later')} <span>{counts.later}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('waiting')}
          className="quiet-count"
        >
          {t('nav.waiting')} <span>{counts.waiting}</span>
        </button>
      </nav>
    </>
  );
}

function InboxView({
  loops,
  saving,
  onOpen,
  onUpdate,
  onClose,
}: {
  loops: LoopItem[];
  saving: boolean;
  onOpen: (id: string) => void;
  onUpdate: (id: string, patch: Record<string, unknown>) => Promise<boolean>;
  onClose: (id: string) => void;
}) {
  const { t, statusLabels, impactLabels } = useI18n();
  return (
    <>
      <PageHeading
        view="inbox"
        title={t('nav.inbox')}
        description={t('inbox.description')}
      />
      {loops.length ? (
        <div className="mt-8 divide-y divide-border border-y border-border">
          {loops.map((item) => (
            <div key={item.id} className="inbox-row">
              <button
                type="button"
                onClick={() => onOpen(item.id)}
                className="min-w-0 flex-1 text-left"
              >
                <span className="block break-words text-[16px] font-medium leading-6">
                  {item.title}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {statusDescription(t, item.status)}
                </span>
              </button>
              <div className="inbox-controls">
                <label className="sr-only" htmlFor={`impact-${item.id}`}>
                  {t('impact.levelLabel')}
                </label>
                <NativeSelect
                  id={`impact-${item.id}`}
                  size="default"
                  value={item.impact ?? ''}
                  disabled={saving}
                  onChange={(event) =>
                    void onUpdate(item.id, {
                      impact: event.target.value || null,
                    })
                  }
                  className="w-full sm:w-32"
                >
                  <NativeSelectOption value="">
                    {t('impact.levelLabel')}
                  </NativeSelectOption>
                  {(Object.keys(impactLabels) as Impact[]).map((impact) => (
                    <NativeSelectOption key={impact} value={impact}>
                      {impactLabels[impact]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <label className="sr-only" htmlFor={`status-${item.id}`}>
                  {t('inbox.moveTo')}
                </label>
                <NativeSelect
                  id={`status-${item.id}`}
                  size="default"
                  value={item.status}
                  disabled={saving}
                  onChange={(event) => {
                    const next = event.target.value as LoopStatus;
                    if (next === 'closed') onClose(item.id);
                    else void onUpdate(item.id, { status: next });
                  }}
                  className="w-full sm:w-32"
                >
                  {(Object.keys(statusLabels) as LoopStatus[]).map((status) => (
                    <NativeSelectOption key={status} value={status}>
                      {statusLabels[status]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title={t('inbox.emptyTitle')} body={t('inbox.emptyBody')} />
      )}
    </>
  );
}

function StatusView({
  status,
  loops,
  onOpen,
}: {
  status: 'later' | 'waiting';
  loops: LoopItem[];
  onOpen: (id: string) => void;
}) {
  const { t, statusLabels } = useI18n();
  const due = loops.filter((item) => isReviewDue(item.nextReviewDate));
  const resting = loops.filter((item) => !isReviewDue(item.nextReviewDate));
  const description =
    status === 'later' ? t('later.description') : t('waiting.description');
  return (
    <>
      <PageHeading
        view={status}
        title={statusLabels[status]}
        description={description}
      />
      {due.length > 0 && (
        <section className="mt-9">
          <div className="section-heading">
            <h2>{t('statusView.dueHeading')}</h2>
            <span>{due.length}</span>
          </div>
          <LoopList loops={due} onOpen={onOpen} />
        </section>
      )}
      <section className={due.length ? 'mt-10' : 'mt-9'}>
        <div className="section-heading">
          <h2>
            {t(
              status === 'later'
                ? 'statusView.laterRestingHeading'
                : 'statusView.waitingRestingHeading',
            )}
          </h2>
          <span>{resting.length}</span>
        </div>
        {resting.length ? (
          <LoopList loops={resting} onOpen={onOpen} />
        ) : (
          <EmptyState
            title={t('statusView.emptyTitle')}
            body={t('statusView.emptyBody')}
          />
        )}
      </section>
    </>
  );
}

function WeeklyReview({
  loops,
  onOpen,
}: {
  loops: LoopItem[];
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const groups = [
    {
      title: t('review.uncategorized'),
      items: loops.filter((item) => item.status === 'inbox'),
    },
    {
      title: t('review.now'),
      items: loops.filter((item) => item.status === 'now'),
    },
    {
      title: t('review.laterDue'),
      items: loops.filter(
        (item) => item.status === 'later' && isReviewDue(item.nextReviewDate),
      ),
    },
    {
      title: t('review.waitingDue'),
      items: loops.filter(
        (item) => item.status === 'waiting' && isReviewDue(item.nextReviewDate),
      ),
    },
  ];
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">{t('nav.review')}</p>
        <h1>{t('review.question')}</h1>
        <p>{t('review.description')}</p>
      </header>
      <div className="mt-10 space-y-10">
        {groups.map((group) => (
          <section key={group.title}>
            <div className="section-heading">
              <h2>{group.title}</h2>
              <span>{group.items.length}</span>
            </div>
            {group.items.length ? (
              <LoopList loops={group.items} onOpen={onOpen} />
            ) : (
              <p className="border-b border-border py-5 text-sm text-muted-foreground">
                {t('review.groupEmpty')}
              </p>
            )}
          </section>
        ))}
      </div>
      {total === 0 && (
        <div className="review-complete">
          <Check aria-hidden="true" />
          <span>{t('review.complete')}</span>
        </div>
      )}
    </>
  );
}

function SearchView({
  loops,
  onOpen,
}: {
  loops: LoopItem[];
  onOpen: (id: string) => void;
}) {
  const { locale, t, statusLabels, impactLabels } = useI18n();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<LoopStatus | 'all'>('all');
  const [impact, setImpact] = useState<Impact | 'all'>('all');
  const results = useMemo(() => {
    const normalized = query.trim().normalize('NFKC').toLocaleLowerCase(locale);
    return loops.filter((item) => {
      const searchable = [item.title, item.note, item.decision]
        .filter(Boolean)
        .join('\n')
        .normalize('NFKC')
        .toLocaleLowerCase(locale);
      return (
        (!normalized || searchable.includes(normalized)) &&
        (status === 'all' || item.status === status) &&
        (impact === 'all' || item.impact === impact)
      );
    });
  }, [impact, locale, loops, query, status]);
  return (
    <>
      <PageHeading
        view="search"
        title={t('nav.search')}
        description={t('search.description')}
      />
      <div className="mt-7 space-y-3">
        <label htmlFor="search-loops" className="sr-only">
          {t('search.label')}
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="search-loops"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('search.placeholder')}
            className="h-12 rounded-xl pl-10 text-base"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="sr-only">{t('search.statusFilter')}</span>
            <NativeSelect
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as LoopStatus | 'all')
              }
              className="w-full"
            >
              <NativeSelectOption value="all">
                {t('search.allStatuses')}
              </NativeSelectOption>
              {(Object.keys(statusLabels) as LoopStatus[]).map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {statusLabels[value]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <label>
            <span className="sr-only">{t('search.impactFilter')}</span>
            <NativeSelect
              value={impact}
              onChange={(event) =>
                setImpact(event.target.value as Impact | 'all')
              }
              className="w-full"
            >
              <NativeSelectOption value="all">
                {t('search.allImpacts')}
              </NativeSelectOption>
              {(Object.keys(impactLabels) as Impact[]).map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {impactLabels[value]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        </div>
      </div>
      <section className="mt-8">
        <div className="section-heading">
          <h2>{t('search.results')}</h2>
          <span>{results.length}</span>
        </div>
        {results.length ? (
          <LoopList loops={results} onOpen={onOpen} />
        ) : (
          <EmptyState
            title={t('search.emptyTitle')}
            body={t('search.emptyBody')}
          />
        )}
      </section>
    </>
  );
}

function LoopList({
  loops,
  onOpen,
}: {
  loops: LoopItem[];
  onOpen: (id: string) => void;
}) {
  const { t, statusLabels, impactLabels, formatLocalDate } = useI18n();
  return (
    <div className="divide-y divide-border border-b border-border">
      {loops.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onOpen(item.id)}
          className="loop-row"
        >
          <span className="min-w-0 flex-1">
            <span className="block break-words text-[16px] font-medium leading-6">
              {item.title}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>{statusLabels[item.status]}</span>
              {item.impact && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{impactLabels[item.impact]}</span>
                </>
              )}
              {item.nextReviewDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isReviewDue(item.nextReviewDate)
                      ? t('date.reviewDue')
                      : formatLocalDate(item.nextReviewDate)}
                  </span>
                </>
              )}
            </span>
          </span>
          <ChevronRight
            className="mt-1 size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </button>
      ))}
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty-state">
      <CircleDot aria-hidden="true" />
      <p className="text-base font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function LoopDetailDialog({
  item,
  saving,
  onClose,
  onSave,
  onRequestClose,
  onRequestReopen,
  onRequestDelete,
}: {
  item: LoopItem | null;
  saving: boolean;
  onClose: () => void;
  onSave: (id: string, patch: Record<string, unknown>) => Promise<boolean>;
  onRequestClose: (id: string) => void;
  onRequestReopen: (id: string) => void;
  onRequestDelete: (id: string) => void;
}) {
  const {
    t,
    statusLabels,
    impactLabels,
    impactHints,
    formatLocalDate,
    formatDateTime,
    formatReopenCount,
  } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    item
      ? {
          title: item.title,
          status: item.status,
          impact: item.impact ?? '',
          note: item.note ?? '',
          waitingFor: item.waitingFor ?? '',
          decision: item.decision ?? '',
          nextReviewDate: item.nextReviewDate ?? '',
        }
      : {
          title: '',
          status: 'inbox',
          impact: '',
          note: '',
          waitingFor: '',
          decision: '',
          nextReviewDate: '',
        },
  );

  if (!item) return null;

  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onSave(item!.id, {
      title: draft.title,
      status: draft.status,
      impact: draft.impact || null,
      note: draft.note,
      waitingFor: draft.waitingFor,
      decision: draft.decision,
      nextReviewDate: draft.nextReviewDate,
    });
    if (saved) setEditing(false);
  }

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="detail-dialog"
        showCloseButton
        closeLabel={t('common.close')}
      >
        {editing ? (
          <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="border-b border-border px-5 pb-5 pt-1 sm:px-7">
              <DialogTitle className="text-xl">
                {t('loop.editTitle')}
              </DialogTitle>
              <DialogDescription>{t('loop.editDescription')}</DialogDescription>
            </DialogHeader>
            <div className="dialog-scroll form-stack">
              <Field label={t('loop.title')} htmlFor="edit-title">
                <Input
                  id="edit-title"
                  required
                  maxLength={500}
                  value={draft.title}
                  onChange={(event) =>
                    setDraft({ ...draft, title: event.target.value })
                  }
                  className="h-11"
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label={t('loop.status')} htmlFor="edit-status">
                  <NativeSelect
                    id="edit-status"
                    value={draft.status}
                    onChange={(event) =>
                      setDraft({ ...draft, status: event.target.value })
                    }
                    className="w-full"
                  >
                    {(['inbox', 'now', 'later', 'waiting'] as LoopStatus[]).map(
                      (status) => (
                        <NativeSelectOption key={status} value={status}>
                          {statusLabels[status]}
                        </NativeSelectOption>
                      ),
                    )}
                  </NativeSelect>
                </Field>
                <Field label={t('loop.impact')} htmlFor="edit-impact">
                  <NativeSelect
                    id="edit-impact"
                    value={draft.impact}
                    onChange={(event) =>
                      setDraft({ ...draft, impact: event.target.value })
                    }
                    className="w-full"
                  >
                    <NativeSelectOption value="">
                      {t('common.notSet')}
                    </NativeSelectOption>
                    {(Object.keys(impactLabels) as Impact[]).map((impact) => (
                      <NativeSelectOption key={impact} value={impact}>
                        {impactLabels[impact]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
              {draft.impact && (
                <p className="-mt-2 text-sm text-muted-foreground">
                  {impactHints[draft.impact as Impact]}
                </p>
              )}
              {(draft.status === 'later' || draft.status === 'waiting') && (
                <Field
                  label={t('loop.nextReviewOptional')}
                  htmlFor="edit-review"
                >
                  <Input
                    id="edit-review"
                    type="date"
                    value={draft.nextReviewDate}
                    onChange={(event) =>
                      setDraft({ ...draft, nextReviewDate: event.target.value })
                    }
                    className="h-11"
                  />
                </Field>
              )}
              {draft.status === 'waiting' && (
                <Field
                  label={t('loop.waitingForOptional')}
                  htmlFor="edit-waiting"
                >
                  <Input
                    id="edit-waiting"
                    value={draft.waitingFor}
                    onChange={(event) =>
                      setDraft({ ...draft, waitingFor: event.target.value })
                    }
                    placeholder={t('loop.waitingForPlaceholder')}
                    className="h-11"
                  />
                </Field>
              )}
              <Field
                label={t('loop.currentDecisionOptional')}
                htmlFor="edit-decision"
              >
                <Textarea
                  id="edit-decision"
                  value={draft.decision}
                  onChange={(event) =>
                    setDraft({ ...draft, decision: event.target.value })
                  }
                  rows={4}
                />
              </Field>
              <Field label={t('loop.noteOptional')} htmlFor="edit-note">
                <Textarea
                  id="edit-note"
                  value={draft.note}
                  onChange={(event) =>
                    setDraft({ ...draft, note: event.target.value })
                  }
                  rows={5}
                />
              </Field>
            </div>
            <DialogFooter className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setEditing(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={saving || !draft.title.trim()}
              >
                {t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <>
            <DialogHeader className="border-b border-border px-5 pb-5 pt-1 sm:px-7">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="status-pill">{statusLabels[item.status]}</span>
                {item.impact && <span>{impactLabels[item.impact]}</span>}
              </div>
              <DialogTitle className="break-words pr-8 text-[1.55rem] leading-tight tracking-[-0.03em]">
                {item.title}
              </DialogTitle>
              <DialogDescription>
                {statusDescription(t, item.status)}
              </DialogDescription>
            </DialogHeader>
            <div className="dialog-scroll detail-content">
              {item.status === 'closed' && (
                <section className="decision-block">
                  <p className="eyebrow">{t('loop.finalDecision')}</p>
                  <p>{item.decision || t('loop.noFinalDecision')}</p>
                  <span>
                    {t('loop.closedAt', {
                      date: formatDateTime(item.closedAt),
                    })}
                  </span>
                </section>
              )}
              {item.status !== 'closed' && item.decision && (
                <DetailSection
                  label={t('loop.currentDecision')}
                  value={item.decision}
                />
              )}
              {item.waitingFor && (
                <DetailSection
                  label={t('loop.waitingFor')}
                  value={item.waitingFor}
                />
              )}
              {item.note && (
                <DetailSection label={t('loop.note')} value={item.note} />
              )}
              {(item.status === 'later' || item.status === 'waiting') && (
                <DetailSection
                  label={t('loop.nextReview')}
                  value={formatLocalDate(item.nextReviewDate)}
                />
              )}
              {item.impact && (
                <div className="subtle-reminder">
                  <span>{impactHints[item.impact]}</span>
                  <p>
                    {item.impact === 'low'
                      ? t('loop.lowImpactReminder')
                      : t('loop.otherImpactReminder')}
                  </p>
                </div>
              )}
              {item.reopenCount > 0 && (
                <div className="history-block">
                  <p className="font-medium">
                    {formatReopenCount(item.reopenCount)}
                  </p>
                  {item.reopenCount >= 2 && (
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {t('loop.reopenRepeatedWarning')}
                    </p>
                  )}
                  <details className="mt-4">
                    <summary>{t('loop.reopenHistory')}</summary>
                    <div className="mt-4 space-y-5">
                      {[...item.reopenHistory].reverse().map((entry) => (
                        <div key={entry.id} className="history-entry">
                          <span>{formatDateTime(entry.reopenDate)}</span>
                          <p>
                            <strong>{t('loop.newSituation')}</strong>
                            {entry.newInformation}
                          </p>
                          <p>
                            <strong>{t('loop.newDecision')}</strong>
                            {entry.reason}
                          </p>
                          {entry.previousDecision && (
                            <p>
                              <strong>{t('loop.previousDecision')}</strong>
                              {entry.previousDecision}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                </div>
              )}
            </div>
            <DialogFooter className="dialog-actions flex-row flex-wrap">
              <Button
                type="button"
                variant="destructive"
                size="lg"
                onClick={() => onRequestDelete(item.id)}
              >
                <Trash2 aria-hidden="true" />
                {t('common.delete')}
              </Button>
              <div className="flex-1" />
              {item.status !== 'closed' && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => setEditing(true)}
                >
                  <Pencil aria-hidden="true" />
                  {t('common.edit')}
                </Button>
              )}
              {item.status !== 'closed' ? (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => onRequestClose(item.id)}
                >
                  {t('loop.closeAction')}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => onRequestReopen(item.id)}
                >
                  <RotateCcw aria-hidden="true" />
                  {t('loop.reopenAction')}
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="field-label">
        {label}
      </label>
      {children}
    </div>
  );
}

function DetailSection({ label, value }: { label: string; value: string }) {
  return (
    <section>
      <p className="eyebrow">{label}</p>
      <p className="mt-2 whitespace-pre-wrap break-words text-[16px] leading-7">
        {value}
      </p>
    </section>
  );
}

function CloseDialog({
  item,
  saving,
  onClose,
  onConfirm,
}: {
  item: LoopItem | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: (id: string, decision: string) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [decision, setDecision] = useState(item?.decision ?? '');
  if (!item) return null;
  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg" closeLabel={t('common.close')}>
        <DialogHeader>
          <DialogTitle className="text-xl">{t('close.title')}</DialogTitle>
          <DialogDescription>{t('close.description')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <p className="break-words font-medium">{item.title}</p>
          <Field
            label={t('close.finalDecisionOptional')}
            htmlFor="close-decision"
          >
            <Textarea
              id="close-decision"
              value={decision}
              onChange={(event) => setDecision(event.target.value)}
              placeholder={t('close.placeholder')}
              rows={5}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" size="lg" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={saving}
            onClick={() => void onConfirm(item.id, decision)}
          >
            {t('close.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type GuardPhase = 1 | 2 | 3 | 4 | 5 | 'result' | 'cooldown';

function ReopenGuard({
  item,
  saving,
  onClose,
  onReopen,
}: {
  item: LoopItem | null;
  saving: boolean;
  onClose: () => void;
  onReopen: (
    id: string,
    answers: ReopenAnswers,
    action: ReopenAction,
  ) => Promise<boolean>;
}) {
  const { t, formatNumber, validateReopenAnswers } = useI18n();
  const [phase, setPhase] = useState<GuardPhase>(1);
  const [answers, setAnswers] = useState<ReopenAnswers>(emptyReopenAnswers);
  const [validation, setValidation] = useState('');
  if (!item) return null;
  const recommendation = evaluateReopen(item.impact, answers);

  function next() {
    setValidation('');
    if (phase === 1 && !answers.newInformation.trim())
      return setValidation(t('reopen.validation.newInformationRequired'));
    if (phase === 2 && !answers.isNewInformation)
      return setValidation(t('reopen.validation.chooseAnswer'));
    if (phase === 3 && !answers.lossIfClosed)
      return setValidation(t('reopen.validation.chooseAnswer'));
    if (phase === 4 && !answers.reversibility)
      return setValidation(t('reopen.validation.chooseAnswer'));
    if (phase === 5) {
      const error = validateReopenAnswers(answers);
      if (error) return setValidation(error);
      return setPhase('result');
    }
    if (typeof phase === 'number') setPhase((phase + 1) as GuardPhase);
  }

  function back() {
    setValidation('');
    if (phase === 'result') setPhase(5);
    else if (phase === 'cooldown') setPhase('result');
    else if (typeof phase === 'number' && phase > 1)
      setPhase((phase - 1) as GuardPhase);
  }

  function reopenAnyway() {
    if (recommendation === 'keepClosed' && item!.impact === 'low')
      setPhase('cooldown');
    else void onReopen(item!.id, answers, 'reopenNow');
  }

  const numericStep = typeof phase === 'number' ? phase : null;
  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="guard-dialog" showCloseButton={false}>
        <DialogTitle className="sr-only">{t('reopen.title')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('reopen.description')}
        </DialogDescription>
        <header className="guard-header">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label={t('common.back')}
            onClick={numericStep === 1 ? onClose : back}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <span>
            {numericStep
              ? t('count.step', {
                  step: formatNumber(numericStep),
                  total: formatNumber(5),
                })
              : phase === 'cooldown'
                ? t('reopen.waitOneMoreDay')
                : t('reopen.recommendation')}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={onClose}
          >
            {t('common.exit')}
          </Button>
        </header>
        <div className="guard-body">
          {phase === 1 && (
            <GuardTextQuestion
              title={t('reopen.question1')}
              hint={t('reopen.question1Hint')}
              value={answers.newInformation}
              onChange={(value) =>
                setAnswers({ ...answers, newInformation: value })
              }
              placeholder={t('reopen.question1Placeholder')}
            />
          )}
          {phase === 2 && (
            <GuardChoiceQuestion
              title={t('reopen.question2')}
              name="new-info"
              value={answers.isNewInformation}
              onChange={(value) =>
                setAnswers({
                  ...answers,
                  isNewInformation: value as ReopenAnswers['isNewInformation'],
                })
              }
              options={[
                ['yes', t('reopen.newInformation.yes')],
                ['no', t('reopen.newInformation.no')],
                ['unsure', t('reopen.newInformation.unsure')],
              ]}
              message={
                answers.isNewInformation === 'no'
                  ? t('reopen.newInformationNoMessage')
                  : undefined
              }
            />
          )}
          {phase === 3 && (
            <GuardChoiceQuestion
              title={t('reopen.question3')}
              name="loss"
              value={answers.lossIfClosed}
              onChange={(value) =>
                setAnswers({
                  ...answers,
                  lossIfClosed: value as ReopenAnswers['lossIfClosed'],
                })
              }
              options={[
                ['significant', t('reopen.loss.significant')],
                ['limited', t('reopen.loss.limited')],
                ['none', t('reopen.loss.none')],
              ]}
              message={
                answers.lossIfClosed === 'none'
                  ? t('reopen.lossNoneMessage')
                  : undefined
              }
            />
          )}
          {phase === 4 && (
            <GuardChoiceQuestion
              title={t('reopen.question4')}
              name="reversible"
              value={answers.reversibility}
              onChange={(value) =>
                setAnswers({
                  ...answers,
                  reversibility: value as ReopenAnswers['reversibility'],
                })
              }
              options={[
                ['easy', t('reopen.reversibility.easy')],
                ['costly', t('reopen.reversibility.costly')],
                ['hard', t('reopen.reversibility.hard')],
              ]}
              message={
                item.impact === 'low' && answers.reversibility === 'easy'
                  ? t('reopen.easyLowImpactMessage')
                  : undefined
              }
            />
          )}
          {phase === 5 && (
            <GuardTextQuestion
              title={t('reopen.question5')}
              hint={t('reopen.question5Hint')}
              value={answers.newDecision}
              onChange={(value) =>
                setAnswers({ ...answers, newDecision: value })
              }
              placeholder={t('reopen.question5Placeholder')}
            />
          )}
          {phase === 'result' && (
            <div className="guard-result">
              <span className="result-mark">
                <Check aria-hidden="true" />
              </span>
              <h2>
                {recommendation === 'keepClosed'
                  ? t('reopen.keepClosedTitle')
                  : t('reopen.reopenTitle')}
              </h2>
              <p>
                {recommendation === 'keepClosed'
                  ? t('reopen.keepClosedBody')
                  : t('reopen.reopenBody')}
              </p>
              <div className="mt-8 grid gap-3">
                {recommendation === 'keepClosed' ? (
                  <>
                    <Button type="button" size="lg" onClick={onClose}>
                      {t('reopen.keepClosedAction')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      disabled={saving}
                      onClick={reopenAnyway}
                    >
                      {t('reopen.reopenAnywayAction')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      size="lg"
                      disabled={saving}
                      onClick={() =>
                        void onReopen(item.id, answers, 'reopenNow')
                      }
                    >
                      {t('reopen.reopenAction')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={onClose}
                    >
                      {t('reopen.keepClosedAction')}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
          {phase === 'cooldown' && (
            <div className="guard-result">
              <span className="result-mark">
                <Clock3 aria-hidden="true" />
              </span>
              <h2>{t('reopen.cooldownTitle')}</h2>
              <p>{t('reopen.cooldownBody')}</p>
              <div className="mt-8 grid gap-3">
                <Button
                  type="button"
                  size="lg"
                  disabled={saving}
                  onClick={() => void onReopen(item.id, answers, 'tomorrow')}
                >
                  {t('reopen.reviewTomorrowAction')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={saving}
                  onClick={() => void onReopen(item.id, answers, 'reopenNow')}
                >
                  {t('reopen.reopenNowAction')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={onClose}
                >
                  {t('reopen.keepClosedAction')}
                </Button>
              </div>
            </div>
          )}
          {validation && (
            <p role="alert" className="guard-error">
              {validation}
            </p>
          )}
        </div>
        {numericStep && (
          <footer className="guard-footer">
            <Button type="button" size="lg" onClick={next}>
              {t('common.continue')}
              <ArrowRight aria-hidden="true" />
            </Button>
          </footer>
        )}
      </DialogContent>
    </Dialog>
  );
}

function GuardTextQuestion({
  title,
  hint,
  value,
  onChange,
  placeholder,
}: {
  title: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="guard-question">
      <h2>{title}</h2>
      <p>{hint}</p>
      <label className="sr-only" htmlFor={`guard-${title}`}>
        {title}
      </label>
      <Textarea
        id={`guard-${title}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={7}
        className="mt-7 min-h-40 text-base leading-7"
      />
    </div>
  );
}

function GuardChoiceQuestion({
  title,
  name,
  value,
  onChange,
  options,
  message,
}: {
  title: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<[string, string]>;
  message?: string;
}) {
  return (
    <fieldset className="guard-question">
      <legend>{title}</legend>
      <div className="mt-7 grid gap-3">
        {options.map(([optionValue, label]) => (
          <label key={optionValue} className="choice-row">
            <input
              type="radio"
              name={name}
              value={optionValue}
              checked={value === optionValue}
              onChange={() => onChange(optionValue)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {message && <p className="choice-message">{message}</p>}
    </fieldset>
  );
}

function DeleteDialog({
  item,
  saving,
  onClose,
  onConfirm,
}: {
  item: LoopItem | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: (id: string) => Promise<void>;
}) {
  const { t } = useI18n();
  if (!item) return null;
  return (
    <AlertDialog
      open={Boolean(item)}
      onOpenChange={(open) => !open && onClose()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('delete.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('delete.description', { title: item.title })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={saving}
            onClick={() => void onConfirm(item.id)}
          >
            {t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
