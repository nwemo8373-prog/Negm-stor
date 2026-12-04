import { Clock, Download, Heart, Tag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppCard } from '../components/AppCard';
import { DownloadModal } from '../components/DownloadModal';
import { useStore } from '../contexts/StoreContext';
import type { AppEntry } from '../types/store';

export function FavoritesPage() {
  const {
    apps,
    categories,
    user,
    userProfile,
    recentlyViewed,
    localDownloads,
    signInWithGoogle,
    toggleFollowCat,
    lang,
  } = useStore();
  const [downloadTarget, setDownloadTarget] = useState<AppEntry | null>(null);

  const favoriteApps = useMemo(() => {
    const ids = userProfile?.favorites || [];
    return apps.filter((a) => ids.includes(a.id));
  }, [apps, userProfile?.favorites]);

  const recentApps = useMemo(
    () =>
      recentlyViewed
        .map((id) => apps.find((a) => a.id === id))
        .filter((a): a is AppEntry => Boolean(a)),
    [apps, recentlyViewed]
  );

  const followedCats = useMemo(() => {
    const ids = userProfile?.followedCategories || [];
    return categories.filter((c) => ids.includes(c.id));
  }, [categories, userProfile?.followedCategories]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Favorites */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-500" />
            <span>{lang === 'ar' ? 'المفضلة والتنزيلات' : 'Favorites & Downloads'}</span>
          </h1>
        </div>

        {!user ? (
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-slate-500">
              سجّل الدخول بحساب Google لمزامنة تطبيقاتك المفضلة والتصنيفات التي تتابعها عبر أجهزتك.
            </p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold shrink-0"
            >
              دخول Google
            </button>
          </div>
        ) : favoriteApps.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#11141F] p-8 text-center text-sm text-slate-500">
            لم تقم بإضافة أي تطبيقات إلى المفضلة بعد.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {favoriteApps.map((app) => (
              <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
            ))}
          </div>
        )}
      </section>

      {/* Followed Categories */}
      {followedCats.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Tag className="w-5 h-5 text-violet-500" />
            <span>التصنيفات المتابعة</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {followedCats.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] text-xs font-semibold"
              >
                <Link to={`/browse?cat=${cat.id}`} className="hover:text-blue-500">
                  {lang === 'ar' ? cat.nameAr : cat.nameEn}
                </Link>
                <button
                  type="button"
                  onClick={() => void toggleFollowCat(cat.id)}
                  className="text-slate-400 hover:text-rose-500"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* User Download History */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Download className="w-5 h-5 text-blue-500" />
          <span>سجل تنزيلاتي</span>
        </h2>
        {localDownloads.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#11141F] p-6 text-sm text-slate-500">
            سجل التنزيلات فارغ حالياً.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] divide-y divide-slate-200 dark:divide-white/8">
            {localDownloads.map((item) => (
              <Link
                key={item.appId}
                to={`/app/${item.slug}`}
                className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-white/4 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {item.iconUrl && (
                    <img
                      src={item.iconUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover"
                    />
                  )}
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</p>
                    <p className="text-xs text-slate-500 font-mono-num">v{item.version}</p>
                  </div>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {new Date(item.downloadedAt).toLocaleDateString('ar-EG')}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed */}
      {recentApps.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-slate-400" />
            <span>شاهدتها مؤخراً</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recentApps.map((app) => (
              <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
            ))}
          </div>
        </section>
      )}

      <DownloadModal app={downloadTarget} onClose={() => setDownloadTarget(null)} />
    </div>
  );
}
