import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  CircleDot,
  Clock3,
  CloudDownload,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Info,
  Laptop,
  LoaderCircle,
  Package,
  PackageCheck,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import { formatDuration, formatRelativeTime, normalizeVersion } from './lib/format';
import type { AppSection, AppSettings, OperationResult, PackageItem, SystemInfo, TaskEvent } from './types';

const featuredApps = [
  { name: 'Google Chrome', id: 'Google.Chrome', description: 'مرورگر سریع و امن وب', category: 'مرورگر', symbol: 'C', tone: 'chrome' },
  { name: 'Visual Studio Code', id: 'Microsoft.VisualStudioCode', description: 'ویرایشگر کد و توسعه نرم‌افزار', category: 'توسعه', symbol: '</>', tone: 'vscode' },
  { name: 'Git', id: 'Git.Git', description: 'سیستم کنترل نسخه توزیع‌شده', category: 'توسعه', symbol: '⌘', tone: 'git' },
  { name: '7-Zip', id: '7zip.7zip', description: 'فشرده‌سازی و استخراج فایل‌ها', category: 'ابزار کاربردی', symbol: '7z', tone: 'sevenzip' },
  { name: 'VLC media player', id: 'VideoLAN.VLC', description: 'پخش‌کننده چندرسانه‌ای', category: 'چندرسانه‌ای', symbol: '▶', tone: 'vlc' },
  { name: 'PowerToys', id: 'Microsoft.PowerToys', description: 'ابزارهای پیشرفته برای ویندوز', category: 'ابزار کاربردی', symbol: '✳', tone: 'powertoys' },
];

const initialSettings: AppSettings = {
  theme: 'dark',
  checkUpdatesOnLaunch: false,
  closeToTray: false,
};

