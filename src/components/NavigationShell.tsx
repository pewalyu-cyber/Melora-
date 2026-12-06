import React, { useState } from 'react';
import {
  Clock,
  Compass,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  LogIn,
  LogOut,
  Menu,
  Mic2,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NavSection } from '../types/music';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  children: React.ReactNode;
}

const DISCOVER_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'search', label: 'Search', icon: Search },
];

const COLLECTION_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'library', label: 'Library', icon: Library },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'artists', label: 'Artists', icon: Mic2 },
  { id: 'albums', label: 'Albums', icon: Disc3 },
  { id: 'recently-played', label: 'Recently Played', icon: Clock },
  { id: 'favorites', label: 'Favorites', icon: Heart },
];

const MOBILE_TABS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'favorites', label: 'Favorites', icon: Heart },
];

function MeloraMark() {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/melora-logo.png"
        alt="MELORA"
        className="w-10 h-10 rounded-xl object-cover shrink-0"
      />
      <div>
        <div className="font-display text-base font-bold tracking-[0.16em] text-[#f5f5f7] leading-none">
          MELORA
        </div>
        <div className="text-[10px] tracking-[0.18em] text-[#9898a2] mt-1">
          FEEL EVERY BEAT.
        </div>
      </div>
    </div>
  );
}

export function NavigationShell({
  activeSection,
  onSelectSection,
  children,
}: NavigationShellProps) {
  const { user, isAdmin, signingIn, authError, signIn, signOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden md:flex flex-col w-64 bg-[#0c0c0f] border-r border-white/[0.07] shrink-0"
      >
        <div className="px-5 pt-6 pb-5">
          <MeloraMark />
        </div>

        <nav className="flex-1 overflow-y-auto melora-scroll px-3 space-y-6">
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
              Discover
            </div>
            {DISCOVER_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-white/[0.12] text-[#f5f5f7]'
                      : 'text-[#a1a1aa] hover:text-[#f5f5f7] hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
              Collection
            </div>
            {COLLECTION_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-white/[0.12] text-[#f5f5f7]'
                      : 'text-[#a1a1aa] hover:text-[#f5f5f7] hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <div className="space-y-1 pt-2 border-t border-white/[0.07]">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
                Studio
              </div>
              <button
                type="button"
                onClick={() => handleSelect('admin')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  activeSection === 'admin'
                    ? 'bg-[#f5f5f7] text-[#08080a]'
                    : 'text-[#e4e4e7] bg-white/[0.06] hover:bg-white/[0.12]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin Dashboard</span>
              </button>
            </div>
          )}
        </nav>

        {/* Desktop Account Footer */}
        <div className="p-4 border-t border-white/[0.07] space-y-2">
          <PWAInstallButton variant="sidebar" />
          {authError && (
            <div className="text-[11px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-2.5 py-2">
              {authError}
            </div>
          )}
          {user ? (
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-xs font-semibold shrink-0">
                    {(user.displayName || user.email || 'M')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#f5f5f7] truncate">
                    {user.displayName || 'Listener'}
                  </div>
                  <div className="text-[11px] text-[#71717a] truncate">
                    {isAdmin ? 'Studio Admin' : 'MELORA Member'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out"
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-[#9898a2] hover:text-white hover:bg-white/[0.07] transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn()}
              className="w-full py-2.5 px-3 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold hover:bg-white transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile Compact Top Header */}
        <header className="md:hidden flex items-center justify-between px-4 h-14 bg-[#0b0b0e]/95 backdrop-blur-xl border-b border-white/[0.07] shrink-0 z-20">
          <MeloraMark />
          <div className="flex items-center gap-2">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/[0.06] text-[#f5f5f7]"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        <OfflineIndicator />

        <main className="flex-1 overflow-y-auto melora-scroll px-4 sm:px-8 lg:px-10 py-6 sm:py-8 pb-36 md:pb-12">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0d0d11]/95 backdrop-blur-2xl border-t border-white/[0.08] px-2 pt-1.5 pb-safe"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
                  active ? 'text-[#f5f5f7]' : 'text-[#71717a]'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 bg-black/70 backdrop-blur-sm cursor-default"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-[#0e0e12] border-r border-white/[0.08] flex flex-col p-5">
            <div className="flex items-center justify-between pb-5 border-b border-white/[0.07]">
              <MeloraMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-white/[0.06] text-[#f5f5f7]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-1">
              {[...DISCOVER_ITEMS, ...COLLECTION_ITEMS].map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      active
                        ? 'bg-white/[0.12] text-[#f5f5f7]'
                        : 'text-[#a1a1aa] hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleSelect('admin')}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium mt-3 ${
                    activeSection === 'admin'
                      ? 'bg-[#f5f5f7] text-[#08080a]'
                      : 'bg-white/[0.07] text-[#f5f5f7]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Admin Dashboard</span>
                </button>
              )}
            </div>

            <div className="pt-4 border-t border-white/[0.07] space-y-2">
              <PWAInstallButton
                variant="drawer"
                onAfterAction={() => setMobileMenuOpen(false)}
              />
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOut();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-white/[0.08] text-xs font-medium text-[#f5f5f7] flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out ({user.displayName || 'Account'})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void signIn();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
