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
import {
  evaluateReopen,
  formatDateTime,
  formatLocalDate,
  impactHints,
  impactLabels,
  isReviewDue,
  localDateKey,
  statusLabels,
  tomorrowDateKey,
  validateReopenAnswers,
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

type View = 'home' | 'inbox' | 'later' | 'waiting' | 'review' | 'search';

const emptyReopenAnswers: ReopenAnswers = {
  newInformation: '',
  isNewInformation: '' as ReopenAnswers['isNewInformation'],
  lossIfClosed: '' as ReopenAnswers['lossIfClosed'],
  reversibility: '' as ReopenAnswers['reversibility'],
  newDecision: '',
};

const viewLabels: Record<View, string> = {
  home: '首页',
  inbox: '收件箱',
  later: '以后',
  waiting: '等待',
  review: '每周回顾',
  search: '查找',
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('content-type', 'application/json');
  const response = await fetch(url, {
    ...init,
    headers,
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!response.ok)
    throw new Error(data.error || '数据操作没有完成，请稍后重试。');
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

function statusDescription(status: LoopStatus) {
  if (status === 'inbox') return '还没有分类';
  if (status === 'now') return '值得现在投入注意力';
  if (status === 'later') return '现在不必思考';
  if (status === 'waiting') return '等待外部条件';
  return '已经得到足够好的答案';
}

export function CloseLoopApp() {
  const [loops, setLoops] = useState<LoopItem[]>([]);
  const [view, setView] = useState<View>('home');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
        if (active)
          setError(caught instanceof Error ? caught.message : '数据读取失败。');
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
      setNotice('已放入收件箱。');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '记录失败。');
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
      setNotice('已保存。');
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存失败。');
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
      setNotice('这个问题已关闭。');
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '关闭失败。');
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
          ? '已安排明天重新查看。'
          : '这个问题已重新打开。',
      );
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '重新打开失败。');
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
      setNotice('已删除。');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '删除失败。');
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
      <aside className="desktop-sidebar" aria-label="主导航">
        <div className="sidebar-brand">CloseLoop</div>
        <nav className="mt-10 space-y-1">
          <SideNavButton
            icon={CircleDot}
            label="首页"
            active={view === 'home'}
            onClick={() => setView('home')}
          />
          <SideNavButton
            icon={Inbox}
            label="收件箱"
            count={counts.inbox}
            active={view === 'inbox'}
            onClick={() => setView('inbox')}
          />
          <SideNavButton
            icon={Clock3}
            label="以后"
            count={counts.later}
            active={view === 'later'}
            onClick={() => setView('later')}
          />
          <SideNavButton
            icon={RotateCcw}
            label="等待"
            count={counts.waiting}
            active={view === 'waiting'}
            onClick={() => setView('waiting')}
          />
          <SideNavButton
            icon={ListChecks}
            label="每周回顾"
            active={view === 'review'}
            onClick={() => setView('review')}
          />
          <SideNavButton
            icon={Search}
            label="查找"
            active={view === 'search'}
            onClick={() => setView('search')}
          />
        </nav>
        <div className="mt-auto pt-8">
          <ThemeToggle
            mode={themeMode}
            resolved={resolvedTheme}
            onChange={setThemeMode}
          />
          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            记录。判断。关闭。忘记。
          </p>
        </div>
      </aside>

      <div className="app-main min-w-0">
        <header className="mobile-header">
          <span className="font-display text-lg font-semibold tracking-[-0.025em]">
            CloseLoop
          </span>
          <ThemeToggle
            compact
            mode={themeMode}
            resolved={resolvedTheme}
            onChange={setThemeMode}
          />
        </header>

        <main className="content-column">
          {error && (
            <div role="alert" className="error-banner">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="关闭错误提示"
              >
                关闭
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

        <nav className="mobile-bottom-nav" aria-label="主导航">
          <MobileNavButton
            icon={CircleDot}
            label="首页"
            active={view === 'home'}
            onClick={() => setView('home')}
          />
          <MobileNavButton
            icon={Inbox}
            label="收件箱"
            active={view === 'inbox'}
            count={counts.inbox}
            onClick={() => setView('inbox')}
          />
          <MobileNavButton
            icon={ListChecks}
            label="回顾"
            active={view === 'review'}
            onClick={() => setView('review')}
          />
          <MobileNavButton
            icon={Search}
            label="查找"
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
  const currentLabel = resolved === 'dark' ? '深色' : '浅色';

  if (compact) {
    const Icon = mode === 'system' ? Monitor : mode === 'dark' ? Moon : Sun;
    const label = mode === 'system' ? `自动 · ${currentLabel}` : currentLabel;
    return (
      <Button
        type="button"
        variant="ghost"
        size="lg"
        onClick={() => onChange(nextThemeMode(mode))}
        aria-label={`外观：${label}，点击切换`}
        title={`外观：${label}`}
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
    { value: 'system', label: '自动', icon: Monitor },
    { value: 'light', label: '浅色', icon: Sun },
    { value: 'dark', label: '深色', icon: Moon },
  ];

  return (
    <fieldset className="theme-picker">
      <legend className="sr-only">外观模式</legend>
      <div className="theme-picker-heading">
        <span>外观</span>
        <span>
          {mode === 'system'
            ? `跟随系统 · 当前${currentLabel}`
            : `固定${currentLabel}`}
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
  return (
    <div
      className="py-24 text-center text-sm text-muted-foreground"
      aria-live="polite"
    >
      正在读取你的问题…
    </div>
  );
}

function PageHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="page-heading">
      <p className="eyebrow">
        {
          viewLabels[
            title === '收件箱'
              ? 'inbox'
              : title === '以后'
                ? 'later'
                : title === '等待'
                  ? 'waiting'
                  : title === '查找'
                    ? 'search'
                    : 'review'
          ]
        }
      </p>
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
  const now = loops.filter((item) => item.status === 'now');
  const [dailyEncouragement, setDailyEncouragement] = useState<string>(
    DAILY_ENCOURAGEMENTS[0],
  );

  useEffect(() => {
    const refreshEncouragement = () => {
      setDailyEncouragement(encouragementForDate());
    };
    const timer = window.setTimeout(refreshEncouragement, 0);

    window.addEventListener('focus', refreshEncouragement);
    document.addEventListener('visibilitychange', refreshEncouragement);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refreshEncouragement);
      document.removeEventListener('visibilitychange', refreshEncouragement);
    };
  }, []);

  return (
    <>
      <section aria-labelledby="capture-heading">
        <p className="daily-encouragement">
          <span aria-hidden="true" />
          {dailyEncouragement}
        </p>
        <h1 id="capture-heading" className="home-question">
          现在有什么事情占着你的脑子？
        </h1>
        <form
          onSubmit={onCapture}
          className="capture-surface mt-5 flex items-end gap-3"
        >
          <label htmlFor="quick-capture" className="sr-only">
            快速记录
          </label>
          <textarea
            id="quick-capture"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={500}
            placeholder="写下来，先放在这里。"
            className="min-h-14 flex-1 resize-none bg-transparent py-1 text-[17px] leading-7 outline-none placeholder:text-muted-foreground/75"
          />
          <Button
            type="submit"
            size="icon-lg"
            aria-label="放入收件箱"
            disabled={!title.trim() || saving}
            className="mb-0.5 size-11 rounded-full"
          >
            <ArrowUp aria-hidden="true" />
          </Button>
        </form>
        <p className="mt-2 text-sm text-muted-foreground">
          无需分类，稍后再处理。按 Shift + Enter 换行。
        </p>
      </section>

      <section className="mt-12" aria-labelledby="now-heading">
        <div className="section-heading">
          <h2 id="now-heading">现在</h2>
          <span>{counts.now} 个问题</span>
        </div>
        {now.length ? (
          <LoopList loops={now} onOpen={onOpen} />
        ) : (
          <EmptyState title="现在没有需要处理的问题。" body="可以放心离开。" />
        )}
      </section>

      <nav
        aria-label="其他列表"
        className="quiet-counts mt-5 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card"
      >
        <button
          type="button"
          onClick={() => onNavigate('inbox')}
          className="quiet-count"
        >
          <Inbox aria-hidden="true" />
          收件箱 <span>{counts.inbox}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('later')}
          className="quiet-count"
        >
          以后 <span>{counts.later}</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('waiting')}
          className="quiet-count"
        >
          等待 <span>{counts.waiting}</span>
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
  return (
    <>
      <PageHeading
        title="收件箱"
        description="先判断它值得什么时候处理。其余内容可以稍后再补。"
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
                  {statusDescription(item.status)}
                </span>
              </button>
              <div className="inbox-controls">
                <label className="sr-only" htmlFor={`impact-${item.id}`}>
                  影响程度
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
                  <NativeSelectOption value="">影响程度</NativeSelectOption>
                  <NativeSelectOption value="high">高影响</NativeSelectOption>
                  <NativeSelectOption value="medium">中影响</NativeSelectOption>
                  <NativeSelectOption value="low">低影响</NativeSelectOption>
                </NativeSelect>
                <label className="sr-only" htmlFor={`status-${item.id}`}>
                  放到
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
                  <NativeSelectOption value="inbox">收件箱</NativeSelectOption>
                  <NativeSelectOption value="now">现在</NativeSelectOption>
                  <NativeSelectOption value="later">以后</NativeSelectOption>
                  <NativeSelectOption value="waiting">等待</NativeSelectOption>
                  <NativeSelectOption value="closed">已关闭</NativeSelectOption>
                </NativeSelect>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="收件箱是空的。" body="暂时没有需要分类的问题。" />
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
  const due = loops.filter((item) => isReviewDue(item.nextReviewDate));
  const resting = loops.filter((item) => !isReviewDue(item.nextReviewDate));
  const description =
    status === 'later'
      ? '在下次查看日期之前，不需要让它出现在首页。'
      : '等外部条件发生变化，再回来判断。';
  return (
    <>
      <PageHeading title={statusLabels[status]} description={description} />
      {due.length > 0 && (
        <section className="mt-9">
          <div className="section-heading">
            <h2>需要重新查看</h2>
            <span>{due.length}</span>
          </div>
          <LoopList loops={due} onOpen={onOpen} />
        </section>
      )}
      <section className={due.length ? 'mt-10' : 'mt-9'}>
        <div className="section-heading">
          <h2>{status === 'later' ? '暂时放下' : '仍在等待'}</h2>
          <span>{resting.length}</span>
        </div>
        {resting.length ? (
          <LoopList loops={resting} onOpen={onOpen} />
        ) : (
          <EmptyState
            title="这里暂时没有问题。"
            body="到期的问题仍会保留原来的状态。"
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
  const groups = [
    {
      title: '尚未分类',
      items: loops.filter((item) => item.status === 'inbox'),
    },
    { title: '现在', items: loops.filter((item) => item.status === 'now') },
    {
      title: '需要重新查看 · 以后',
      items: loops.filter(
        (item) => item.status === 'later' && isReviewDue(item.nextReviewDate),
      ),
    },
    {
      title: '需要重新查看 · 等待',
      items: loops.filter(
        (item) => item.status === 'waiting' && isReviewDue(item.nextReviewDate),
      ),
    },
  ];
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">每周回顾</p>
        <h1>现在真正值得你注意的是什么？</h1>
        <p>只看尚未分类、正在处理和已经到期的问题。</p>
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
                没有需要查看的问题。
              </p>
            )}
          </section>
        ))}
      </div>
      {total === 0 && (
        <div className="review-complete">
          <Check aria-hidden="true" />
          <span>本周回顾已完成。</span>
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
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<LoopStatus | 'all'>('all');
  const [impact, setImpact] = useState<Impact | 'all'>('all');
  const results = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('zh-CN');
    return loops.filter((item) => {
      const searchable = [item.title, item.note, item.decision]
        .filter(Boolean)
        .join('\n')
        .toLocaleLowerCase('zh-CN');
      return (
        (!normalized || searchable.includes(normalized)) &&
        (status === 'all' || item.status === status) &&
        (impact === 'all' || item.impact === impact)
      );
    });
  }, [impact, loops, query, status]);
  return (
    <>
      <PageHeading
        title="查找"
        description="已关闭的问题也会出现在搜索结果中。"
      />
      <div className="mt-7 space-y-3">
        <label htmlFor="search-loops" className="sr-only">
          搜索问题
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
            placeholder="搜索标题、记录或结论"
            className="h-12 rounded-xl pl-10 text-base"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="sr-only">按状态筛选</span>
            <NativeSelect
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as LoopStatus | 'all')
              }
              className="w-full"
            >
              <NativeSelectOption value="all">全部状态</NativeSelectOption>
              {(Object.keys(statusLabels) as LoopStatus[]).map((value) => (
                <NativeSelectOption key={value} value={value}>
                  {statusLabels[value]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <label>
            <span className="sr-only">按影响筛选</span>
            <NativeSelect
              value={impact}
              onChange={(event) =>
                setImpact(event.target.value as Impact | 'all')
              }
              className="w-full"
            >
              <NativeSelectOption value="all">全部影响</NativeSelectOption>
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
          <h2>结果</h2>
          <span>{results.length}</span>
        </div>
        {results.length ? (
          <LoopList loops={results} onOpen={onOpen} />
        ) : (
          <EmptyState
            title="没有找到相关问题。"
            body="可以尝试更短的关键词或清除筛选。"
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
                      ? '已到查看日期'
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
      <DialogContent className="detail-dialog" showCloseButton>
        {editing ? (
          <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="border-b border-border px-5 pb-5 pt-1 sm:px-7">
              <DialogTitle className="text-xl">编辑问题</DialogTitle>
              <DialogDescription>
                只保留下一步判断真正需要的信息。
              </DialogDescription>
            </DialogHeader>
            <div className="dialog-scroll form-stack">
              <Field label="标题" htmlFor="edit-title">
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
                <Field label="状态" htmlFor="edit-status">
                  <NativeSelect
                    id="edit-status"
                    value={draft.status}
                    onChange={(event) =>
                      setDraft({ ...draft, status: event.target.value })
                    }
                    className="w-full"
                  >
                    <NativeSelectOption value="inbox">
                      收件箱
                    </NativeSelectOption>
                    <NativeSelectOption value="now">现在</NativeSelectOption>
                    <NativeSelectOption value="later">以后</NativeSelectOption>
                    <NativeSelectOption value="waiting">
                      等待
                    </NativeSelectOption>
                  </NativeSelect>
                </Field>
                <Field label="影响" htmlFor="edit-impact">
                  <NativeSelect
                    id="edit-impact"
                    value={draft.impact}
                    onChange={(event) =>
                      setDraft({ ...draft, impact: event.target.value })
                    }
                    className="w-full"
                  >
                    <NativeSelectOption value="">未设置</NativeSelectOption>
                    <NativeSelectOption value="high">高影响</NativeSelectOption>
                    <NativeSelectOption value="medium">
                      中影响
                    </NativeSelectOption>
                    <NativeSelectOption value="low">低影响</NativeSelectOption>
                  </NativeSelect>
                </Field>
              </div>
              {draft.impact && (
                <p className="-mt-2 text-sm text-muted-foreground">
                  {impactHints[draft.impact as Impact]}
                </p>
              )}
              {(draft.status === 'later' || draft.status === 'waiting') && (
                <Field label="下次查看日期（可选）" htmlFor="edit-review">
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
                <Field label="在等什么？（可选）" htmlFor="edit-waiting">
                  <Input
                    id="edit-waiting"
                    value={draft.waitingFor}
                    onChange={(event) =>
                      setDraft({ ...draft, waitingFor: event.target.value })
                    }
                    placeholder="例如：等待对方回复"
                    className="h-11"
                  />
                </Field>
              )}
              <Field label="当前结论（可选）" htmlFor="edit-decision">
                <Textarea
                  id="edit-decision"
                  value={draft.decision}
                  onChange={(event) =>
                    setDraft({ ...draft, decision: event.target.value })
                  }
                  rows={4}
                />
              </Field>
              <Field label="补充记录（可选）" htmlFor="edit-note">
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
                取消
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={saving || !draft.title.trim()}
              >
                保存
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
                {statusDescription(item.status)}
              </DialogDescription>
            </DialogHeader>
            <div className="dialog-scroll detail-content">
              {item.status === 'closed' && (
                <section className="decision-block">
                  <p className="eyebrow">最终结论</p>
                  <p>{item.decision || '关闭时没有补充结论。'}</p>
                  <span>关闭于 {formatDateTime(item.closedAt)}</span>
                </section>
              )}
              {item.status !== 'closed' && item.decision && (
                <DetailSection label="当前结论" value={item.decision} />
              )}
              {item.waitingFor && (
                <DetailSection label="在等什么？" value={item.waitingFor} />
              )}
              {item.note && (
                <DetailSection label="补充记录" value={item.note} />
              )}
              {(item.status === 'later' || item.status === 'waiting') && (
                <DetailSection
                  label="下次查看"
                  value={formatLocalDate(item.nextReviewDate)}
                />
              )}
              {item.impact && (
                <div className="subtle-reminder">
                  <span>{impactHints[item.impact]}</span>
                  <p>
                    {item.impact === 'low'
                      ? '足够好的决定，可能就是最优决定。'
                      : '这个问题需要彻底搞清楚，还是已经足够解决？'}
                  </p>
                </div>
              )}
              {item.reopenCount > 0 && (
                <div className="history-block">
                  <p className="font-medium">
                    这个问题已经重新打开 {item.reopenCount} 次
                  </p>
                  {item.reopenCount >= 2 && (
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      这个问题已经被多次重新打开。请考虑：重复分析是否真的改善了决定，还是只延长了思考过程？
                    </p>
                  )}
                  <details className="mt-4">
                    <summary>查看重新打开历史</summary>
                    <div className="mt-4 space-y-5">
                      {[...item.reopenHistory].reverse().map((entry) => (
                        <div key={entry.id} className="history-entry">
                          <span>{formatDateTime(entry.reopenDate)}</span>
                          <p>
                            <strong>新的情况：</strong>
                            {entry.newInformation}
                          </p>
                          <p>
                            <strong>新的决定：</strong>
                            {entry.reason}
                          </p>
                          {entry.previousDecision && (
                            <p>
                              <strong>原结论：</strong>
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
                删除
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
                  编辑
                </Button>
              )}
              {item.status !== 'closed' ? (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => onRequestClose(item.id)}
                >
                  关闭这个问题
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => onRequestReopen(item.id)}
                >
                  <RotateCcw aria-hidden="true" />
                  重新打开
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
  const [decision, setDecision] = useState(item?.decision ?? '');
  if (!item) return null;
  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">关闭这个问题</DialogTitle>
          <DialogDescription>
            关闭表示：现有答案已经足够，继续分析暂时不会明显改善结果。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <p className="break-words font-medium">{item.title}</p>
          <Field label="最终结论（可选）" htmlFor="close-decision">
            <Textarea
              id="close-decision"
              value={decision}
              onChange={(event) => setDecision(event.target.value)}
              placeholder="例如：现有方案已经够用，新增收益不足以值得继续投入。"
              rows={5}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" size="lg" onClick={onClose}>
            取消
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={saving}
            onClick={() => void onConfirm(item.id, decision)}
          >
            关闭并从首页隐藏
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
  const [phase, setPhase] = useState<GuardPhase>(1);
  const [answers, setAnswers] = useState<ReopenAnswers>(emptyReopenAnswers);
  const [validation, setValidation] = useState('');
  if (!item) return null;
  const recommendation = evaluateReopen(item.impact, answers);

  function next() {
    setValidation('');
    if (phase === 1 && !answers.newInformation.trim())
      return setValidation('请先写下发生了什么实质性变化。');
    if (phase === 2 && !answers.isNewInformation)
      return setValidation('请选择一个答案。');
    if (phase === 3 && !answers.lossIfClosed)
      return setValidation('请选择一个答案。');
    if (phase === 4 && !answers.reversibility)
      return setValidation('请选择一个答案。');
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
        <DialogTitle className="sr-only">重新打开之前</DialogTitle>
        <DialogDescription className="sr-only">
          回答五个问题，判断是否出现了值得重新评估的新情况。
        </DialogDescription>
        <header className="guard-header">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label="返回"
            onClick={numericStep === 1 ? onClose : back}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <span>
            {numericStep
              ? `${numericStep} / 5`
              : phase === 'cooldown'
                ? '再等一天'
                : '建议'}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={onClose}
          >
            退出
          </Button>
        </header>
        <div className="guard-body">
          {phase === 1 && (
            <GuardTextQuestion
              title="发生了什么实质性变化？"
              hint="关闭这个问题以后，出现了什么新的信息、事件、限制条件或后果？"
              value={answers.newInformation}
              onChange={(value) =>
                setAnswers({ ...answers, newInformation: value })
              }
              placeholder="例如：政策发生变化，原来的结论已经不再适用。"
            />
          )}
          {phase === 2 && (
            <GuardChoiceQuestion
              title="这真的是新信息吗？"
              name="new-info"
              value={answers.isNewInformation}
              onChange={(value) =>
                setAnswers({
                  ...answers,
                  isNewInformation: value as ReopenAnswers['isNewInformation'],
                })
              }
              options={[
                ['yes', '是，关闭之后才出现'],
                ['no', '不是，当时已经知道'],
                ['unsure', '不确定'],
              ]}
              message={
                answers.isNewInformation === 'no'
                  ? '你可能不是因为出现了新信息，而是因为不确定感重新出现。'
                  : undefined
              }
            />
          )}
          {phase === 3 && (
            <GuardChoiceQuestion
              title="如果继续保持关闭，未来12个月会有什么明显损失吗？"
              name="loss"
              value={answers.lossIfClosed}
              onChange={(value) =>
                setAnswers({
                  ...answers,
                  lossIfClosed: value as ReopenAnswers['lossIfClosed'],
                })
              }
              options={[
                ['significant', '有，可能造成明显影响'],
                ['limited', '可能有，但影响有限'],
                ['none', '基本没有'],
              ]}
              message={
                answers.lossIfClosed === 'none'
                  ? '这个问题可能没有足够理由重新占用你的注意力。'
                  : undefined
              }
            />
          )}
          {phase === 4 && (
            <GuardChoiceQuestion
              title="原来的决定容易修改吗？"
              name="reversible"
              value={answers.reversibility}
              onChange={(value) =>
                setAnswers({
                  ...answers,
                  reversibility: value as ReopenAnswers['reversibility'],
                })
              }
              options={[
                ['easy', '很容易修改'],
                ['costly', '可以修改，但有一定成本'],
                ['hard', '很难修改或不可逆'],
              ]}
              message={
                item.impact === 'low' && answers.reversibility === 'easy'
                  ? '低影响、容易修改的决定，通常不会因为重复分析而明显改善。'
                  : undefined
              }
            />
          )}
          {phase === 5 && (
            <GuardTextQuestion
              title="重新打开以后，你具体需要做什么决定？"
              hint="写下一个明确的问题，而不是仅仅记录新的兴趣。"
              value={answers.newDecision}
              onChange={(value) =>
                setAnswers({ ...answers, newDecision: value })
              }
              placeholder="例如：决定现在是否申请这张信用卡。"
            />
          )}
          {phase === 'result' && (
            <div className="guard-result">
              <span className="result-mark">
                <Check aria-hidden="true" />
              </span>
              <h2>
                {recommendation === 'keepClosed'
                  ? '建议继续关闭'
                  : '可以考虑重新打开'}
              </h2>
              <p>
                {recommendation === 'keepClosed'
                  ? '目前似乎没有出现足以改变原结论的新情况。重新打开这个问题可能不会明显改善结果，但会重新占用你的注意力。'
                  : '关闭以后似乎出现了新的重要情况，重新评估可能有实际价值。'}
              </p>
              <div className="mt-8 grid gap-3">
                {recommendation === 'keepClosed' ? (
                  <>
                    <Button type="button" size="lg" onClick={onClose}>
                      继续关闭
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      disabled={saving}
                      onClick={reopenAnyway}
                    >
                      仍然重新打开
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
                      重新打开
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={onClose}
                    >
                      继续关闭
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
              <h2>明天再看</h2>
              <p>如果明天仍然觉得值得重新考虑，再打开也不迟。</p>
              <div className="mt-8 grid gap-3">
                <Button
                  type="button"
                  size="lg"
                  disabled={saving}
                  onClick={() => void onReopen(item.id, answers, 'tomorrow')}
                >
                  明天再看
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={saving}
                  onClick={() => void onReopen(item.id, answers, 'reopenNow')}
                >
                  现在重新打开
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={onClose}
                >
                  继续关闭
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
              继续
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
  if (!item) return null;
  return (
    <AlertDialog
      open={Boolean(item)}
      onOpenChange={(open) => !open && onClose()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除这个问题？</AlertDialogTitle>
          <AlertDialogDescription>
            “{item.title}”及它的关闭和重新打开历史都会被删除。此操作无法撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={saving}
            onClick={() => void onConfirm(item.id)}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