function App() {
  const api = window.nasbyar;
  const [activeSection, setActiveSection] = useState<AppSection>('home');
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [installed, setInstalled] = useState<PackageItem[]>([]);
  const [updates, setUpdates] = useState<PackageItem[]>([]);
  const [loadingInstalled, setLoadingInstalled] = useState(false);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PackageItem[]>([]);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [installedFilter, setInstalledFilter] = useState('');
  const [updateFilter, setUpdateFilter] = useState('');
  const [taskEvents, setTaskEvents] = useState<TaskEvent[]>([]);
  const [details, setDetails] = useState<{ id: string; text: string } | null>(null);
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  const isDesktop = Boolean(api);
  const wingetAvailable = Boolean(systemInfo?.wingetAvailable);
  const totalTasks = taskEvents.filter((event) => event.kind === 'success' || event.kind === 'error').length;

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  const loadInstalled = useCallback(async () => {
    if (!api) return;
    setLoadingInstalled(true);
    try {
      const result = await api.getInstalledPackages();
      setInstalled(result);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'دریافت فهرست نرم‌افزارها ناموفق بود.', 'error');
    } finally {
      setLoadingInstalled(false);
    }
  }, [api, showToast]);

  const loadUpdates = useCallback(async (quiet = false) => {
    if (!api) return;
    setLoadingUpdates(true);
    try {
      const result = await api.getUpdates();
      setUpdates(result);
      setLastChecked(new Date());
      if (!quiet) showToast(result.length ? `${result.length.toLocaleString('fa-IR')} به‌روزرسانی پیدا شد.` : 'همه نرم‌افزارها به‌روز هستند.', 'success');
    } catch (error) {
      if (!quiet) showToast(error instanceof Error ? error.message : 'بررسی به‌روزرسانی‌ها ناموفق بود.', 'error');
      setUpdates([]);
    } finally {
      setLoadingUpdates(false);
    }
  }, [api, showToast]);

  const refreshAll = useCallback(async () => {
    if (!api) {
      showToast('برای اجرای عملیات، برنامه را در نسخه دسکتاپ ویندوز باز کن.', 'info');
      return;
    }
    setBusyAction('refresh');
    try {
      const info = await api.getSystemInfo();
      setSystemInfo(info);
      if (!info.wingetAvailable) {
        showToast('WinGet در سیستم پیدا نشد. راهنمای نصب را از بخش وضعیت ببین.', 'error');
        return;
      }
      await Promise.all([loadInstalled(), loadUpdates(true)]);
      showToast('اطلاعات سیستم و به‌روزرسانی‌ها تازه‌سازی شد.', 'success');
    } finally {
      setBusyAction(null);
    }
  }, [api, loadInstalled, loadUpdates, showToast]);

  useEffect(() => {
    if (!api) return;
    let mounted = true;
    const unsubscribe = api.onTaskOutput((event) => {
      if (!mounted) return;
      setTaskEvents((current) => [event, ...current].slice(0, 100));
    });
    void Promise.all([api.getSystemInfo(), api.getSettings()]).then(([info, saved]) => {
      if (!mounted) return;
      setSystemInfo(info);
      setSettings(saved);
      document.documentElement.dataset.theme = saved.theme;
      if (info.wingetAvailable) {
        void loadInstalled();
        if (saved.checkUpdatesOnLaunch) void loadUpdates(true);
      }
    }).catch((error: unknown) => {
      if (mounted) showToast(error instanceof Error ? error.message : 'بررسی وضعیت سیستم ناموفق بود.', 'error');
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [api, loadInstalled, loadUpdates, showToast]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setActiveSection('discover');
        window.setTimeout(() => document.getElementById('package-search')?.focus(), 50);
      }
      if (event.key === 'Escape') setDetails(null);
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const filteredInstalled = useMemo(() => {
    const filter = installedFilter.trim().toLocaleLowerCase();
    if (!filter) return installed;
    return installed.filter((item) => `${item.name} ${item.id}`.toLocaleLowerCase().includes(filter));
  }, [installed, installedFilter]);

  const filteredUpdates = useMemo(() => {
    const filter = updateFilter.trim().toLocaleLowerCase();
    if (!filter) return updates;
    return updates.filter((item) => `${item.name} ${item.id}`.toLocaleLowerCase().includes(filter));
  }, [updates, updateFilter]);

  async function searchPackages(query = searchQuery) {
    const normalized = query.trim();
    setSearchQuery(query);
    if (normalized.length < 2) {
      showToast('برای جست‌وجو حداقل دو نویسه وارد کن.', 'info');
      return;
    }
    if (!api) {
      setSearchPerformed(true);
      setSearchResults([]);
      showToast('جست‌وجوی زنده فقط در نسخه دسکتاپ ویندوز فعال است.', 'info');
      return;
    }
    setLoadingSearch(true);
    setSearchPerformed(true);
    try {
      const result = await api.searchPackages(normalized);
      setSearchResults(result);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'جست‌وجو ناموفق بود.', 'error');
      setSearchResults([]);
    } finally {
      setLoadingSearch(false);
    }
  }

  async function runOperation(
    action: (id: string) => Promise<OperationResult>,
    id: string,
    actionKey: string,
    successMessage: string,
  ) {
    if (!api) {
      showToast('این عملیات به WinGet ویندوز نیاز دارد.', 'info');
      return;
    }
    setBusyAction(actionKey);
    try {
      const result = await action(id);
      if (!result.ok) throw new Error(result.error || 'عملیات ناموفق بود.');
      showToast(successMessage, 'success');
      await Promise.all([loadInstalled(), loadUpdates(true)]);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'اجرای عملیات ناموفق بود.', 'error');
    } finally {
      setBusyAction(null);
    }
  }

  async function installPackage(item: PackageItem) {
    const confirmed = window.confirm(`نرم‌افزار «${item.name}» با شناسه ${item.id} از منبع WinGet نصب شود؟\nپیش از نصب، ناشر و شناسه بسته را بررسی کن.`);
    if (!confirmed) return;
    await runOperation((id) => api!.installPackage(id), item.id, `install:${item.id}`, `درخواست نصب ${item.name} پایان یافت.`);
  }

  async function updatePackage(item: PackageItem) {
    await runOperation((id) => api!.updatePackage(id), item.id, `update:${item.id}`, `${item.name} به‌روزرسانی شد.`);
  }

  async function uninstallPackage(item: PackageItem) {
    const confirmed = window.confirm(`از حذف «${item.name}» مطمئنی؟\nاین عملیات توسط WinGet انجام می‌شود.`);
    if (!confirmed) return;
    await runOperation((id) => api!.uninstallPackage(id), item.id, `uninstall:${item.id}`, `${item.name} حذف شد.`);
  }

  async function updateAll() {
    if (!api) return showToast('این عملیات به نسخه دسکتاپ ویندوز نیاز دارد.', 'info');
    const confirmed = window.confirm(`تمام ${updates.length.toLocaleString('fa-IR')} به‌روزرسانی موجود نصب شوند؟`);
    if (!confirmed) return;
    setBusyAction('update-all');
    try {
      const result = await api.updateAllPackages();
      if (!result.ok) throw new Error(result.error || 'به‌روزرسانی گروهی ناموفق بود.');
      showToast('فرآیند به‌روزرسانی گروهی پایان یافت.', 'success');
      await Promise.all([loadInstalled(), loadUpdates(true)]);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'به‌روزرسانی گروهی ناموفق بود.', 'error');
    } finally {
      setBusyAction(null);
    }
  }

  async function showPackageDetails(item: PackageItem) {
    if (!api) return showToast('جزئیات زنده در نسخه دسکتاپ در دسترس است.', 'info');
    setBusyAction(`details:${item.id}`);
    try {
      const text = await api.getPackageDetails(item.id);
      setDetails({ id: item.id, text });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'دریافت جزئیات ناموفق بود.', 'error');
    } finally {
      setBusyAction(null);
    }
  }

  async function saveSetting(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    document.documentElement.dataset.theme = next.theme;
    if (api) {
      try {
        const saved = await api.saveSettings(next);
        setSettings(saved);
      } catch {
        showToast('ذخیره تنظیمات ناموفق بود.', 'error');
      }
    }
  }

  const openGuide = () => {
    if (api) void api.openWingetGuide();
    else window.open('https://learn.microsoft.com/windows/package-manager/winget/', '_blank', 'noopener,noreferrer');
  };

  const openLogs = () => {
    if (api) void api.openLogsFolder();
    else showToast('گزارش عملیات پس از اجرای نسخه دسکتاپ ساخته می‌شود.', 'info');
  };

  function jumpToSearch(query = '') {
    setActiveSection('discover');
    if (query) {
      setSearchQuery(query);
      void searchPackages(query);
    } else {
      window.setTimeout(() => document.getElementById('package-search')?.focus(), 80);
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        active={activeSection}
        onNavigate={setActiveSection}
        updateCount={updates.length}
        installedCount={installed.length}
        wingetAvailable={wingetAvailable}
      />
      <main className="main-area">
        <Topbar
          active={activeSection}
          busy={busyAction === 'refresh'}
          onRefresh={() => void refreshAll()}
          onHelp={openGuide}
          onSearch={() => jumpToSearch()}
        />
        <div className="page-scroll">
          {!isDesktop && <div className="preview-banner"><Info size={16} /><span>پیش‌نمایش رابط کاربری — برای نصب و مدیریت واقعی نرم‌افزارها، پروژه را روی ویندوز اجرا کن.</span></div>}
          {activeSection === 'home' && (
            <HomePage
              systemInfo={systemInfo}
              installedCount={installed.length}
              updateCount={updates.length}
              taskCount={totalTasks}
              isDesktop={isDesktop}
              busy={busyAction === 'refresh'}
              lastChecked={lastChecked}
              onDiscover={() => jumpToSearch()}
              onCheck={() => void refreshAll()}
              onNavigate={setActiveSection}
              onQuickSearch={(query) => jumpToSearch(query)}
            />
          )}
          {activeSection === 'discover' && (
            <DiscoverPage
              query={searchQuery}
              onQueryChange={setSearchQuery}
              onSearch={() => void searchPackages()}
              loading={loadingSearch}
              searched={searchPerformed}
              results={searchResults}
              busyAction={busyAction}
              onInstall={(item) => void installPackage(item)}
              onDetails={(item) => void showPackageDetails(item)}
              onFeatured={(query) => void searchPackages(query)}
              isDesktop={isDesktop}
            />
          )}
          {activeSection === 'updates' && (
            <UpdatesPage
              items={filteredUpdates}
              total={updates.length}
              filter={updateFilter}
              onFilterChange={setUpdateFilter}
              loading={loadingUpdates}
              busyAction={busyAction}
              lastChecked={lastChecked}
              onRefresh={() => void loadUpdates()}
              onUpdate={(item) => void updatePackage(item)}
              onUpdateAll={() => void updateAll()}
            />
          )}
          {activeSection === 'installed' && (
            <InstalledPage
              items={filteredInstalled}
              total={installed.length}
              filter={installedFilter}
              onFilterChange={setInstalledFilter}
              loading={loadingInstalled}
              busyAction={busyAction}
              onRefresh={() => void loadInstalled()}
              onUninstall={(item) => void uninstallPackage(item)}
              onDetails={(item) => void showPackageDetails(item)}
            />
          )}
          {activeSection === 'tasks' && <TasksPage events={taskEvents} onOpenLogs={openLogs} onClear={() => setTaskEvents([])} />}
          {activeSection === 'settings' && (
            <SettingsPage
              settings={settings}
              systemInfo={systemInfo}
              isDesktop={isDesktop}
              onChange={(patch) => void saveSetting(patch)}
              onOpenGuide={openGuide}
              onOpenLogs={openLogs}
            />
          )}
        </div>
      </main>
      {toast && <div className={`toast toast-${toast.type}`} role="status"><span className="toast-icon">{toast.type === 'success' ? <CheckCircle2 size={18} /> : toast.type === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}</span><span>{toast.message}</span><button onClick={() => setToast(null)} aria-label="بستن"><X size={15} /></button></div>}
      {details && <DetailsModal details={details} onClose={() => setDetails(null)} />}
    </div>
  );
}

