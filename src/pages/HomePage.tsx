import {
  Award,
  ChevronLeft,
  Flame,
  Gamepad2,
  Plus,
  Search,
  Share2,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdUnit } from '../components/AdUnit';
import { AppCard } from '../components/AppCard';
import { DownloadModal } from '../components/DownloadModal';
import { ShareModal } from '../components/ShareModal';
import { useStore } from '../contexts/StoreContext';
import { getCategoryBanner, STORE_ASSETS } from '../lib/assets';
import { DEFAULT_CATEGORIES } from '../lib/constants';
import { searchApps } from '../lib/search';
import type { AppEntry } from '../types/store';

type DiscoveryTab =
  | 'top-games'
  | 'latest'
  | 'top-rated'
  | 'updated'
  | 'free-games'
  | 'popular';

export function HomePage() {
  const { apps, categories, catalogLoading, isOwner, lang, t, userProfile, toggleFollowCat } =
    useStore();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeTab, setActiveTab] = useState<DiscoveryTab>('top-games');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [downloadTarget, setDownloadTarget] = useState<AppEntry | null>(null);
  const [shareStoreOpen, setShareStoreOpen] = useState(false);

  const publishedApps = useMemo(
    () => apps.filter((a) => a.status === 'published'),
    [apps]
  );

  const effectiveCategories = useMemo(
    () =>
      categories.length > 0
        ? categories
        : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    [categories]
  );

  const featuredApps = useMemo(
    () => publishedApps.filter((a) => a.featured).slice(0, 6),
    [publishedApps]
  );

  const editorPicks = useMemo(
    () => publishedApps.filter((a) => a.editorPick).slice(0, 6),
    [publishedApps]
  );

  const topDownloadedGames = useMemo(
    () =>
      publishedApps
        .filter((a) => a.type === 'game')
        .sort((a, b) => b.downloadsCount - a.downloadsCount)
        .slice(0, 6),
    [publishedApps]
  );

  const discoveryList = useMemo(() => {
    const list = [...publishedApps];
    switch (activeTab) {
      case 'top-games':
        return list
          .filter((a) => a.type === 'game')
          .sort((a, b) => b.downloadsCount - a.downloadsCount)
          .slice(0, 6);
      case 'latest':
        return list.slice(0, 6);
      case 'top-rated':
        return list
          .filter((a) => a.type === 'game')
          .sort((a, b) => {
            const avgA = a.ratingCount > 0 ? a.ratingSum / a.ratingCount : a.editorialRating;
            const avgB = b.ratingCount > 0 ? b.ratingSum / b.ratingCount : b.editorialRating;
            return avgB - avgA;
          })
          .slice(0, 6);
      case 'updated':
        return list
          .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
          .slice(0, 6);
      case 'free-games':
        return list.filter((a) => a.type === 'game').slice(0, 6);
      case 'popular':
        return list.filter((a) => a.popular).slice(0, 6);
    }
  }, [activeTab, publishedApps]);

  const categoryFiltered = useMemo(() => {
    if (selectedCategory === 'all') return publishedApps.slice(0, 6);
    return publishedApps.filter((a) => a.categoryId === selectedCategory).slice(0, 6);
  }, [publishedApps, selectedCategory]);

  const liveSearchMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchApps(publishedApps, searchQuery, effectiveCategories).slice(0, 5);
  }, [effectiveCategories, publishedApps, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchFocused(false);
    navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse');
  };

  const tabs: { id: DiscoveryTab; label: string }[] = [
    { id: 'top-games', label: t.topDownloadedGames },
    { id: 'latest', label: t.latestAdditions },
    { id: 'top-rated', label: t.topRatedGames },
    { id: 'updated', label: t.recentlyUpdated },
    { id: 'free-games', label: t.freeGames },
    { id: 'popular', label: t.mostPopular },
  ];

  return (
    <div className="negm-ambient-glow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-12">
        {/* Hero Banner + Search */}
        <section className="relative rounded-2xl border border-slate-200 dark:border-white/10 bg-[#0B0D14] min-h-[380px] sm:min-h-[420px] flex flex-col justify-end">
          <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
            <img
              src={STORE_ASSETS.heroBanner}
              alt="NEGM STORE Gaming Showcase"
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#06070B] via-[#06070B]/75 to-black/30" />
          </div>

          <div className="relative z-10 flex flex-col justify-end p-5 sm:p-10 max-w-3xl space-y-4 sm:space-y-5">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-blue-400 tracking-wide">
                NEGM STORE · Android Games & Apps
              </p>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                {t.heroTitle}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {t.heroSubtitle}
              </p>
            </div>

            <div className="relative">
              <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder={t.searchPlaceholder}
                    className="w-full h-11 ps-10 pe-4 rounded-xl bg-black/65 negm-glass border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
                >
                  {lang === 'ar' ? 'بحث' : 'Search'}
                </button>
              </form>

              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute inset-x-0 top-full mt-2 z-30 rounded-2xl border border-blue-500/35 bg-[#0C101B]/96 negm-glass shadow-2xl overflow-hidden">
                  {liveSearchMatches.length === 0 ? (
                    <div className="p-4 text-xs text-slate-400 text-center">
                      لا توجد نتائج مطابقة داخل المتجر لـ «{searchQuery.trim()}»
                    </div>
                  ) : (
                    <div className="divide-y divide-white/8">
                      {liveSearchMatches.map(({ app, matchReasonAr, matchReasonEn, snippet }) => (
                        <button
                          key={app.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSearchFocused(false);
                            navigate(`/app/${app.slug}`);
                          }}
                          className="w-full text-start p-3 hover:bg-blue-600/12 transition-colors flex items-center gap-3"
                        >
                          <img
                            src={app.iconUrl || STORE_ASSETS.storeEmblem}
                            alt={app.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-xl object-cover border border-white/10 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white truncate">{app.name}</span>
                              <span className="text-[10px] font-semibold text-blue-300 bg-blue-500/15 px-1.5 py-0.5 rounded shrink-0">
                                {lang === 'ar' ? matchReasonAr : matchReasonEn}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 truncate mt-0.5">{snippet}</p>
                          </div>
                          {app.screenshots[0] && (
                            <img
                              src={app.screenshots[0]}
                              alt={`${app.name} preview`}
                              referrerPolicy="no-referrer"
                              className="hidden sm:block w-20 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                            />
                          )}
                        </button>
                      ))}
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchFocused(false);
                          navigate(`/browse?q=${encodeURIComponent(searchQuery.trim())}`);
                        }}
                        className="w-full py-2.5 px-4 text-xs font-bold text-blue-400 hover:bg-blue-600/10 text-center"
                      >
                        عرض جميع نتائج البحث عن «{searchQuery.trim()}»
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/browse?type=game"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold border border-white/10 transition-colors"
              >
                <Gamepad2 className="w-4 h-4 text-blue-400" />
                <span>{t.browseGames}</span>
              </Link>
              <Link
                to="/browse?type=app"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold border border-white/10 transition-colors"
              >
                <span>{t.browseApps}</span>
              </Link>
              <button
                type="button"
                onClick={() => setShareStoreOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-xs font-semibold border border-blue-500/35 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>مشاركة المتجر</span>
              </button>
            </div>
          </div>
        </section>

        {/* Loading Skeletons */}
        {catalogLoading ? (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 rounded-xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#11141F] p-4 animate-pulse"
              />
            ))}
          </section>
        ) : publishedApps.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-10 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/15 flex items-center justify-center">
              <Gamepad2 className="w-7 h-7 text-blue-500" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {t.emptyCatalogTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
              {t.emptyCatalogDesc}
            </p>
            {isOwner && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول تطبيق أو لعبة</span>
              </Link>
            )}
          </section>
        ) : (
          <>
            {/* Featured Apps */}
            {featuredApps.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-blue-500" />
                    <span>{t.featuredApps}</span>
                  </h2>
                  <Link
                    to="/browse?filter=featured"
                    className="text-xs font-semibold text-blue-500 hover:text-blue-400 inline-flex items-center gap-1"
                  >
                    <span>{lang === 'ar' ? 'عرض الكل' : 'View all'}</span>
                    <ChevronLeft className="w-4 h-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {featuredApps.map((app) => (
                    <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
                  ))}
                </div>
              </section>
            )}

            {/* AdSense Home Slot (active only if enabled by Owner) */}
            <AdUnit placement="home" />

            {/* Top Downloaded Games */}
            {topDownloadedGames.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Flame className="w-5 h-5 text-violet-500" />
                    <span>{t.topDownloadedGames}</span>
                  </h2>
                  <Link
                    to="/browse?type=game&sort=downloads"
                    className="text-xs font-semibold text-blue-500 hover:text-blue-400 inline-flex items-center gap-1"
                  >
                    <span>{lang === 'ar' ? 'المزيد' : 'More'}</span>
                    <ChevronLeft className="w-4 h-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {topDownloadedGames.map((app) => (
                    <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
                  ))}
                </div>
              </section>
            )}

            {/* Editor Picks */}
            {editorPicks.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400" />
                    <span>{t.editorPicks}</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {editorPicks.map((app) => (
                    <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
                  ))}
                </div>
              </section>
            )}

            {/* Interactive Discovery Tabs (Latest / Top Rated / Updated / Free Games / Popular) */}
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-500" />
                  <span>{lang === 'ar' ? 'استكشف المتجر' : 'Discover Catalog'}</span>
                </h2>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === tab.id
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-200/70 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {discoveryList.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#11141F] p-8 text-center text-sm text-slate-500">
                  لا توجد عناصر مطابقة في هذا التبويب حالياً.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {discoveryList.map((app) => (
                    <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* Categories Showcase & Filter */}
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Star className="w-5 h-5 text-violet-500" />
              <span>{t.byCategory}</span>
            </h2>
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => void toggleFollowCat(selectedCategory)}
                className="px-3.5 py-1.5 rounded-lg border border-blue-500/40 text-xs font-semibold text-blue-500 hover:bg-blue-500/10 transition-colors"
              >
                {userProfile?.followedCategories.includes(selectedCategory)
                  ? lang === 'ar'
                    ? 'إلغاء متابعة التصنيف'
                    : 'Unfollow Category'
                  : lang === 'ar'
                    ? 'متابعة هذا التصنيف'
                    : 'Follow Category'}
              </button>
            )}
          </div>

          {/* 3 Featured Visual Genre Banners */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { id: 'action-games', title: 'ألعاب الأكشن والقتال', img: STORE_ASSETS.catAction },
              { id: 'racing-games', title: 'ألعاب السباق والسرعة', img: STORE_ASSETS.catRacing },
              { id: 'sports-games', title: 'ألعاب الرياضة والبطولات', img: STORE_ASSETS.catSports },
            ].map((genre) => (
              <button
                key={genre.id}
                type="button"
                onClick={() => navigate(`/browse?cat=${genre.id}`)}
                className="group relative h-36 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 text-start"
              >
                <img
                  src={genre.img}
                  alt={genre.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                <div className="absolute bottom-3 start-4 end-4 flex items-center justify-between">
                  <span className="text-sm font-bold text-white">{genre.title}</span>
                  <ChevronLeft className="w-4 h-4 text-blue-400" />
                </div>
              </button>
            ))}
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-violet-600 text-white'
                  : 'bg-slate-200/70 dark:bg-white/6 text-slate-700 dark:text-slate-300'
              }`}
            >
              {lang === 'ar' ? 'كل التصنيفات' : 'All Categories'}
            </button>
            {effectiveCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === cat.id
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-200/70 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-white/10'
                }`}
              >
                {lang === 'ar' ? cat.nameAr : cat.nameEn}
              </button>
            ))}
          </div>

          {publishedApps.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {categoryFiltered.length > 0 ? (
                categoryFiltered.map((app) => (
                  <AppCard key={app.id} app={app} onDownload={setDownloadTarget} />
                ))
              ) : (
                <div className="col-span-full rounded-xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#11141F] p-6 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={getCategoryBanner(selectedCategory)}
                      alt=""
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                    <p className="text-sm text-slate-500">
                      لا توجد تطبيقات منشورة في هذا التصنيف حالياً.
                    </p>
                  </div>
                  <Link
                    to="/browse"
                    className="text-xs font-semibold text-blue-500 hover:underline whitespace-nowrap"
                  >
                    عرض الكل
                  </Link>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <DownloadModal app={downloadTarget} onClose={() => setDownloadTarget(null)} />
      <ShareModal open={shareStoreOpen} onClose={() => setShareStoreOpen(false)} />
    </div>
  );
}
