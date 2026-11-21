import React, { useState } from 'react';
import {
  BookOpen,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Route,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { AppView, UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';

interface WorkspaceShellProps {
  activeView: AppView;
  currentUser: UserProfile | null;
  onNavigate: (view: AppView) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'Home',
  auth: 'Account',
  dashboard: 'Dashboard',
  planner: 'Journey Planner',
  sos: 'SOS Interface',
  reports: 'Area Reporting',
  safety: 'Safety Information',
  profile: 'User Profile',
};

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  activeView,
  currentUser,
  onNavigate,
  onOpenAuth,
  onSignOut,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems: Array<{
    view: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accent?: 'rose';
  }> = [
    { view: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { view: 'planner', label: 'Journey Planner', icon: Route },
    { view: 'sos', label: 'SOS Mode', icon: ShieldAlert, accent: 'rose' },
    { view: 'reports', label: 'Area Reports', icon: MapPin },
    { view: 'safety', label: 'Safety Info', icon: BookOpen },
    { view: 'profile', label: 'Profile', icon: User },
  ];

  const handleSelect = (view: AppView) => {
    setDrawerOpen(false);
    onNavigate(view);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <BrandLogo size="sm" onClick={() => handleSelect('landing')} />
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto" aria-label="Workspace Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.view;
          const isRose = item.accent === 'rose';

          return (
            <button
              key={item.view}
              type="button"
              onClick={() => handleSelect(item.view)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? isRose
                    ? 'bg-rose-50 text-rose-700 font-semibold'
                    : 'bg-violet-50 text-violet-800 font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#111936]'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? isRose
                      ? 'text-rose-600'
                      : 'text-violet-700'
                    : isRose
                      ? 'text-rose-500'
                      : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom User / Auth Box */}
      <div className="p-4 border-t border-slate-200">
        {currentUser ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => handleSelect('profile')}
              className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors text-left cursor-pointer"
            >
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#111936] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111936] truncate">
                  {currentUser.fullName}
                </p>
                <p className="text-xs text-slate-500 truncate">{currentUser.primaryHub}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-[#111936] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-slate-500 px-1">Browsing in Guest Mode</p>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#111936] hover:bg-violet-700 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign In / Register
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Fixed Sidebar (256px) */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0B1120]/45 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Top Header Bar (56px on mobile to stay well below 15% sticky cap) */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('landing')}
                className="text-slate-500 hover:text-[#111936] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                SAFEWAY
              </button>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-[#111936] truncate">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeView !== 'sos' ? (
              <button
                type="button"
                onClick={() => onNavigate('sos')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                SOS Demo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Route className="w-4 h-4" />
                Plan Route
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