function HomePage({
  systemInfo,
  installedCount,
  updateCount,
  taskCount,
  isDesktop,
  busy,
  lastChecked,
  onDiscover,
  onCheck,
  onNavigate,
  onQuickSearch,
}: {
  systemInfo: SystemInfo | null;
  installedCount: number;
  updateCount: number;
  taskCount: number;
  isDesktop: boolean;
  busy: boolean;
  lastChecked: Date | null;
  onDiscover: () => void;
  onCheck: () => void;
  onNavigate: (section: AppSection) => void;
  onQuickSearch: (query: string) => void;
}) {
  return (
    <div className="page-content home-page">
      <section className="hero-panel">
        <div className="hero-glow hero-glow-one" /><div className="hero-glow hero-glow-two" />
        <div className="hero-copy">
          <div className="hero-kicker"><Sparkles size={14} /> مدیریت نرم‌افزار، یک‌جا و بی‌دردسر</div>
          <h2>همیشه <span>به‌روز</span> بمان.</h2>
          <p>نرم‌افزارهایت را پیدا کن، نصب کن و به‌روزرسانی‌هایشان را از یک محیط ساده و فارسی مدیریت کن.</p>
          <div className="hero-actions">
            <button className="button button-primary" onClick={onDiscover}><Compass size={17} /> کشف نرم‌افزار <ArrowLeft size={16} /></button>
            <button className="button button-glass" onClick={onCheck} disabled={busy}><RefreshCw size={16} className={busy ? 'spin' : ''} /> بررسی به‌روزرسانی‌ها</button>
          </div>
          <div className="hero-meta"><span className="hero-meta-dot" /> {systemInfo?.wingetAvailable ? `متصل به WinGet ${systemInfo.wingetVersion ?? ''}` : isDesktop ? 'در انتظار اتصال به WinGet' : 'نسخه پیش‌نمایش رابط'}</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-a" /><div className="orbit orbit-b" />
          <div className="hero-device"><div className="device-top"><i /><i /><i /></div><div className="device-lines"><b /><b /><b /><b /></div><div className="device-center"><div className="device-check"><Check size={27} /></div><strong>به‌روز هستی!</strong><span>همه‌چیز مرتب است</span></div><div className="device-bottom"><span /><span /><span /></div></div>
          <div className="floating-chip chip-safe"><ShieldCheck size={15} /> دریافت مطمئن</div>
          <div className="floating-chip chip-update"><ArrowDownToLine size={15} /> به‌روزرسانی آسان</div>
        </div>
      </section>

      <div className="section-heading stats-heading"><div><h3>نمای کلی سیستم</h3><p>وضعیت نرم‌افزارهای دستگاه در یک نگاه</p></div><span className="last-update">{lastChecked ? `آخرین بررسی: ${formatRelativeTime(lastChecked)}` : 'هنوز بررسی انجام نشده'}</span></div>
      <section className="stats-grid">
        <StatCard icon={<Package size={19} />} label="نرم‌افزار نصب‌شده" value={installedCount} hint="برنامه‌های شناسایی‌شده" accent="blue" />
        <StatCard icon={<ArrowDownToLine size={19} />} label="به‌روزرسانی موجود" value={updateCount} hint={updateCount ? 'آماده نصب نسخه جدید' : 'برای بررسی، وضعیت را تازه کن'} accent="violet" />
        <StatCard icon={<Activity size={19} />} label="عملیات انجام‌شده" value={taskCount} hint="در نشست فعلی برنامه" accent="green" />
        <StatCard icon={<ShieldCheck size={19} />} label="وضعیت منبع" value={systemInfo?.wingetAvailable ? 'متصل' : 'نامشخص'} hint={systemInfo?.wingetAvailable ? 'Windows Package Manager' : 'نیازمند بررسی WinGet'} accent="amber" textual />
      </section>

      <div className="content-grid home-grid">
        <section className="surface-card featured-section">
          <div className="section-heading"><div><h3>شروع سریع</h3><p>ابزارهای پرکاربرد را راحت‌تر پیدا کن</p></div><button className="text-link" onClick={onDiscover}>مشاهده همه <ChevronLeft size={16} /></button></div>
          <div className="featured-grid">
            {featuredApps.slice(0, 4).map((item) => <button className="featured-app" key={item.id} onClick={() => onQuickSearch(item.name)}>
              <div className={`app-glyph ${item.tone}`}>{item.symbol}</div>
              <div className="featured-app-text"><strong>{item.name}</strong><span>{item.category}</span></div>
              <ArrowUpRight size={15} className="featured-arrow" />
            </button>)}
          </div>
        </section>
        <section className="surface-card status-section">
          <div className="section-heading"><div><h3>وضعیت اتصال</h3><p>پیش‌نیاز مدیریت نرم‌افزار</p></div><div className={`tiny-status ${systemInfo?.wingetAvailable ? 'good' : 'muted'}`}><i />{systemInfo?.wingetAvailable ? 'فعال' : 'بررسی‌نشده'}</div></div>
          <div className="connection-row"><div className="connection-icon"><Terminal size={18} /></div><div className="connection-copy"><strong>Windows Package Manager</strong><span>{systemInfo?.wingetVersion ? `نسخه ${systemInfo.wingetVersion}` : 'WinGet'}</span></div><span className={`connection-state ${systemInfo?.wingetAvailable ? 'connected' : ''}`}>{systemInfo?.wingetAvailable ? 'متصل' : 'نامشخص'}</span></div>
          <div className="connection-row"><div className="connection-icon"><Laptop size={18} /></div><div className="connection-copy"><strong>سیستم‌عامل</strong><span>{systemInfo?.platform === 'win32' ? 'Microsoft Windows' : systemInfo?.platform || 'در حال شناسایی'}</span></div><span className="connection-state">{systemInfo?.release || '—'}</span></div>
          {!systemInfo?.wingetAvailable && <button className="button button-soft full-button" onClick={() => onNavigate('settings')}>مشاهده راهنمای راه‌اندازی <ArrowLeft size={15} /></button>}
        </section>
      </div>

      <section className="bottom-callout"><div className="callout-icon"><Zap size={19} /></div><div><strong>به‌روزرسانی‌های سیستم را از دست نده</strong><span>یک بررسی سریع انجام بده تا از نسخه‌های جدید نرم‌افزارها باخبر شوی.</span></div><button className="button button-outline" onClick={() => onNavigate('updates')}>رفتن به به‌روزرسانی‌ها <ArrowLeft size={15} /></button></section>
    </div>
  );
}

