import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useAppNotifications } from '../hooks/useAppNotifications';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { auth, googleProvider } from '../lib/firebase';
import { COPY } from '../lib/constants';
import {
  checkIsAdmin,
  seedDefaultCategories,
  subscribeApps,
  subscribeCategories,
  subscribeStoreSettings,
  subscribeTutorials,
  subscribeUserProfile,
  syncUserProfileOnLogin,
  toggleFavoriteApp,
  toggleFollowCategory,
} from '../services/storeService';
import type {
  AppEntry,
  Category,
  Language,
  LocalDownloadEntry,
  StoreSettings,
  ThemeMode,
  ToastMessage,
  Tutorial,
  UserProfile,
} from '../types/store';

interface InstallCelebrationState {
  title: string;
  subtitle: string;
  iconUrl?: string;
}

interface StoreContextValue {
  user: User | null;
  isOwner: boolean;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  lang: Language;
  setLang: (lang: Language) => void;
  t: (typeof COPY)['ar'] | (typeof COPY)['en'];
  theme: ThemeMode;
  toggleTheme: () => void;
  apps: AppEntry[];
  categories: Category[];
  tutorials: Tutorial[];
  settings: StoreSettings;
  catalogLoading: boolean;
  userProfile: UserProfile | null;
  toggleFavorite: (appId: string) => Promise<void>;
  toggleFollowCat: (categoryId: string) => Promise<void>;
  recentlyViewed: string[];
  markAppViewed: (appId: string) => void;
  localDownloads: LocalDownloadEntry[];
  addLocalDownload: (app: AppEntry) => void;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  isOnline: boolean;
  pwa: ReturnType<typeof usePWAInstall>;
  notifications: ReturnType<typeof useAppNotifications>;
  installCelebration: InstallCelebrationState | null;
  triggerInstallCelebration: (title: string, subtitle: string, iconUrl?: string) => void;
  dismissInstallCelebration: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const RECENTLY_VIEWED_KEY = 'negm_recently_viewed';
const LOCAL_DOWNLOADS_KEY = 'negm_local_downloads';
const LANG_KEY = 'negm_lang';
const THEME_KEY = 'negm_theme';

function safeStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore storage errors
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const [lang, setLangState] = useState<Language>(() => {
    const saved = safeStorageGet(LANG_KEY);
    return saved === 'en' ? 'en' : 'ar';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = safeStorageGet(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [apps, setApps] = useState<AppEntry[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({
    storeName: 'NEGM STORE',
    adsEnabled: false,
    hiddenAdRoutes: ['/admin'],
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [installCelebration, setInstallCelebration] = useState<InstallCelebrationState | null>(null);

  const pwa = usePWAInstall();
  const notifications = useAppNotifications();
  const knownPublishedIdsRef = useRef<Set<string> | null>(null);
  const notifyNewAppRef = useRef(notifications.notifyNewApp);
  notifyNewAppRef.current = notifications.notifyNewApp;

  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [localDownloads, setLocalDownloads] = useState<LocalDownloadEntry[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_DOWNLOADS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const triggerInstallCelebration = useCallback(
    (title: string, subtitle: string, iconUrl?: string) => {
      setInstallCelebration({ title, subtitle, iconUrl });
    },
    []
  );

  const dismissInstallCelebration = useCallback(() => {
    setInstallCelebration(null);
    pwa.clearJustInstalled();
  }, [pwa]);

  useEffect(() => {
    if (pwa.justInstalled) {
      setInstallCelebration({
        title: 'تم تثبيت NEGM STORE بنجاح',
        subtitle: 'أصبح المتجر مثبتاً على خلفية جهازك للوصول الفوري بملء الشاشة.',
      });
    }
  }, [pwa.justInstalled]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    safeStorageSet(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    safeStorageSet(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const ownerStatus = await checkIsAdmin(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.emailVerified
        );
        setIsOwner(ownerStatus);
        void syncUserProfileOnLogin();
      } else {
        setIsOwner(false);
        setUserProfile(null);
      }
      setAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    return subscribeUserProfile(user.uid, setUserProfile);
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    setCatalogLoading(true);
    knownPublishedIdsRef.current = null;
    const unsubApps = subscribeApps(isOwner, (list) => {
      const currentPublished = list.filter((item) => item.status === 'published');
      if (knownPublishedIdsRef.current === null) {
        knownPublishedIdsRef.current = new Set(currentPublished.map((item) => item.id));
      } else {
        for (const item of currentPublished) {
          if (!knownPublishedIdsRef.current.has(item.id)) {
            knownPublishedIdsRef.current.add(item.id);
            void notifyNewAppRef.current(item);
          }
        }
      }
      setApps(list);
      setCatalogLoading(false);
    });
    const unsubCats = subscribeCategories((cats) => {
      setCategories(cats);
      if (isOwner && cats.length === 0) {
        void seedDefaultCategories();
      }
    });
    const unsubTuts = subscribeTutorials(isOwner, setTutorials);
    const unsubSettings = subscribeStoreSettings(setSettings);

    return () => {
      unsubApps();
      unsubCats();
      unsubTuts();
      unsubSettings();
    };
  }, [authLoading, isOwner]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify(lang === 'ar' ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully', 'success');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        notify(
          lang === 'ar'
            ? `النطاق (${host}) غير مضاف في Authorized domains داخل Firebase Authentication.`
            : `Domain (${host}) is not listed in Firebase Authentication Authorized domains.`,
          'error'
        );
        return;
      }
      const msg = err instanceof Error ? err.message : 'فشل تسجيل الدخول';
      notify(msg, 'error');
    }
  }, [lang, notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    notify(lang === 'ar' ? 'تم تسجيل الخروج' : 'Signed out', 'info');
  }, [lang, notify]);

  const setLang = useCallback((nextLang: Language) => {
    setLangState(nextLang);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleFavorite = useCallback(
    async (appId: string) => {
      if (!user) {
        notify(lang === 'ar' ? 'سجّل الدخول لحفظ المفضلة' : 'Sign in to save favorites', 'info');
        return;
      }
      const next = await toggleFavoriteApp(user.uid, appId, userProfile?.favorites || []);
      const added = next.includes(appId);
      notify(
        added
          ? lang === 'ar'
            ? 'تمت الإضافة إلى المفضلة'
            : 'Added to favorites'
          : lang === 'ar'
            ? 'تمت الإزالة من المفضلة'
            : 'Removed from favorites',
        'success'
      );
    },
    [lang, notify, user, userProfile?.favorites]
  );

  const toggleFollowCat = useCallback(
    async (categoryId: string) => {
      if (!user) {
        notify(lang === 'ar' ? 'سجّل الدخول لمتابعة التصنيفات' : 'Sign in to follow categories', 'info');
        return;
      }
      const next = await toggleFollowCategory(
        user.uid,
        categoryId,
        userProfile?.followedCategories || []
      );
      const added = next.includes(categoryId);
      notify(
        added
          ? lang === 'ar'
            ? 'تتم متابعة التصنيف الآن'
            : 'Category followed'
          : lang === 'ar'
            ? 'تم إلغاء متابعة التصنيف'
            : 'Category unfollowed',
        'info'
      );
    },
    [lang, notify, user, userProfile?.followedCategories]
  );

  const markAppViewed = useCallback((appId: string) => {
    setRecentlyViewed((prev) => {
      const next = [appId, ...prev.filter((id) => id !== appId)].slice(0, 12);
      safeStorageSet(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const addLocalDownload = useCallback((app: AppEntry) => {
    setLocalDownloads((prev) => {
      const entry: LocalDownloadEntry = {
        appId: app.id,
        slug: app.slug,
        name: app.name,
        version: app.version,
        iconUrl: app.iconUrl,
        downloadedAt: new Date().toISOString(),
      };
      const next = [entry, ...prev.filter((d) => d.appId !== app.id)].slice(0, 30);
      safeStorageSet(LOCAL_DOWNLOADS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <StoreContext.Provider
      value={{
        user,
        isOwner,
        authLoading,
        signInWithGoogle,
        logout,
        lang,
        setLang,
        t: COPY[lang],
        theme,
        toggleTheme,
        apps,
        categories,
        tutorials,
        settings,
        catalogLoading,
        userProfile,
        toggleFavorite,
        toggleFollowCat,
        recentlyViewed,
        markAppViewed,
        localDownloads,
        addLocalDownload,
        toasts,
        notify,
        dismissToast,
        isOnline,
        pwa,
        notifications,
        installCelebration,
        triggerInstallCelebration,
        dismissInstallCelebration,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
