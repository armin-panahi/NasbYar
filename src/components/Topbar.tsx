import { Bell, CircleHelp, Command, RefreshCw, Search } from 'lucide-react';
import type { AppSection } from '../types';

const pageTitles: Record<AppSection, { title: string; subtitle: string }> = {
  home: { title: 'داشبورد', subtitle: 'نمای کلی وضعیت نرم‌افزارهای سیستم' },
  discover: { title: 'کشف نرم‌افزار', subtitle: 'نرم‌افزار موردنظرت را پیدا و نصب کن' },
  updates: { title: 'به‌روزرسانی‌ها', subtitle: 'نسخه‌های جدید نرم‌افزارهای نصب‌شده' },
  installed: { title: 'نرم‌افزارهای نصب‌شده', subtitle: 'مدیریت برنامه‌های موجود روی دستگاه' },
  tasks: { title: 'صف عملیات', subtitle: 'پیگیری نصب، حذف و به‌روزرسانی‌ها' },
  settings: { title: 'تنظیمات', subtitle: 'شخصی‌سازی تجربه استفاده از نصب‌یار' },
};

interface TopbarProps {
  active: AppSection;
  busy: boolean;
  onRefresh: () => void;
  onHelp: () => void;
  onSearch: () => void;
}

export default function Topbar({ active, busy, onRefresh, onHelp, onSearch }: TopbarProps) {
  const page = pageTitles[active];
  return (
    <header className="topbar">
      <div className="topbar-heading">
        <div className="eyebrow">فضای مدیریت نرم‌افزار</div>
        <h1>{page.title}</h1>
        <p>{page.subtitle}</p>
      </div>
      <div className="topbar-actions">
        <button className="quick-search" type="button" onClick={onSearch}>
          <Search size={16} />
          <span>جست‌وجوی نرم‌افزار...</span>
          <kbd><Command size={11} /> K</kbd>
        </button>
        <button className="icon-button" type="button" onClick={onHelp} aria-label="راهنما" title="راهنما"><CircleHelp size={18} /></button>
        <button className="icon-button notification-button" type="button" onClick={onRefresh} aria-label="بررسی به‌روزرسانی‌ها" title="بررسی به‌روزرسانی‌ها"><Bell size={18} /></button>
        <button className="avatar-button" type="button" aria-label="نمایه کاربر" title="نمایه کاربر">ن</button>
        <button className="refresh-button" type="button" onClick={onRefresh} disabled={busy}>
          <RefreshCw size={15} className={busy ? 'spin' : ''} />
          <span>بررسی وضعیت</span>
        </button>
      </div>
    </header>
  );
}