function StatCard({ icon, label, value, hint, accent, textual = false }: { icon: ReactNode; label: string; value: number | string; hint: string; accent: string; textual?: boolean }) {
  return <div className="stat-card"><div className={`stat-icon ${accent}`}>{icon}</div><span className="stat-label">{label}</span><strong className={`stat-value ${textual ? 'value-text' : ''}`}>{typeof value === 'number' ? value.toLocaleString('fa-IR') : value}</strong><small>{hint}</small><div className={`stat-decoration ${accent}`} /></div>;
}

function DiscoverPage({
  query,
  onQueryChange,
  onSearch,
  loading,
  searched,
  results,
  busyAction,
  onInstall,
  onDetails,
  onFeatured,
  isDesktop,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onSearch: () => void;
  loading: boolean;
  searched: boolean;
  results: PackageItem[];
  busyAction: string | null;
  onInstall: (item: PackageItem) => void;
  onDetails: (item: PackageItem) => void;
  onFeatured: (query: string) => void;
  isDesktop: boolean;
}) {
  return <div className="page-content">
    <section className="discover-banner"><div className="discover-banner-icon"><Compass size={25} /></div><div><span className="section-eyebrow">مخزن نرم‌افزارها</span><h2>چی می‌خوای نصب کنی؟</h2><p>نام نرم‌افزار را وارد کن و بسته‌های موجود در منبع WinGet را ببین.</p></div><div className="discover-orbit"><CloudDownload size={66} strokeWidth={1.05} /></div></section>
    <form className="search-panel" onSubmit={(event) => { event.preventDefault(); onSearch(); }}>
      <div className="search-input-wrap"><Search size={19} /><input id="package-search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="مثلاً Chrome، Visual Studio Code یا Git..." autoComplete="off" /><kbd>Enter</kbd></div>
      <button className="button button-primary search-submit" disabled={loading || query.trim().length < 2} type="submit">{loading ? <LoaderCircle className="spin" size={17} /> : <Search size={17} />} جست‌وجو</button>
    </form>
    <div className="source-note"><span className="source-note-icon"><ShieldCheck size={14} /></span> نتایج از منبع WinGet مایکروسافت دریافت می‌شوند. پیش از نصب، نام ناشر و شناسه بسته را بررسی کن.</div>
    {searched ? <section className="results-section"><div className="section-heading"><div><h3>نتایج جست‌وجو</h3><p>{loading ? 'در حال دریافت فهرست بسته‌ها...' : `${results.length.toLocaleString('fa-IR')} بسته پیدا شد`}</p></div><div className="filter-chip"><Filter size={14} /> منبع: WinGet</div></div>
      {loading ? <div className="loading-state"><LoaderCircle size={27} className="spin" /><span>در حال جست‌وجو در مخزن نرم‌افزارها...</span></div> : results.length ? <div className="package-list">{results.map((item) => <PackageRow key={`${item.id}-${item.source}`} item={item} actionLabel="نصب" actionIcon={<Download size={15} />} busy={busyAction === `install:${item.id}`} onAction={() => onInstall(item)} onDetails={() => onDetails(item)} />)}</div> : <EmptyState icon={<Search size={24} />} title="نتیجه‌ای پیدا نشد" text="املای نام نرم‌افزار را بررسی کن یا عبارت دیگری را جست‌وجو کن." />}
    </section> : <>
      <section className="popular-section"><div className="section-heading"><div><h3>نرم‌افزارهای پیشنهادی</h3><p>برای شروع، یکی از گزینه‌های پرکاربرد را انتخاب کن</p></div><span className="muted-count">۶ پیشنهاد</span></div><div className="popular-grid">{featuredApps.map((item) => <button type="button" className="popular-card" key={item.id} onClick={() => onFeatured(item.name)}><div className={`app-glyph ${item.tone}`}>{item.symbol}</div><div className="popular-card-copy"><strong>{item.name}</strong><span>{item.description}</span></div><ArrowLeft size={16} /></button>)}</div></section>
      {!isDesktop && <div className="inline-hint"><Info size={16} /> اتصال به مخزن و نمایش نتایج واقعی پس از اجرای نسخه ویندوزی فعال می‌شود.</div>}
    </>}
  </div>;
}

