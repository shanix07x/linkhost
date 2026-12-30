import { Globe, PlusCircle, User, LogOut } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { AppView } from '../types';

interface SidebarProps {
  username: string;
  activeView: AppView;
  siteCount: number;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Globe }[] = [
  { id: 'sites', label: 'My Sites', icon: Globe },
  { id: 'deploy', label: 'New Site', icon: PlusCircle },
  { id: 'account', label: 'Account', icon: User },
];

export function Sidebar({
  username,
  activeView,
  siteCount,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const initial = (username || 'U').slice(0, 1).toUpperCase();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-[#1C1C22] bg-[#0C0C0F]">
        <div className="flex h-16 items-center px-5 border-b border-[#1C1C22]">
          <button
            type="button"
            onClick={() => onNavigate('sites')}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9] rounded"
          >
            <BrandMark />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Workspace">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#17171C] text-zinc-50'
                    : 'text-zinc-400 hover:bg-[#131317] hover:text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-[#229ED9]' : 'text-zinc-500'}`}
                  />
                  {item.label}
                </span>
                {item.id === 'sites' && siteCount > 0 && (
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">
                    {siteCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#1C1C22] p-3 space-y-1.5">
          <button
            type="button"
            onClick={() => onNavigate('account')}
            className="w-full flex items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-[#131317] transition-colors cursor-pointer"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1C1C22] border border-[#2B2B33] text-xs font-semibold text-zinc-100">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-xs font-medium text-zinc-200">
                @{username}
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums">
                {siteCount} {siteCount === 1 ? 'site' : 'sites'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-[#17171C] hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-20 border-b border-[#1C1C22] bg-[#0C0C0F]/95 backdrop-blur-md">
        <div className="flex h-14 items-center justify-between px-4">
          <BrandMark />
          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-[#232328] bg-[#141418] px-3 py-1.5 text-xs font-medium text-zinc-300 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
        <nav
          className="flex items-center gap-1 border-t border-[#1C1C22] px-3 py-2"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1C1C22] text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>
    </>
  );
}
