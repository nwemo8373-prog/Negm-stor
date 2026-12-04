import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  Layers,
  MessageSquareWarning,
  Pin,
  Plus,
  Settings,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppFormModal } from '../components/admin/AppFormModal';
import { useStore } from '../contexts/StoreContext';
import { formatCount, slugify } from '../lib/constants';
import {
  disconnectGitHubOAuth,
  getGitHubOAuthStatus,
  setupGitHubRepositories,
  startGitHubOAuthPopup,
  type GitHubOAuthStatus,
} from '../services/githubOAuthService';
import { deleteGitHubReleaseByTag } from '../services/githubReleaseService';
import {
  deleteAppCompletely,
  deleteCategory,
  deleteTutorial,
  fetchOwnerStatsOverview,
  quickUpdateAppFlags,
  saveCategory,
  saveStoreSettings,
  saveTutorial,
  seedDefaultCategories,
  subscribeAdminLogs,
  subscribeReports,
  updateReportStatus,
} from '../services/storeService';
import { uploadImageToSupabase } from '../services/supabaseService';
import type { AdminLog, AppEntry, Category, Report, StoreSettings, Tutorial } from '../types/store';

type AdminTab = 'overview' | 'apps' | 'categories' | 'tutorials' | 'reports' | 'settings';