function PackageRow({ item, actionLabel, actionIcon, busy, onAction, onDetails }: { item: PackageItem; actionLabel: string; actionIcon: ReactNode; busy: boolean; onAction: () => void; onDetails: () => void }) {
  return <article className="package-row"><div className={`package-row-icon ${getPackageTone(item.name)}`}>{getPackageInitial(item.name)}</div><div className="package-row-main"><strong>{item.name}</strong><span>{item.id}</span></div><div className="package-version"><small>نسخه</small><strong>{normalizeVersion(item.version)}</strong></div><div className="package-source"><span className="source-pill">{item.source || 'winget'}</span></div><div className="package-row-actions"><button className="button button-soft button-sm" onClick={onDetails} type="button">جزئیات</button><button className="button button-primary button-sm" onClick={onAction} disabled={busy} type="button">{busy ? <LoaderCircle size={14} className="spin" /> : actionIcon}{actionLabel}</button></div></article>;
}

function UpdatesPage({ items, total, filter, onFilterChange, loading, busyAction, lastChecked, onRefresh, onUpdate, onUpdateAll }: { items: PackageItem[]; total: number; filter: string; onFilterChange: (value: string) => void; loading: boolean; busyAction: string | null; lastChecked: Date | null; onRefresh: () => void; onUpdate: (item: PackageItem) => void; onUpdateAll: () => void }) {
  return <div className="page-content">
    <section className="page-intro-row"><div><div className="intro-icon violet"><ArrowDownToLine size={21} /></div><div><h2>نسخه‌های جدید آماده‌اند</h2><p>برنامه‌ها را به آخرین نسخه موجود در منبع WinGet ارتقا بده.</p></div></div><div className="intro-actions"><button className="button button-soft" type="button" onClick={onRefresh} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''} /> بررسی دوباره</button><button className="button button-primary" type="button" onClick={onUpdateAll} disabled={!total || Boolean(busyAction)}><ArrowDown size={16} /> به‌روزرسانی همه ({total.toLocaleString('fa-IR')})</button></div></section>
    <div className="update-summary"><div className="update-summary-icon"><CloudDownload size={20} /></div><div><strong>{total.toLocaleString('fa-IR')} به‌روزرسانی در انتظار</strong><span>{lastChecked ? `آخرین بررسی در ساعت ${formatRelativeTime(lastChecked)}` : 'برای دریافت فهرست تازه، دکمه بررسی دوباره را بزن.'}</span></div><div className="update-summary-number">{total.toLocaleString('fa-IR')}</div></div>
    <div className="list-toolbar"><div className="toolbar-search"><Search size={16} /><input value={filter} onChange={(event) => onFilterChange(event.target.value)} placeholder="جست‌وجو در فهرست به‌روزرسانی‌ها..." /></div><span className="muted-count">{items.length.toLocaleString('fa-IR')} مورد</span></div>
    {loading ? <div className="loading-state"><LoaderCircle size={27} className="spin" /><span>در حال بررسی نسخه‌های جدید...</span></div> : items.length ? <div className="surface-card table-card"><div className="table-head"><span>نرم‌افزار</span><span>نسخه فعلی</span><span>نسخه جدید</span><span>منبع</span><span>عملیات</span></div>{items.map((item) => <div className="table-row" key={item.id}><div className="table-app"><div className={`mini-app-icon ${getPackageTone(item.name)}`}>{getPackageInitial(item.name)}</div><div><strong>{item.name}</strong><small>{item.id}</small></div></div><span className="version-text">{normalizeVersion(item.version)}</span><span className="new-version"><ArrowLeft size={13} /> {normalizeVersion(item.availableVersion)}</span><span><span className="source-pill">{item.source || 'winget'}</span></span><span><button className="button button-primary button-sm" onClick={() => onUpdate(item)} disabled={Boolean(busyAction)}><RefreshCw size={14} /> به‌روزرسانی</button></span></div>)}</div> : <EmptyState icon={<BadgeCheck size={25} />} title="همه‌چیز به‌روز است" text="در حال حاضر به‌روزرسانی قابل‌دسترسی برای بسته‌های WinGet پیدا نشد." action={<button className="button button-soft" onClick={onRefresh}><RefreshCw size={15} /> بررسی مجدد</button>} />}
  </div>;
}

