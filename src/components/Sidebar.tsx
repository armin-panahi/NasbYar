import {
  AppWindow,
  ArrowDownToLine,
  CircleHelp,
  Clock3,
  Compass,
  LayoutDashboard,
  PackageCheck,
  Settings2,
  Sparkles,
} from 'lucide-react';
import type { AppSection } from '../types';

interface SidebarProps {
  active: AppSection;
  onNavigate: (section: AppSection) => void;
  updateCount: number;
  installedCount: number;
  wingetAvailable: boolean;
}

const mainItems: { id: AppSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'home', label: 'داشبورد', icon: LayoutDashboard },
  { id: 'discover', label: 'کشف نرم‌افزار', icon: Compass },
  { id: 'updates', label: 'به‌روزرسانی‌ها', icon: ArrowDownToLine },
  { id: 'installed', label: 'نصب‌شده‌ها', icon: AppWindow },
  { id: 'tasks', label: 'صف عملیات', icon: Clock3 },
];

export default function Sidebar({ active, onNavigate, updateCount, installedCount, wingetAvailable }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-lockup">
        <div className="brand-mark"><PackageCheck size={23} strokeWidth={2.2} /></div>
        <div className="brand-copy">
          <strong>نصب‌یار</strong>
          <span>مدیریت هوشمند نرم‌افزار</span>
        </div>
      </div>

      <div className="sidebar-label">فضای کاری</div>
      <nav className="side-nav" aria-label="ناوبری اصلی">
        {mainItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-link ${active === id ? 'active' : ''}`}
            onClick={() => onNavigate(id)}
            type="button"
          >
            <Icon size={18} strokeWidth={1.9} />
            <span>{label}</span>
            {id === 'updates' && updateCount > 0 && <b className="nav-count">{updateCount > 99 ? '۹۹+' : updateCount}</b>}
            {id === 'installed' && <small>{installedCount.toLocaleString('fa-IR')}</small>}
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className={`manager-status ${wingetAvailable ? 'online' : 'offline'}`}>
          <span className="status-dot" />
          <div>
            <strong>{wingetAvailable ? 'WinGet متصل است' : 'WinGet متصل نیست'}</strong>
            <span>{wingetAvailable ? 'منبع اصلی دریافت نرم‌افزار' : 'برای شروع، راهنما را ببینید'}</span>
          </div>
        </div>
        <button className={`nav-link ${active === 'settings' ? 'active' : ''}`} onClick={() => onNavigate('settings')} type="button">
          <Settings2 size={18} />
          <span>تنظیمات</span>
        </button>
        <div className="sidebar-footer">
          <div className="footer-sparkle"><Sparkles size={15} /></div>
          <span>ساخته‌شده برای ویندوز، به زبان فارسی</span>
        </div>
      </div>
    </aside>
  );
}

export function HelpShortcut({ onClick }: { onClick: () => void }) {
  return <button className="icon-button" type="button" aria-label="راهنما" title="راهنما" onClick={onClick}><CircleHelp size={18} /></button>;
}
