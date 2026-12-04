import { LogOut, Menu, Share2, Shield, User as UserIcon, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { STORE_ASSETS } from '../lib/assets';
import { PWAHeaderActions } from './InstallAndNotifyBanner';
import { ShareModal } from './ShareModal';

export function Header() {
  const { user, isOwner, authLoading, signInWithGoogle, logout, t } = useStore();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shareStoreOpen, setShareStoreOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.navHome },
    { to: '/browse?type=game', label: t.navGames },
    { to: '/browse?type=app', label: t.navApps },
    { to: '/tutorials', label: t.navTutorials },
    { to: '/favorites', label: t.navFavorites },
  ];

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return (location.pathname + location.search).startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-white/8 bg-white/85 dark:bg-[#06070B]/85 negm-glass">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <img
            src={STORE_ASSETS.storeEmblem}
            alt="NEGM STORE"
            className="w-8 h-8 rounded-lg object-cover border border-white/10"
          />
          <span>{t.brand}</span>
        </Link>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                isActive(item.to)
                  ? 'text-blue-600 dark:text-blue-400 border-blue-500'
                  : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAHeaderActions />
          <button
            type="button"
            onClick={() => setShareStoreOpen(true)}
            className="p-2 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6 transition-colors"
            title="مشاركة رابط NEGM STORE"
            aria-label="مشاركة رابط المتجر"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {authLoading ? (
            <div className="h-9 w-28 rounded-lg bg-slate-200 dark:bg-white/10 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2">
              {isOwner && (
                <Link
                  to="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{t.ownerDashboard}</span>
                </Link>
              )}
              <Link
                to="/favorites"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/6 transition-colors"
                title={user.displayName || ''}
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-4 h-4 text-slate-400" />
                )}
                <span className="hidden lg:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[110px] truncate">
                  {user.displayName || 'Account'}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-white/6 transition-colors"
                title={t.signOut}
                aria-label={t.signOut}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {t.signInGoogle}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6"
            aria-label="القائمة"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-white/8 bg-white dark:bg-[#0B0D14] px-4 py-3 flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`px-3 py-2.5 rounded-lg text-sm font-medium ${
                isActive(item.to)
                  ? 'bg-blue-600/10 text-blue-500'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              {item.label}
            </Link>
          ))}
          {isOwner && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="mt-1 px-3 py-2.5 rounded-lg text-sm font-semibold bg-violet-600 text-white flex items-center gap-2"
            >
              <Shield className="w-4 h-4" />
              <span>{t.ownerDashboard}</span>
            </Link>
          )}
        </div>
      )}

      <ShareModal open={shareStoreOpen} onClose={() => setShareStoreOpen(false)} />
    </header>
  );
}