function InstalledPage({ items, total, filter, onFilterChange, loading, busyAction, onRefresh, onUninstall, onDetails }: { items: PackageItem[]; total: number; filter: string; onFilterChange: (value: string) => void; loading: boolean; busyAction: string | null; onRefresh: () => void; onUninstall: (item: PackageItem) => void; onDetails: (item: PackageItem) => void }) {
  return <div className="page-content">
    <section className="page-intro-row"><div><div className="intro-icon blue"><PackageCheck size={21} /></div><div><h2>کتابخانه نرم‌افزارهای تو</h2><p>برنامه‌های نصب‌شده را ببین، جست‌وجو کن و در صورت نیاز حذف کن.</p></div></div><div className="intro-actions"><button className="button button-soft" onClick={onRefresh} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''} /> تازه‌سازی فهرست</button></div></section>
    <div className="list-toolbar"><div className="toolbar-search"><Search size={16} /><input value={filter} onChange={(event) => onFilterChange(event.target.value)} placeholder="نام یا شناسه نرم‌افزار را جست‌وجو کن..." /></div><span className="muted-count">{items.length.toLocaleString('fa-IR')} از {total.toLocaleString('fa-IR')} برنامه</span></div>
    {loading ? <div className="loading-state"><LoaderCircle size={27} className="spin" /><span>در حال خواندن فهرست نرم‌افزارها...</span></div> : items.length ? <div className="surface-card table-card"><div className="installed-head"><span>نرم‌افزار</span><span>نسخه نصب‌شده</span><span>منبع</span><span>مدیریت</span></div>{items.map((item) => <div className="installed-row" key={`${item.id}-${item.name}`}><div className="table-app"><div className={`mini-app-icon ${getPackageTone(item.name)}`}>{getPackageInitial(item.name)}</div><div><strong>{item.name}</strong><small>{item.id}</small></div></div><span className="version-text">{normalizeVersion(item.version)}</span><span><span className="source-pill">{item.source || 'سیستم'}</span></span><div className="installed-actions"><button className="button button-soft button-sm" onClick={() => onDetails(item)} disabled={busyAction === `details:${item.id}`}>جزئیات</button><button className="icon-action danger" title="حذف نرم‌افزار" aria-label={`حذف ${item.name}`} onClick={() => onUninstall(item)} disabled={Boolean(busyAction)}><Trash2 size={15} /></button></div></div>)}</div> : <EmptyState icon={<Package size={25} />} title="فهرست خالی است" text="برای دریافت فهرست نصب‌شده‌ها، اتصال WinGet را بررسی و فهرست را تازه‌سازی کن." action={<button className="button button-soft" onClick={onRefresh}><RefreshCw size={15} /> تازه‌سازی</button>} />}
  </div>;
}

