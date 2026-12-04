import {
  Award,
  Check,
  Copy,
  Download,
  Edit2,
  Flag,
  Gamepad2,
  Heart,
  History,
  MessageSquare,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Star,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AdUnit } from '../components/AdUnit';
import { AppCard } from '../components/AppCard';
import { DownloadModal } from '../components/DownloadModal';
import { useStore } from '../contexts/StoreContext';
import { formatBytes, formatCount, isSafeHttpUrl } from '../lib/constants';
import {
  addComment,
  deleteComment,
  editOwnComment,
  getUserAppInteractions,
  moderateCommentAsOwner,
  replyToCommentAsOwner,
  reportComment,
  submitAppRating,
  subscribeAppComments,
  subscribeAppReleases,
  toggleAppLike,
} from '../services/storeService';
import type { AppComment, AppEntry, AppRelease } from '../types/store';

export function AppDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const {
    apps,
    categories,
    catalogLoading,
    user,
    isOwner,
    signInWithGoogle,
    lang,
    userProfile,
    toggleFavorite,
    markAppViewed,
    notify,
  } = useStore();

  const app = useMemo(
    () => apps.find((a) => a.slug === slug || a.id === slug) || null,
    [apps, slug]
  );

  const [liked, setLiked] = useState(false);
  const [userStars, setUserStars] = useState(0);
  const [comments, setComments] = useState<AppComment[]>([]);
  const [releases, setReleases] = useState<AppRelease[]>([]);
  const [commentText, setCommentText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [replyingCommentId, setReplyingCommentId] = useState<string | null>(null);
  const [ownerReplyText, setOwnerReplyText] = useState('');
  const [downloadTarget, setDownloadTarget] = useState<AppEntry | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!app) return;
    markAppViewed(app.id);
    document.title = `${app.name} v${app.version} — NEGM STORE`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', app.shortDesc);
  }, [app, markAppViewed]);

  useEffect(() => {
    if (!app) return;
    const unsubComments = subscribeAppComments(app.id, isOwner, user?.uid, setComments);
    const unsubReleases = subscribeAppReleases(app.id, isOwner, setReleases);
    return () => {
      unsubComments();
      unsubReleases();
    };
  }, [app, isOwner, user?.uid]);

  useEffect(() => {
    if (!app || !user) {
      setLiked(false);
      setUserStars(0);
      return;
    }
    void getUserAppInteractions(app.id, user.uid)
      .then((res) => {
        setLiked(res.liked);
        setUserStars(res.userStars);
      })
      .catch(() => {});
  }, [app, user]);

  const similarApps = useMemo(() => {
    if (!app) return [];
    return apps
      .filter(
        (item) =>
          item.id !== app.id &&
          item.status === 'published' &&
          (item.categoryId === app.categoryId || item.type === app.type)
      )
      .slice(0, 3);
  }, [app, apps]);

  if (catalogLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-[#11141F] animate-pulse" />
        <div className="h-64 rounded-2xl bg-slate-200 dark:bg-[#11141F] animate-pulse" />
      </div>
    );
  }

  if (!app) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          التطبيق غير موجود
        </h1>
        <p className="text-sm text-slate-500">
          ربما تم حذف هذا التطبيق أو أن الرابط غير صحيح.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold"
        >
          العودة للمتجر
        </Link>
      </div>
    );
  }

  const category = categories.find((c) => c.id === app.categoryId);
  const categoryName = category
    ? lang === 'ar'
      ? category.nameAr
      : category.nameEn
    : app.categoryId;

  const avgUserRating = app.ratingCount > 0 ? app.ratingSum / app.ratingCount : 0;
  const isFavorited = userProfile?.favorites.includes(app.id) || false;
  const shareUrl = `${window.location.origin}${window.location.pathname}#/app/${app.slug}`;
  const shareText = `${app.name} (v${app.version}) على NEGM STORE — ${app.shortDesc}`;

  const handleToggleLike = async () => {
    if (!user) {
      notify('سجّل دخولك أولاً لتسجيل الإعجاب', 'info');
      void signInWithGoogle();
      return;
    }
    try {
      const next = await toggleAppLike(app, user.uid, liked);
      setLiked(next);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تحديث الإعجاب', 'error');
    }
  };

  const handleRate = async (stars: number) => {
    if (!user) {
      notify('سجّل دخولك أولاً لتقييم التطبيق', 'info');
      void signInWithGoogle();
      return;
    }
    try {
      await submitAppRating(app, user.uid, stars, userStars);
      setUserStars(stars);
      notify(`تم حفظ تقييمك (${stars} نجوم)`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر إرسال التقييم', 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      await addComment(app.id, commentText.trim());
      setCommentText('');
      notify('تم نشر تعليقك', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر إضافة التعليق', 'error');
    }
  };

  const handleSaveEditComment = async (commentId: string) => {
    if (!editingText.trim()) return;
    try {
      await editOwnComment(app.id, commentId, editingText.trim());
      setEditingCommentId(null);
      notify('تم تعديل التعليق', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تعديل التعليق', 'error');
    }
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    notify('تم نسخ رابط التطبيق', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: app.name, text: shareText, url: shareUrl });
      } catch {
        // user cancelled
      }
    } else {
      setShareOpen((prev) => !prev);
    }
  };

  const starCounts = [
    { star: 5, count: app.star5 },
    { star: 4, count: app.star4 },
    { star: 3, count: app.star3 },
    { star: 2, count: app.star2 },
    { star: 1, count: app.star1 },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Main Header Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-5">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border border-slate-200 dark:border-white/10 bg-gradient-to-br from-blue-600/20 to-violet-600/20 shrink-0 flex items-center justify-center">
              {app.iconUrl ? (
                <img
                  src={app.iconUrl}
                  alt={app.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : app.type === 'game' ? (
                <Gamepad2 className="w-12 h-12 text-blue-400" />
              ) : (
                <Smartphone className="w-12 h-12 text-violet-400" />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {app.name}
                </h1>
                {app.status === 'draft' && (
                  <span className="text-xs font-bold text-amber-500">(مسودة — للمالك فقط)</span>
                )}
              </div>
              <p className="text-sm text-blue-500 font-semibold">{app.developer}</p>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span>{categoryName}</span>
                <span>·</span>
                <span className="font-mono-num">v{app.version}</span>
                <span>·</span>
                <span className="font-mono-num">{formatBytes(app.fileSizeBytes)}</span>
                <span>·</span>
                <span>Android {app.minAndroid}+</span>
                <span>·</span>
                <span>تحديث: {app.releaseDate}</span>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDownloadTarget(app)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>تحميل APK</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleLike()}
              className={`inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border text-xs font-semibold transition-colors tabular-nums ${
                liked
                  ? 'bg-blue-600/15 border-blue-500 text-blue-500'
                  : 'border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6'
              }`}
            >
              <ThumbsUp className="w-4 h-4" />
              <span>{app.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFavorite(app.id)}
              className={`p-3 rounded-xl border transition-colors ${
                isFavorited
                  ? 'bg-rose-500/15 border-rose-500 text-rose-500'
                  : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6'
              }`}
              aria-label="إضافة للمفضلة"
              title="إضافة للمفضلة"
            >
              <Heart className={`w-4 h-4 ${isFavorited ? 'fill-rose-500' : ''}`} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShareOpen((prev) => !prev)}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6"
                aria-label="مشاركة"
                title="مشاركة"
              >
                <Share2 className="w-4 h-4" />
              </button>

              {shareOpen && (
                <div className="absolute end-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#161B29] shadow-xl p-2 z-30 space-y-1 text-xs">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 text-slate-700 dark:text-slate-200"
                  >
                    مشاركة عبر WhatsApp
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 text-slate-700 dark:text-slate-200"
                  >
                    مشاركة عبر Telegram
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 text-slate-700 dark:text-slate-200"
                  >
                    مشاركة عبر Facebook
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 text-slate-700 dark:text-slate-200 flex items-center justify-between"
                  >
                    <span>نسخ الرابط</span>
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  {typeof navigator.share === 'function' && (
                    <button
                      type="button"
                      onClick={() => void handleNativeShare()}
                      className="w-full text-start px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 text-blue-500 font-semibold"
                    >
                      مشاركة النظام (الهاتف)
                    </button>
                  )}
                </div>
              )}
            </div>

            <Link
              to={`/report?app=${encodeURIComponent(app.slug)}`}
              className="p-3 rounded-xl border border-slate-200 dark:border-white/10 text-slate-500 hover:text-amber-500"
              title="الإبلاغ عن التطبيق"
              aria-label="الإبلاغ عن التطبيق"
            >
              <Flag className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Clean 4-column Key Specs Strip */}
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-white/8 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div>
            <p className="text-xs text-slate-500">تقييم المستخدمين</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {app.ratingCount > 0 ? avgUserRating.toFixed(1) : '—'} / 5
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">عدد التحميلات</p>
            <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {formatCount(app.downloadsCount, lang)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">الإصدار الحالي</p>
            <p className="text-lg font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
              v{app.version}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">الحجم</p>
            <p className="text-lg font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
              {formatBytes(app.fileSizeBytes)}
            </p>
          </div>
        </div>
      </section>

      {/* Screenshots & Optional Video */}
      {(app.screenshots.length > 0 || isSafeHttpUrl(app.videoUrl)) && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            صور وفيديو التطبيق
          </h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {isSafeHttpUrl(app.videoUrl) && (
              <div className="w-80 sm:w-96 shrink-0 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-black">
                {app.videoUrl!.includes('youtube.com') || app.videoUrl!.includes('youtu.be') ? (
                  <iframe
                    src={app.videoUrl!
                      .replace('watch?v=', 'embed/')
                      .replace('youtu.be/', 'www.youtube.com/embed/')}
                    title={app.name}
                    className="w-full h-52"
                    allowFullScreen
                  />
                ) : (
                  <video src={app.videoUrl} controls className="w-full h-52 object-cover" />
                )}
              </div>
            )}
            {app.screenshots.map((shot, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setLightboxUrl(shot)}
                className="shrink-0 h-52 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 hover:border-blue-500 transition-colors"
              >
                <img
                  src={shot}
                  alt={`${app.name} screenshot ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-auto object-cover"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Description & Features + Editorial Rating Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-6 space-y-5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            الوصف والمميزات
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {app.fullDesc}
          </p>

          {app.features && app.features.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-white/8 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                أبرز المميزات
              </h3>
              <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300 list-disc ps-5">
                {app.features.map((feat, idx) => (
                  <li key={idx}>{feat}</li>
                ))}
              </ul>
            </div>
          )}

          {releases.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-white/8 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-blue-500" />
                <span>سجل الإصدارات (GitHub Releases)</span>
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-white/8">
                {releases.map((rel) => (
                  <div key={rel.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        v{rel.version}
                      </span>
                      <span className="text-slate-500 ms-2">({rel.tag})</span>
                      {rel.notes && <p className="text-slate-500 mt-0.5">{rel.notes}</p>}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num text-slate-500">{formatBytes(rel.fileSizeBytes)}</span>
                      {isSafeHttpUrl(rel.assetUrl) && (
                        <a
                          href={rel.assetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-500 hover:underline font-semibold"
                        >
                          APK
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Ratings Column: Strictly Separating User Ratings vs Admin Editorial Rating */}
        <aside className="space-y-6">
          {/* 1. Real User Ratings */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              تقييم المستخدمين الحقيقي
            </h2>

            <div className="flex items-center gap-4">
              <div className="text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {app.ratingCount > 0 ? avgUserRating.toFixed(1) : '0.0'}
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <div className="flex items-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= Math.round(avgUserRating) ? 'fill-amber-400' : 'text-slate-600'
                      }`}
                    />
                  ))}
                </div>
                <p className="tabular-nums">{app.ratingCount} تقييم من المستخدمين</p>
              </div>
            </div>

            <div className="space-y-1.5">
              {starCounts.map(({ star, count }) => {
                const pct = app.ratingCount > 0 ? Math.round((count / app.ratingCount) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="w-3 text-slate-500">{star}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-white/8 overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-end text-slate-500">{count}</span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-white/8 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {userStars > 0 ? `تقييمك الحالي: ${userStars} نجوم (اضغط للتحديث)` : 'أضف تقييمك:'}
              </p>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void handleRate(s)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/8 transition-colors"
                    aria-label={`تقييم ${s} نجوم`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        s <= userStars ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Separate Admin Editorial Rating */}
          {app.editorialRating > 0 && (
            <div className="rounded-2xl border border-violet-500/25 bg-white dark:bg-[#11141F] p-6 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-violet-400" />
                  <span>تقييم إدارة المتجر</span>
                </h3>
                <span className="font-mono-num text-sm font-extrabold text-violet-400">
                  {app.editorialRating.toFixed(1)} / 5
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                تقييم تحريري مستقل من إدارة NEGM STORE ولا يؤثر على متوسط تقييمات المستخدمين.
              </p>
              {app.editorialBadge && (
                <p className="text-xs font-semibold text-blue-400 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 inline me-1" />
                  {app.editorialBadge}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>

      <AdUnit placement="app" />

      {/* Comments Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-6 space-y-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-blue-500" />
          <span>التعليقات ({comments.length})</span>
        </h2>

        {user ? (
          <form onSubmit={(e) => void handleAddComment(e)} className="flex gap-3">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="اكتب رأيك أو تجربتك مع التطبيق..."
              maxLength={1500}
              className="flex-1 h-11 px-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>إرسال</span>
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#0B0D14] border border-slate-200 dark:border-white/8">
            <span className="text-xs text-slate-500">سجّل الدخول بحساب Google لإضافة تعليق أو تقييم.</span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold shrink-0"
            >
              دخول Google
            </button>
          </div>
        )}

        {comments.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">
            لا توجد تعليقات حتى الآن. كن أول من يشارك تجربته.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/8">
            {comments.map((c) => {
              const isMine = user?.uid === c.uid;
              return (
                <div key={c.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {c.authorPhoto ? (
                        <img
                          src={c.authorPhoto}
                          alt={c.authorName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-blue-600/20 flex items-center justify-center text-xs font-bold text-blue-400">
                          {c.authorName.slice(0, 1)}
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{c.authorName}</p>
                        <p className="text-[11px] text-slate-500">
                          {c.status === 'hidden' ? 'مخفي للمراجعة' : 'تعليق موثق'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingCommentId(c.id);
                              setOwnerReplyText(c.ownerReply || '');
                            }}
                            className="px-2 py-1 rounded text-[11px] font-semibold text-blue-400 hover:bg-blue-500/10"
                          >
                            رد المالك
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void moderateCommentAsOwner(
                                app.id,
                                c.id,
                                c.status === 'visible' ? 'hidden' : 'visible',
                                false
                              ).then(() => notify('تم تحديث حالة التعليق', 'info'))
                            }
                            className="px-2 py-1 rounded text-[11px] text-amber-400 hover:bg-amber-500/10"
                          >
                            {c.status === 'visible' ? 'إخفاء' : 'إظهار'}
                          </button>
                        </>
                      )}
                      {(isMine || isOwner) && (
                        <>
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(c.id);
                                setEditingText(c.text);
                              }}
                              className="p-1.5 text-slate-400 hover:text-blue-500"
                              title="تعديل"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteComment(app.id, c.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-500"
                            title="حذف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {user && !isMine && (
                        <button
                          type="button"
                          onClick={() =>
                            void reportComment(app.id, app.slug, c.id, 'محتوى مسيء أو غير لائق')
                              .then(() => notify('تم إرسال البلاغ للإدارة', 'info'))
                              .catch((e) => notify(e.message, 'error'))
                          }
                          className="p-1.5 text-slate-400 hover:text-amber-500"
                          title="الإبلاغ عن التعليق"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {editingCommentId === c.id ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="flex-1 h-9 px-3 rounded-lg border border-blue-500 bg-transparent text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveEditComment(c.id)}
                        className="px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                      >
                        حفظ
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCommentId(null)}
                        className="px-3 rounded-lg border border-white/10 text-xs"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {c.text}
                    </p>
                  )}

                  {replyingCommentId === c.id && isOwner && (
                    <div className="ms-6 flex gap-2 pt-1">
                      <input
                        type="text"
                        value={ownerReplyText}
                        onChange={(e) => setOwnerReplyText(e.target.value)}
                        placeholder="اكتب رد المالك..."
                        className="flex-1 h-9 px-3 rounded-lg border border-blue-500 bg-transparent text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void replyToCommentAsOwner(app.id, c.id, ownerReplyText.trim()).then(() => {
                            setReplyingCommentId(null);
                            notify('تم نشر رد المالك', 'success');
                          })
                        }
                        className="px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                      >
                        إرسال الرد
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyingCommentId(null)}
                        className="px-3 rounded-lg border border-white/10 text-xs"
                      >
                        إلغاء
                      </button>
                    </div>
                  )}

                  {c.ownerReply && (
                    <div className="ms-6 rounded-xl bg-blue-600/10 border border-blue-500/20 p-3 text-xs space-y-1">
                      <span className="font-bold text-blue-400">رد إدارة NEGM STORE:</span>
                      <p className="text-slate-700 dark:text-slate-200">{c.ownerReply}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Similar Apps */}
      {similarApps.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            تطبيقات وألعاب مشابهة
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {similarApps.map((sim) => (
              <AppCard key={sim.id} app={sim} onDownload={setDownloadTarget} />
            ))}
          </div>
        </section>
      )}

      {/* Screenshot Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <img
            src={lightboxUrl}
            alt="Screenshot preview"
            referrerPolicy="no-referrer"
            className="max-h-[90vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}

      <DownloadModal app={downloadTarget} onClose={() => setDownloadTarget(null)} />
    </div>
  );
}