export function AdminDashboardPage() {
  const {
    user,
    isOwner,
    authLoading,
    signInWithGoogle,
    apps,
    categories,
    tutorials,
    settings,
    notify,
    lang,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [adminLogs, setAdminLogs] = useState<AdminLog[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [userCount, setUserCount] = useState(0);

  const [showAppModal, setShowAppModal] = useState(false);
  const [editingApp, setEditingApp] = useState<AppEntry | null>(null);
  const [confirmDeleteApp, setConfirmDeleteApp] = useState<AppEntry | null>(null);

  // Category form state
  const [catId, setCatId] = useState('');
  const [catAr, setCatAr] = useState('');
  const [catEn, setCatEn] = useState('');
  const [catType, setCatType] = useState<'game' | 'app' | 'both'>('both');
  const [catOrder, setCatOrder] = useState(1);

  // Tutorial form state
  const [tutSlug, setTutSlug] = useState('');
  const [tutTitle, setTutTitle] = useState('');
  const [tutCover, setTutCover] = useState('');
  const [tutSteps, setTutSteps] = useState('');
  const [tutVideo, setTutVideo] = useState('');
  const [tutLinkedApp, setTutLinkedApp] = useState('');
  const [tutStatus, setTutStatus] = useState<'published' | 'draft'>('published');
  const [tutImages, setTutImages] = useState<string[]>([]);
  const [editingTutorial, setEditingTutorial] = useState<Tutorial | null>(null);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const settingsDraftRef = useRef<StoreSettings>(settings);
  const [ghStatus, setGhStatus] = useState<GitHubOAuthStatus | null>(null);
  const [ghBusy, setGhBusy] = useState(false);

  const refreshGitHubStatus = async () => {
    const status = await getGitHubOAuthStatus();
    setGhStatus(status);
    return status;
  };

  useEffect(() => {
    setSettingsDraft(settings);
    settingsDraftRef.current = settings;
  }, [settings]);

  useEffect(() => {
    settingsDraftRef.current = settingsDraft;
  }, [settingsDraft]);

  useEffect(() => {
    if (!isOwner) return;
    void refreshGitHubStatus();
    const handleMessage = (event: MessageEvent) => {
      if (!event.origin.endsWith('.run.app') && !event.origin.includes('localhost')) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS' && event.data?.provider === 'github') {
        void (async () => {
          setGhBusy(true);
          try {
            await refreshGitHubStatus();
            const repos = await setupGitHubRepositories();
            const updated: StoreSettings = { ...settingsDraftRef.current, githubRepo: repos.filesRepo };
            setSettingsDraft(updated);
            await saveStoreSettings(updated);
            notify(`تم ربط GitHub وإنشاء ${repos.filesRepo} وتفعيل Pages بنجاح`, 'success');
          } catch (err) {
            notify(err instanceof Error ? err.message : 'تم الربط ولكن تعذر تهيئة المستودعات', 'error');
          } finally {
            setGhBusy(false);
          }
        })();
      }
    };
    window.addEventListener('message', handleMessage);
    const unsubLogs = subscribeAdminLogs(setAdminLogs);
    const unsubReports = subscribeReports(setReports);
    void fetchOwnerStatsOverview().then((s) => setUserCount(s.totalUsers));
    return () => {
      window.removeEventListener('message', handleMessage);
      unsubLogs();
      unsubReports();
    };
  }, [isOwner]);

  const stats = useMemo(() => {
    const games = apps.filter((a) => a.type === 'game');
    const onlyApps = apps.filter((a) => a.type === 'app');
    const totalDownloads = apps.reduce((sum, a) => sum + (a.downloadsCount || 0), 0);
    const totalLikes = apps.reduce((sum, a) => sum + (a.likesCount || 0), 0);
    const totalRatings = apps.reduce((sum, a) => sum + (a.ratingCount || 0), 0);
    const topApps = [...apps].sort((a, b) => b.downloadsCount - a.downloadsCount).slice(0, 5);
    return { games: games.length, apps: onlyApps.length, totalDownloads, totalLikes, totalRatings, topApps };
  }, [apps]);

  const filteredLogs = useMemo(() => {
    const now = Date.now();
    const cutoffMs =
      period === 'daily'
        ? 24 * 3600 * 1000
        : period === 'weekly'
          ? 7 * 24 * 3600 * 1000
          : 30 * 24 * 3600 * 1000;
    return adminLogs.filter((log) => {
      const ts = log.createdAt as { toMillis?: () => number } | undefined;
      if (!ts?.toMillis) return true;
      return now - ts.toMillis() <= cutoffMs;
    });
  }, [adminLogs, period]);

  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
        جارٍ التحقق من صلاحيات المالك...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-blue-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            لوحة تحكم المالك المحمية
          </h1>
          <p className="text-sm text-slate-500">
            يرجى تسجيل الدخول بحساب Google المصرح له كمالك للمتجر.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold"
          >
            تسجيل الدخول بحساب Google
          </button>
        </div>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-2xl border border-rose-500/30 bg-white dark:bg-[#11141F] p-8 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            الوصول مرفوض — صلاحية المالك فقط
          </h1>
          <p className="text-sm text-slate-500">
            حسابك ({user.email}) مسجل كمستخدم عادي. قواعد Firebase الأمنية تمنع غير المالك من الدخول أو تعديل بيانات المتجر.
          </p>
        </div>
      </div>
    );
  }

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = slugify(catId || catEn);
    if (!id || !catAr.trim() || !catEn.trim()) {
      notify('أكمل حقول التصنيف', 'error');
      return;
    }
    const exists = categories.some((c) => c.id === id);
    await saveCategory(
      { id, nameAr: catAr.trim(), nameEn: catEn.trim(), type: catType, order: catOrder, imageUrl: '' },
      !exists
    );
    setCatId('');
    setCatAr('');
    setCatEn('');
    notify('تم حفظ التصنيف', 'success');
  };

  const handleSaveTutorial = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = slugify(tutSlug || tutTitle);
    if (!slug || !tutTitle.trim()) {
      notify('أدخل عنواناً و Slug صالحاً للشرح', 'error');
      return;
    }
    await saveTutorial(
      {
        slug,
        title: tutTitle.trim(),
        coverImage: tutCover.trim(),
        images: tutImages,
        steps: tutSteps.split('\n').map((s) => s.trim()).filter(Boolean),
        videoUrl: tutVideo.trim(),
        linkedAppId: tutLinkedApp,
        status: tutStatus,
      },
      !editingTutorial
    );
    setEditingTutorial(null);
    setTutSlug('');
    setTutTitle('');
    setTutCover('');
    setTutSteps('');
    setTutVideo('');
    setTutImages([]);
    notify('تم حفظ الشرح بنجاح', 'success');
  };

  const handleUploadTutImage = async (file: File, isCover: boolean) => {
    try {
      const url = await uploadImageToSupabase(file, 'tutorial-images', tutSlug || 'tutorial', settings);
      if (isCover) setTutCover(url);
      else setTutImages((p) => [...p, url].slice(0, 15));
      notify('تم رفع صورة الشرح', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'فشل الرفع', 'error');
    }
  };

  const handleConfirmDeleteApp = async () => {
    if (!confirmDeleteApp) return;
    try {
      if (confirmDeleteApp.releaseTag && settings.workerUrl) {
        await deleteGitHubReleaseByTag(confirmDeleteApp.releaseTag, settings).catch(() => {});
      }
      await deleteAppCompletely(confirmDeleteApp.id);
      notify('تم حذف التطبيق بالكامل', 'success');
      setConfirmDeleteApp(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'فشل الحذف', 'error');
    }
  };

  const navButtons: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'الإحصائيات', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'apps', label: 'التطبيقات والألعاب', icon: <Layers className="w-4 h-4" /> },
    { id: 'categories', label: 'التصنيفات', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'tutorials', label: 'الشروحات', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'reports', label: `البلاغات (${reports.filter((r) => r.status === 'open').length})`, icon: <MessageSquareWarning className="w-4 h-4" /> },
    { id: 'settings', label: 'الإعلانات والإعدادات', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            لوحة تحكم المالك — NEGM STORE
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            المالك الموثق: <span className="font-mono-num">{user.email}</span> · UID:{' '}
            <span className="font-mono-num">{user.uid}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingApp(null);
            setShowAppModal(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors self-start"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة تطبيق / لعبة</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {navButtons.map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setTab(btn.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === btn.id
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-[#11141F] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
            }`}
          >
            {btn.icon}
            <span>{btn.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Overview */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {ghStatus?.backendAvailable && !ghStatus.connected && (
            <div className="rounded-2xl border border-blue-500/30 bg-blue-600/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  خطوة واحدة لتفعيل رفع الصور وملفات APK (حتى 2 GiB): اربط حساب GitHub
                </p>
                <p className="text-slate-500 dark:text-slate-300 mt-0.5">
                  سيتم إنشاء مستودع الملفات وربط GitHub Releases و GitHub Pages تلقائياً دون أي إعدادات يدوية.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (ghStatus.configured) {
                    void startGitHubOAuthPopup().catch((err) => notify(err.message, 'error'));
                  } else {
                    setTab('settings');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shrink-0"
              >
                {ghStatus.configured ? 'ربط GitHub عبر OAuth' : 'عرض رابط Callback وإعداد OAuth'}
              </button>
            </div>
          )}

          {ghStatus && !ghStatus.backendAvailable && !settingsDraft.workerUrl && (
            <div className="rounded-2xl border border-blue-500/30 bg-blue-600/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  وضع النشر الثابت (GitHub Pages): أضف رابط Cloudflare Worker أو استخدم الروابط المباشرة
                </p>
                <p className="text-slate-500 dark:text-slate-300 mt-0.5">
                  عند النشر على GitHub Pages يتم رفع الصور وملفات APK بأمان عبر Cloudflare Worker أو Supabase دون تعريض أي مفاتيح سرية في المتصفح.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('settings')}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shrink-0"
              >
                إعدادات التخزين والرفع
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'إجمالي التطبيقات', val: stats.apps },
              { label: 'إجمالي الألعاب', val: stats.games },
              { label: 'إجمالي التحميلات', val: formatCount(stats.totalDownloads, lang) },
              { label: 'إجمالي المستخدمين', val: userCount },
              { label: 'إجمالي التقييمات', val: stats.totalRatings },
              { label: 'إجمالي اللايكات', val: stats.totalLikes },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-4"
              >
                <p className="text-xs text-slate-500">{kpi.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                الأكثر تحميلاً
              </h2>
              {stats.topApps.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد بيانات بعد.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/8">
                  {stats.topApps.map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">{a.name}</span>
                      <span className="font-mono-num text-blue-400 font-bold">
                        {a.downloadsCount} تحميل
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-blue-500" />
                  <span>سجل نشاط الإدارة</span>
                </h2>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as 'daily' | 'weekly' | 'monthly')}
                  className="h-8 px-2 rounded-lg border border-white/10 bg-transparent text-xs"
                >
                  <option value="daily">يومي</option>
                  <option value="weekly">أسبوعي</option>
                  <option value="monthly">شهري</option>
                </select>
              </div>
              {filteredLogs.length === 0 ? (
                <p className="text-xs text-slate-500">لا توجد أنشطة مسجلة في هذه الفترة.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/8 max-h-64 overflow-y-auto">
                  {filteredLogs.map((log) => (
                    <div key={log.id} className="py-2 text-xs space-y-0.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{log.summary}</p>
                      <p className="text-[11px] text-slate-500 font-mono-num">
                        {log.action} · {log.targetId}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Apps Management */}
      {tab === 'apps' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-slate-50 dark:bg-[#0B0D14] border-b border-slate-200 dark:border-white/8 text-slate-500">
                <tr>
                  <th className="p-3.5 text-start">التطبيق</th>
                  <th className="p-3.5 text-start">النوع</th>
                  <th className="p-3.5 text-start">الإصدار</th>
                  <th className="p-3.5 text-start">الحالة</th>
                  <th className="p-3.5 text-start">التحميلات</th>
                  <th className="p-3.5 text-end">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/8">
                {apps.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50 dark:hover:bg-white/4">
                    <td className="p-3.5 font-bold text-slate-900 dark:text-white">{app.name}</td>
                    <td className="p-3.5">{app.type === 'game' ? 'لعبة' : 'تطبيق'}</td>
                    <td className="p-3.5 font-mono-num">v{app.version}</td>
                    <td className="p-3.5">
                      <span className={app.status === 'published' ? 'text-emerald-500' : 'text-amber-500'}>
                        {app.status === 'published' ? 'منشور' : 'مسودة'}
                      </span>
                    </td>
                    <td className="p-3.5 tabular-nums">{app.downloadsCount}</td>
                    <td className="p-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void quickUpdateAppFlags(app.id, { featured: !app.featured })
                          }
                          title="تثبيت في المميزة"
                          className={`p-1.5 rounded-lg ${
                            app.featured ? 'text-blue-500 bg-blue-500/10' : 'text-slate-400'
                          }`}
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void quickUpdateAppFlags(app.id, {
                              status: app.status === 'published' ? 'draft' : 'published',
                            })
                          }
                          title={app.status === 'published' ? 'إخفاء' : 'نشر'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400"
                        >
                          {app.status === 'published' ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingApp(app);
                            setShowAppModal(true);
                          }}
                          title="تعديل / إصدار تحديث"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteApp(app)}
                          title="حذف"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {apps.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-500">
              لا توجد تطبيقات بعد. اضغط "إضافة تطبيق / لعبة" للبدء.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Categories */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => void handleSaveCategory(e)}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">إضافة / تعديل تصنيف</h2>
              <button
                type="button"
                onClick={() =>
                  void seedDefaultCategories().then(() => notify('تمت تهيئة التصنيفات الافتراضية', 'success'))
                }
                className="text-blue-500 hover:underline font-semibold"
              >
                تهيئة الافتراضية
              </button>
            </div>
            <input
              value={catAr}
              onChange={(e) => setCatAr(e.target.value)}
              placeholder="الاسم بالعربية (مثال: ألعاب أكشن)"
              className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14]"
            />
            <input
              value={catEn}
              onChange={(e) => setCatEn(e.target.value)}
              placeholder="الاسم بالإنجليزية (Action Games)"
              className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14]"
            />
            <input
              value={catId}
              onChange={(e) => setCatId(slugify(e.target.value))}
              placeholder="Slug (action-games)"
              className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] font-mono-num"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as 'game' | 'app' | 'both')}
                className="h-9 px-2 rounded-lg border border-white/10 bg-[#0B0D14]"
              >
                <option value="both">كلاهما</option>
                <option value="game">ألعاب</option>
                <option value="app">تطبيقات</option>
              </select>
              <input
                type="number"
                value={catOrder}
                onChange={(e) => setCatOrder(Number(e.target.value))}
                className="h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14]"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold">
              حفظ التصنيف
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] divide-y divide-white/8">
            {categories.map((cat: Category) => (
              <div key={cat.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{cat.nameAr}</p>
                  <p className="text-slate-500 font-mono-num">
                    {cat.nameEn} · {cat.id}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCatId(cat.id);
                      setCatAr(cat.nameAr);
                      setCatEn(cat.nameEn);
                      setCatType(cat.type);
                      setCatOrder(cat.order);
                    }}
                    className="p-1.5 text-blue-400"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteCategory(cat.id)}
                    className="p-1.5 text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Tutorials */}
      {tab === 'tutorials' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => void handleSaveTutorial(e)}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-5 space-y-4 text-xs"
          >
            <h2 className="text-sm font-bold">{editingTutorial ? 'تعديل شرح' : 'إضافة شرح جديد'}</h2>
            <input
              required
              value={tutTitle}
              onChange={(e) => {
                setTutTitle(e.target.value);
                if (!editingTutorial) setTutSlug(slugify(e.target.value));
              }}
              placeholder="عنوان الشرح"
              className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14]"
            />
            <input
              required
              value={tutSlug}
              onChange={(e) => setTutSlug(slugify(e.target.value))}
              placeholder="Slug (how-to-install-apk)"
              className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] font-mono-num"
            />
            <div className="flex gap-2">
              <input
                value={tutCover}
                onChange={(e) => setTutCover(e.target.value)}
                placeholder="رابط صورة الغلاف"
                className="flex-1 h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14]"
              />
              <label className="px-3 h-9 rounded-lg bg-blue-600/15 text-blue-400 flex items-center gap-1 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> غلاف
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && void handleUploadTutImage(e.target.files[0], true)}
                />
              </label>
            </div>
            <textarea
              rows={4}
              value={tutSteps}
              onChange={(e) => setTutSteps(e.target.value)}
              placeholder="خطوات الاستخدام (خطوة في كل سطر)"
              className="w-full p-3 rounded-lg border border-white/10 bg-[#0B0D14]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={tutVideo}
                onChange={(e) => setTutVideo(e.target.value)}
                placeholder="رابط فيديو (اختياري)"
                className="h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14]"
              />
              <select
                value={tutLinkedApp}
                onChange={(e) => setTutLinkedApp(e.target.value)}
                className="h-9 px-2 rounded-lg border border-white/10 bg-[#0B0D14]"
              >
                <option value="">بدون تطبيق مرتبط</option>
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <select
              value={tutStatus}
              onChange={(e) => setTutStatus(e.target.value as 'published' | 'draft')}
              className="w-full h-9 px-2 rounded-lg border border-white/10 bg-[#0B0D14]"
            >
              <option value="published">منشور</option>
              <option value="draft">مسودة</option>
            </select>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold">
              حفظ الشرح
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] divide-y divide-white/8">
            {tutorials.map((tut) => (
              <div key={tut.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{tut.title}</p>
                  <p className="text-slate-500">{tut.status === 'published' ? 'منشور' : 'مسودة'}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTutorial(tut);
                      setTutSlug(tut.slug);
                      setTutTitle(tut.title);
                      setTutCover(tut.coverImage || '');
                      setTutSteps(tut.steps.join('\n'));
                      setTutVideo(tut.videoUrl || '');
                      setTutLinkedApp(tut.linkedAppId || '');
                      setTutStatus(tut.status);
                      setTutImages(tut.images);
                    }}
                    className="p-1.5 text-blue-400"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTutorial(tut.id)}
                    className="p-1.5 text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: Reports & Moderation */}
      {tab === 'reports' && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] divide-y divide-white/8">
          {reports.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">لا توجد بلاغات أو رسائل حالياً.</div>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white">
                    [{rep.targetType}] {rep.reason} — {rep.senderName}
                  </p>
                  <p className="text-slate-400">{rep.details}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void updateReportStatus(rep.id, 'resolved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-400 font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> تمت المعالجة
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 6: Monetization & Infrastructure Settings */}
      {tab === 'settings' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void saveStoreSettings(settingsDraft).then(() => notify('تم حفظ إعدادات المتجر', 'success'));
          }}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-6 space-y-6 text-xs"
        >
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              إدارة الإعلانات والعوائد (Monetization — Google AdSense)
            </h2>
            <p className="text-slate-500">
              يتم تفعيل الإعلانات الحقيقية فقط بعد ربط حساب Google AdSense المعتمد. لا يتم عرض أي إعلانات أو نقرات وهمية.
            </p>
            <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.adsEnabled}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, adsEnabled: e.target.checked })}
              />
              <span>تفعيل إعلانات Google AdSense</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                value={settingsDraft.adsensePublisherId || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, adsensePublisherId: e.target.value })
                }
                placeholder="Publisher ID (ca-pub-xxxxxxxx)"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14] font-mono-num"
              />
              <input
                value={settingsDraft.adSlotHomeBanner || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, adSlotHomeBanner: e.target.value })
                }
                placeholder="Home Ad Slot ID"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14] font-mono-num"
              />
              <input
                value={settingsDraft.adSlotAppPage || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, adSlotAppPage: e.target.value })
                }
                placeholder="App Page Ad Slot ID"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14] font-mono-num"
              />
            </div>
            <input
              value={(settingsDraft.hiddenAdRoutes || []).join(', ')}
              onChange={(e) =>
                setSettingsDraft({
                  ...settingsDraft,
                  hiddenAdRoutes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                })
              }
              placeholder="مسارات إخفاء الإعلانات: /admin, /privacy, /dmca"
              className="w-full h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14] font-mono-num"
            />
          </div>

          <div className="pt-5 border-t border-white/8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  ربط حساب GitHub الرسمي (OAuth) — تخزين الصور وملفات APK و GitHub Pages
                </h2>
                <p className="text-slate-500 mt-1">
                  اربط حساب GitHub بضغطة واحدة لإنشاء مستودع negm-store-files تلقائياً وتفعيل رفع الصور وملفات APK (حتى 2 GiB) ونشر GitHub Pages دون أي توكن داخل المتصفح.
                </p>
              </div>
              {ghStatus?.backendAvailable ? (
                ghStatus.connected ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-emerald-400 font-semibold">
                      متصل: @{ghStatus.username}
                    </span>
                    <button
                      type="button"
                      disabled={ghBusy}
                      onClick={() =>
                        void setupGitHubRepositories()
                          .then(async (r) => {
                            const next = { ...settingsDraft, githubRepo: r.filesRepo };
                            setSettingsDraft(next);
                            await saveStoreSettings(next);
                            notify(`المستودعات جاهزة: ${r.filesRepo}`, 'success');
                          })
                          .catch((err) => notify(err.message, 'error'))
                      }
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                    >
                      تهيئة المستودعات و Pages
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void disconnectGitHubOAuth().then(() => {
                          void refreshGitHubStatus();
                          notify('تم فصل حساب GitHub', 'info');
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-rose-400"
                    >
                      فصل
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={ghBusy}
                    onClick={() =>
                      void startGitHubOAuthPopup().catch((err) => notify(err.message, 'error'))
                    }
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shrink-0"
                  >
                    {ghBusy ? 'جارٍ التجهيز...' : 'ربط GitHub عبر OAuth'}
                  </button>
                )
              ) : (
                <span className="px-3 py-1.5 rounded-lg border border-white/10 text-slate-400 text-[11px] shrink-0">
                  وضع Static (GitHub Pages) — استخدم Worker أدناه
                </span>
              )}
            </div>

            {ghStatus?.backendAvailable && !ghStatus.configured && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2 text-amber-200">
                <p className="font-bold">لإكمال تفعيل زر GitHub OAuth في هذا التطبيق:</p>
                <p>
                  أنشئ OAuth App في{' '}
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-blue-300"
                  >
                    GitHub Developer Settings
                  </a>{' '}
                  وأضف رابط Callback التالي، ثم ضع <code>GITHUB_CLIENT_ID</code> و{' '}
                  <code>GITHUB_CLIENT_SECRET</code> في Secrets:
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-2 rounded bg-black/40 font-mono-num text-[11px] break-all">
                    {ghStatus.callbackUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(ghStatus.callbackUrl);
                      notify('تم نسخ Callback URL', 'success');
                    }}
                    className="px-3 py-1.5 rounded bg-white/10 text-white"
                  >
                    نسخ
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                value={settingsDraft.githubRepo || ''}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, githubRepo: e.target.value })}
                placeholder="مستودع ملفات APK والصور (يُضبط تلقائياً: username/negm-store-files)"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14]"
              />
              <input
                value={settingsDraft.workerUrl || ''}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, workerUrl: e.target.value })}
                placeholder="Cloudflare Worker URL (اختياري للنشر الثابت على GitHub Pages)"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14]"
              />
              <input
                value={settingsDraft.supabaseUrl || ''}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, supabaseUrl: e.target.value })}
                placeholder="Supabase Project URL (اختياري — البديل التلقائي عبر GitHub CDN مفعّل)"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14]"
              />
              <input
                value={settingsDraft.supabaseAnonKey || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, supabaseAnonKey: e.target.value })
                }
                placeholder="Supabase Anon Public Key (اختياري)"
                className="h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14]"
              />
            </div>
          </div>

          <button type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold">
            حفظ جميع الإعدادات
          </button>
        </form>
      )}

      {/* App Form Modal */}
      {showAppModal && (
        <AppFormModal editingApp={editingApp} onClose={() => setShowAppModal(false)} />
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteApp && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-[#11141F] p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">تأكيد حذف {confirmDeleteApp.name}</h3>
            <p className="text-xs text-slate-400">
              سيتم حذف التطبيق وجميع تعليقاته وتقييماته وسجلات إصداراته نهائياً من قاعدة البيانات.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteApp(null)}
                className="px-4 py-2 rounded-lg border border-white/10 text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteApp()}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold"
              >
                تأكيد الحذف النهائي
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