function TasksPage({ events, onOpenLogs, onClear }: { events: TaskEvent[]; onOpenLogs: () => void; onClear: () => void }) {
  return <div className="page-content">
    <section className="page-intro-row"><div><div className="intro-icon green"><Activity size={21} /></div><div><h2>گزارش فعالیت‌ها</h2><p>خروجی زنده نصب، حذف و به‌روزرسانی‌ها در این بخش نمایش داده می‌شود.</p></div></div><div className="intro-actions"><button className="button button-soft" onClick={onOpenLogs}><FileText size={15} /> پوشه گزارش‌ها</button><button className="button button-ghost" onClick={onClear} disabled={!events.length}>پاک‌سازی فهرست</button></div></section>
    {events.length ? <div className="task-feed">{events.map((event, index) => <div className="task-event" key={`${event.taskId}-${index}`}><div className={`task-event-icon ${event.kind}`}>{event.kind === 'success' ? <Check size={16} /> : event.kind === 'error' ? <AlertCircle size={16} /> : event.kind === 'start' ? <CircleDot size={16} /> : <LoaderCircle size={16} />}</div><div className="task-event-main"><strong>{event.label}</strong><span>{event.message}</span>{event.output && <pre>{event.output}</pre>}</div><div className="task-event-meta"><small>{event.kind === 'success' ? 'موفق' : event.kind === 'error' ? 'ناموفق' : event.kind === 'start' ? 'شروع' : 'در حال اجرا'}</small>{event.durationMs ? <small>{formatDuration(event.durationMs)}</small> : null}</div></div>)}</div> : <EmptyState icon={<Clock3 size={25} />} title="هنوز عملیاتی انجام نشده" text="وقتی نرم‌افزاری را نصب، حذف یا به‌روزرسانی کنی، گزارش آن اینجا نمایش داده می‌شود." />}
  </div>;
}

