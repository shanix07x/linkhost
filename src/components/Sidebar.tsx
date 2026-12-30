import { Globe, PlusCircle, FileCode2, BookOpen, LogOut } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { AppView, BackendMode } from '../types';

interface SidebarProps {
  username: string;
  activeView: AppView;
  backendMode: BackendMode;
  siteCount: number;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Globe }[] = [
  { id: 'sites', label: 'My Sites', icon: Globe },
  { id: 'deploy', label: 'New Site', icon: PlusCircle },
  { id: 'files', label: 'Hosting Files', icon: FileCode2 },
  { id: 'guide', label: 'Setup Guide', icon: BookOpen },
];

export function Sidebar({
  username,
  activeView,
  backendMode,
  siteCount,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const initial = (username || 'U').slice(0, 1).toUpperCase();

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-[#1F1F24] bg-[#0D0D10]">
        <div className="flex h-16 items-center px-5 border-b border-[#1F1F24]">
          <button
            type="button"
            onClick={() => onNavigate('sites')}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#229ED9] rounded"
          >
            <BrandMark />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#18181D] text-zinc-50'
                    : 'text-zinc-400 hover:bg-[#141418] hover:text-zinc-200'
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

        <div className="border-t border-[#1F1F24] p-3 space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1C1C22] border border-[#2A2A32] text-xs font-semibold text-zinc-200">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-mono text-xs font-medium text-zinc-200">
                @{username}
              </div>
              <div className="text-[11px] text-zinc-500">
                {backendMode === 'worker' ? 'Connected to Worker' : 'Local preview'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:bg-[#18181D] hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Navigation */}
      <header className="lg:hidden sticky top-0 z-20 border-b border-[#1F1F24] bg-[#0D0D10]/95 backdrop-blur-sm">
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
          className="flex items-center gap-1 overflow-x-auto border-t border-[#1F1F24] px-3 py-2"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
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
