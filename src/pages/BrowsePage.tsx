import { Filter, Search, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AppCard } from '../components/AppCard';
import { DownloadModal } from '../components/DownloadModal';
import { useStore } from '../contexts/StoreContext';
import { DEFAULT_CATEGORIES } from '../lib/constants';
import { searchApps } from '../lib/search';
import type { AppEntry } from '../types/store';

export function BrowsePage() {
  const { apps, categories, lang, t } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [downloadTarget, setDownloadTarget] = useState<AppEntry | null>(null);

  const q = searchParams.get('q') || '';
  const typeFilter = searchParams.get('type') || 'all';
  const catFilter = searchParams.get('cat') || 'all';
  const sortBy = searchParams.get('sort') || 'relevance';
  const specialFilter = searchParams.get('filter') || '';

  const effectiveCategories = useMemo(
    () => (categories.length > 0 ? categories : DEFAULT_CATEGORIES.map((c) => ({ ...c }))),
    [categories]
  );

  const matched = useMemo(() => {
    const baseFiltered = apps
      .filter((a) => a.status === 'published')
      .filter((a) => (typeFilter === 'all' ? true : a.type === typeFilter))
      .filter((a) => (catFilter === 'all' ? true : a.categoryId === catFilter))
      .filter((a) => (specialFilter === 'featured' ? a.featured : true));

    const searched = searchApps(baseFiltered, q, effectiveCategories);

    if (q.trim() && sortBy === 'relevance') {
      return searched;
    }

    return [...searched].sort((a, b) => {
      if (sortBy === 'downloads') return b.app.downloadsCount - a.app.downloadsCount;
      if (sortBy === 'rating') {
        const avgA =
          a.app.ratingCount > 0 ? a.app.ratingSum / a.app.ratingCount : a.app.editorialRating;
        const avgB =
          b.app.ratingCount > 0 ? b.app.ratingSum / b.app.ratingCount : b.app.editorialRating;
        return avgB - avgA;
      }
      return b.app.releaseDate.localeCompare(a.app.releaseDate);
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
            {matched.length} {lang === 'ar' ? 'نتيجة متاحة' : 'results available'}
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
            <option value="relevance">{lang === 'ar' ? 'الأكثر صلة' : 'Most Relevant'}</option>
            <option value="newest">{lang === 'ar' ? 'الأحدث' : 'Newest'}</option>
            <option value="downloads">{lang === 'ar' ? 'الأكثر تحميلاً' : 'Most Downloaded'}</option>
            <option value="rating">{lang === 'ar' ? 'الأعلى تقييماً' : 'Top Rated'}</option>
          </select>
        </div>
      </div>

      {/* Top Search Highlight Strip with inside screenshot & description match */}
      {q.trim() && matched.length > 0 && (
        <section className="rounded-2xl border border-blue-500/25 bg-white dark:bg-[#0E121E] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-500">
            <Sparkles className="w-4 h-4" />
            <span>نتيجة البحث الذكي عن «{q.trim()}»</span>
          </div>
          <Link
            to={`/app/${matched[0].app.slug}`}
            className="flex flex-col sm:flex-row sm:items-center gap-4 group"
          >
            <img
              src={matched[0].app.iconUrl}
              alt={matched[0].app.name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-white/10 shrink-0"
            />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white group-hover:text-blue-400 transition-colors">
                  {matched[0].app.name}
                </h2>
                <span className="text-[11px] font-semibold text-blue-400 bg-blue-500/12 px-2 py-0.5 rounded">
                  {lang === 'ar' ? matched[0].matchReasonAr : matched[0].matchReasonEn}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                {matched[0].snippet}
              </p>
            </div>
            {matched[0].app.screenshots.length > 0 && (
              <div className="flex gap-2 shrink-0">
                {matched[0].app.screenshots.slice(0, 2).map((shot, idx) => (
                  <img
                    key={idx}
                    src={shot}
                    alt={`${matched[0].app.name} screen ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-24 h-14 rounded-lg object-cover border border-white/10"
                  />
                ))}
              </div>
            )}
          </Link>
        </section>
      )}

      {matched.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-12 text-center space-y-3">
          <Filter className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            لا توجد نتائج مطابقة للبحث
          </h2>
          <p className="text-sm text-slate-500">
            جرّب البحث باسم التطبيق، أو بكلمة من الوصف، أو باسم المطور، أو أزل الفلاتر.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {matched.map(({ app }) => (
            <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
          ))}
        </div>
      )}

      <DownloadModal app={downloadTarget} onClose={() => setDownloadTarget(null)} />
    </div>
  );
}