function SettingsPage({ settings, systemInfo, isDesktop, onChange, onOpenGuide, onOpenLogs }: { settings: AppSettings; systemInfo: SystemInfo | null; isDesktop: boolean; onChange: (patch: Partial<AppSettings>) => void; onOpenGuide: () => void; onOpenLogs: () => void }) {
  return <div className="page-content settings-page">
    <div className="settings-layout">
      <div className="settings-main">
        <section className="surface-card settings-card"><div className="settings-card-heading"><div className="settings-heading-icon"><Settings2 size={18} /></div><div><h3>ظاهر برنامه</h3><p>نمایش نصب‌یار را مطابق سلیقه‌ات تنظیم کن.</p></div></div><div className="setting-row"><div><strong>حالت نمایش</strong><span>انتخاب پوسته رنگی برنامه</span></div><div className="theme-choice"><button className={settings.theme === 'dark' ? 'selected' : ''} onClick={() => onChange({ theme: 'dark' })}><span className="theme-preview dark-preview" /> تیره</button><button className={settings.theme === 'light' ? 'selected' : ''} onClick={() => onChange({ theme: 'light' })}><span className="theme-preview light-preview" /> روشن</button></div></div></section>
        <section className="surface-card settings-card"><div className="settings-card-heading"><div className="settings-heading-icon violet"><RefreshCw size={18} /></div><div><h3>به‌روزرسانی‌ها</h3><p>رفتار بررسی نسخه‌های جدید را مدیریت کن.</p></div></div><div className="setting-row"><div><strong>بررسی هنگام اجرای برنامه</strong><span>پس از باز شدن نصب‌یار، نسخه‌های جدید بررسی شوند.</span></div><Toggle checked={settings.checkUpdatesOnLaunch} onChange={(checked) => onChange({ checkUpdatesOnLaunch: checked })} /></div><div className="setting-row"><div><strong>بستن برنامه به سینی سیستم</strong><span>با بستن پنجره، برنامه در پس‌زمینه باقی بماند. (در نسخه بعدی)</span></div><Toggle checked={settings.closeToTray} onChange={(checked) => onChange({ closeToTray: checked })} disabled /></div></section>
        <section className="surface-card settings-card"><div className="settings-card-heading"><div className="settings-heading-icon green"><ShieldCheck size={18} /></div><div><h3>مدیر بسته‌ها و منابع</h3><p>موتور دریافت نرم‌افزارهای نصب‌یار</p></div></div><div className="manager-card-row"><div className="manager-logo"><Terminal size={22} /></div><div><strong>Windows Package Manager (WinGet)</strong><span>منبع فعلی برای جست‌وجو، نصب، ارتقا و حذف</span></div><span className={`manager-badge ${systemInfo?.wingetAvailable ? 'active' : ''}`}>{systemInfo?.wingetAvailable ? 'فعال' : 'غیرفعال'}</span></div><div className="setting-row compact"><div><strong>راهنمای رسمی WinGet</strong><span>اطلاعات نصب و رفع مشکلات مدیر بسته‌ها</span></div><button className="button button-soft button-sm" onClick={onOpenGuide}>باز کردن راهنما <ExternalLink size={13} /></button></div></section>
      </div>
      <aside className="settings-aside"><div className="about-card"><div className="about-logo"><PackageCheck size={28} /></div><h3>نصب‌یار</h3><span className="version-badge">نسخه {systemInfo?.appVersion ?? '۰.۱.۰'}</span><p>مدیریت ساده و فارسی نرم‌افزارهای ویندوز؛ با تکیه بر ابزارهای رسمی و منابع معتبر.</p><div className="about-separator" /><div className="about-meta"><span>وضعیت برنامه</span><strong>{isDesktop ? 'نسخه دسکتاپ' : 'پیش‌نمایش'}</strong></div><div className="about-meta"><span>سیستم‌عامل</span><strong>{systemInfo?.release ?? '—'}</strong></div><button className="about-link" onClick={onOpenLogs}><FileText size={14} /> مشاهده گزارش‌ها <ArrowLeft size={14} /></button></div><div className="security-note"><ShieldCheck size={18} /><div><strong>نصب آگاهانه</strong><span>بسته‌ها از منابع بیرونی دریافت می‌شوند. پیش از نصب، ناشر و شناسه را بررسی کن.</span></div></div></aside>
    </div>
  </div>;
}

function Toggle({ checked, onChange, disabled = false }: { checked: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} className={`toggle ${checked ? 'on' : ''}`} disabled={disabled} onClick={() => onChange(!checked)}><span /></button>;
}

function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{text}</p>{action}</div>;
}

function DetailsModal({ details, onClose }: { details: { id: string; text: string }; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="details-modal" role="dialog" aria-modal="true" aria-labelledby="details-title"><div className="modal-header"><div><span className="section-eyebrow">اطلاعات بسته</span><h2 id="details-title">جزئیات نرم‌افزار</h2></div><button className="icon-button" onClick={onClose} aria-label="بستن"><X size={18} /></button></div><div className="details-id"><span>شناسه بسته</span><code>{details.id}</code></div><pre className="details-output">{details.text}</pre><div className="modal-footer"><span><Info size={14} /> اطلاعات مستقیماً از WinGet دریافت شده است.</span><button className="button button-primary" onClick={onClose}>متوجه شدم</button></div></section></div>;
}

function getPackageInitial(name: string) {
  const value = name.trim();
  if (/7-?zip/i.test(value)) return '7z';
  if (/visual studio code/i.test(value)) return '</>';
  return value.slice(0, 1).toLocaleUpperCase();
}

function getPackageTone(name: string) {
  if (/chrome/i.test(name)) return 'chrome';
  if (/visual studio code|vscode/i.test(name)) return 'vscode';
  if (/git/i.test(name)) return 'git';
  if (/7-?zip/i.test(name)) return 'sevenzip';
  if (/vlc/i.test(name)) return 'vlc';
  if (/powertoys/i.test(name)) return 'powertoys';
  return 'generic';
}

export default App;
