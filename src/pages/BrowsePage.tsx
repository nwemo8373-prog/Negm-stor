import { Filter, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppCard } from '../components/AppCard';
import { DownloadModal } from '../components/DownloadModal';
import { useStore } from '../contexts/StoreContext';
import { DEFAULT_CATEGORIES } from '../lib/constants';
import type { AppEntry } from '../types/store';

export function BrowsePage() {
  const { apps, categories, lang, t } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [downloadTarget, setDownloadTarget] = useState<AppEntry | null>(null);

  const q = searchParams.get('q') || '';
  const typeFilter = searchParams.get('type') || 'all';
  const catFilter = searchParams.get('cat') || 'all';
  const sortBy = searchParams.get('sort') || 'newest';
  const specialFilter = searchParams.get('filter') || '';

  const effectiveCategories = useMemo(
    () => (categories.length > 0 ? categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }))),
    [categories]
  );

  const filtered = useMemo(() => {
    const queryLower = q.trim().toLowerCase();
    return apps
      .filter((a) => a.status === 'published')
      .filter((a) => (typeFilter === 'all' ? true : a.type === typeFilter))
      .filter((a) => (catFilter === 'all' ? true : a.categoryId === catFilter))
      .filter((a) => (specialFilter === 'featured' ? a.featured : true))
      .filter((a) => {
        if (!queryLower) return true;
        const cat = effectiveCategories.find((c) => c.id === a.categoryId);
        const hay = [
          a.name,
          a.developer,
          a.shortDesc,
          cat?.nameAr || '',
          cat?.nameEn || '',
          ...(a.keywords || []),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(queryLower);
      })
      .sort((a, b) => {
        if (sortBy === 'downloads') return b.downloadsCount - a.downloadsCount;
        if (sortBy === 'rating') {
          const avgA = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : a.editorialRating;
          const avgB = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : b.editorialRating;
          return avgB - avgA;
        }
        return b.releaseDate.localeCompare(a.releaseDate);
      });
  }, [apps, catFilter, effectiveCategories, q, sortBy, specialFilter, typeFilter]);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'all') next.delete(key);
    else next.set(key, val);
    setSearchParams(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {typeFilter === 'game'
              ? lang === 'ar'
                ? 'مكتبة الألعاب'
                : 'Games Catalog'
              : typeFilter === 'app'
                ? lang === 'ar'
                  ? 'مكتبة التطبيقات'
                  : 'Apps Catalog'
                : lang === 'ar'
                  ? 'تصفح المتجر'
                  : 'Browse Store'}
          </h1>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {filtered.length} {lang === 'ar' ? 'نتيجة متاحة' : 'results available'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[230px] flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full h-10 ps-9 pe-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => updateParam('type', e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="all">{lang === 'ar' ? 'الكل (ألعاب + تطبيقات)' : 'All Types'}</option>
            <option value="game">{lang === 'ar' ? 'الألعاب فقط' : 'Games Only'}</option>
            <option value="app">{lang === 'ar' ? 'التطبيقات فقط' : 'Apps Only'}</option>
          </select>

          <select
            value={catFilter}
            onChange={(e) => updateParam('cat', e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="all">{lang === 'ar' ? 'كل التصنيفات' : 'All Categories'}</option>
            {effectiveCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'ar' ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <option value="newest">{lang === 'ar' ? 'الأحدث' : 'Newest'}</option>
            <option value="downloads">{lang === 'ar' ? 'الأكثر تحميلاً' : 'Most Downloaded'}</option>
            <option value="rating">{lang === 'ar' ? 'الأعلى تقييماً' : 'Top Rated'}</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-12 text-center space-y-3">
          <Filter className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            لا توجد نتائج مطابقة للبحث
          </h2>
          <p className="text-sm text-slate-500">
            جرّب تغيير كلمات البحث أو إزالة الفلاتر المختارة.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((app) => (
            <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
          ))}
        </div>
      )}

      <DownloadModal app={downloadTarget} onClose={() => setDownloadTarget(null)} />
    </div>
  );
}
