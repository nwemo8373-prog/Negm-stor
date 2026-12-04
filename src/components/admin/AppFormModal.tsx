import { Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useStore } from '../../contexts/StoreContext';
import { formatBytes, slugify, validateApkFile } from '../../lib/constants';
import { uploadApkToGitHubRelease } from '../../services/githubReleaseService';
import { createApp, seedDefaultCategories, updateApp, type SaveAppInput } from '../../services/storeService';
import { uploadImageToSupabase } from '../../services/supabaseService';
import type { AppEntry } from '../../types/store';

export function AppFormModal({
  editingApp,
  onClose,
}: {
  editingApp: AppEntry | null;
  onClose: () => void;
}) {
  const { categories, settings, notify } = useStore();
  const isEditing = Boolean(editingApp);

  const [name, setName] = useState(editingApp?.name || '');
  const [slug, setSlug] = useState(editingApp?.slug || '');
  const [shortDesc, setShortDesc] = useState(editingApp?.shortDesc || '');
  const [fullDesc, setFullDesc] = useState(editingApp?.fullDesc || '');
  const [featuresText, setFeaturesText] = useState((editingApp?.features || []).join('\n'));
  const [developer, setDeveloper] = useState(editingApp?.developer || '');
  const [type, setType] = useState<'game' | 'app'>(editingApp?.type || 'game');
  const [categoryId, setCategoryId] = useState(editingApp?.categoryId || categories[0]?.id || 'action-games');
  const [iconUrl, setIconUrl] = useState(editingApp?.iconUrl || '');
  const [screenshots, setScreenshots] = useState<string[]>(editingApp?.screenshots || []);
  const [newShotUrl, setNewShotUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState(editingApp?.videoUrl || '');
  const [apkUrl, setApkUrl] = useState(editingApp?.apkUrl || '');
  const [releaseTag, setReleaseTag] = useState(editingApp?.releaseTag || '');
  const [releaseUrl, setReleaseUrl] = useState(editingApp?.releaseUrl || '');
  const [externalUrl, setExternalUrl] = useState(editingApp?.externalUrl || '');
  const [version, setVersion] = useState(editingApp?.version || '1.0.0');
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(editingApp?.fileSizeBytes || 0);
  const [sha256, setSha256] = useState(editingApp?.sha256 || '');
  const [minAndroid, setMinAndroid] = useState(editingApp?.minAndroid || '7.0');
  const [releaseDate, setReleaseDate] = useState(
    editingApp?.releaseDate || new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<'published' | 'draft'>(editingApp?.status || 'published');
  const [featured, setFeatured] = useState(editingApp?.featured || false);
  const [popular, setPopular] = useState(editingApp?.popular || false);
  const [editorPick, setEditorPick] = useState(editingApp?.editorPick || false);
  const [editorialRating, setEditorialRating] = useState<number>(editingApp?.editorialRating || 0);
  const [editorialBadge, setEditorialBadge] = useState(editingApp?.editorialBadge || '');
  const [keywordsText, setKeywordsText] = useState((editingApp?.keywords || []).join(', '));
  const [releaseNotes, setReleaseNotes] = useState('');

  const [apkFile, setApkFile] = useState<File | null>(null);
  const [apkProgress, setApkProgress] = useState(0);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEditing && name && !slug) {
      // allow manual edits once user types slug
    }
  }, [isEditing, name, slug]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEditing) {
      const auto = slugify(val);
      if (auto) setSlug(auto);
    }
  };

  const handleUploadIcon = async (file: File) => {
    setUploadingMedia(true);
    try {
      const url = await uploadImageToSupabase(file, 'app-icons', slug || 'app', settings);
      setIconUrl(url);
      notify('تم رفع الأيقونة إلى Supabase Storage', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'فشل رفع الأيقونة', 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleUploadScreenshots = async (files: FileList) => {
    setUploadingMedia(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadImageToSupabase(file, 'app-screenshots', slug || 'app', settings);
        uploaded.push(url);
      }
      setScreenshots((prev) => [...prev, ...uploaded].slice(0, 10));
      notify(`تم رفع ${uploaded.length} صور إلى Supabase`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'فشل رفع الصور', 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSelectApk = async (file: File) => {
    const check = await validateApkFile(file);
    if (!check.valid) {
      notify(check.reason || 'ملف APK غير صالح', 'error');
      return;
    }
    setApkFile(file);
    setFileSizeBytes(file.size);
    if (check.sha256) setSha256(check.sha256);
    notify(`تم التحقق من ملف APK (${formatBytes(file.size)})`, 'success');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = slugify(slug || name);
    if (!cleanSlug || cleanSlug.length < 2) {
      notify('يرجى إدخال Slug إنجليزي صالح (مثال: pubg-mobile)', 'error');
      return;
    }
    if (!name.trim() || !shortDesc.trim() || !fullDesc.trim() || !developer.trim()) {
      notify('يرجى استكمال الحقول الأساسية (الاسم، المطور، الوصف)', 'error');
      return;
    }

    setSaving(true);
    try {
      // Ensure categories exist in Firestore so Security Rules exists(categoryId) passes
      if (categories.length === 0) {
        await seedDefaultCategories();
      }

      let finalApkUrl = apkUrl;
      let finalTag = releaseTag;
      let finalReleaseUrl = releaseUrl;
      let finalSize = fileSizeBytes;
      let finalSha = sha256;

      if (apkFile) {
        setApkProgress(5);
        const rel = await uploadApkToGitHubRelease({
          file: apkFile,
          slug: cleanSlug,
          version: version.trim(),
          appName: name.trim(),
          notes: releaseNotes.trim(),
          settings,
          onProgress: setApkProgress,
        });
        finalApkUrl = rel.assetUrl;
        finalTag = rel.tag;
        finalReleaseUrl = rel.releaseUrl;
        finalSize = rel.fileSizeBytes;
        finalSha = rel.sha256 || finalSha;
      }

      const payload: SaveAppInput = {
        slug: cleanSlug,
        name: name.trim(),
        shortDesc: shortDesc.trim(),
        fullDesc: fullDesc.trim(),
        features: featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        developer: developer.trim(),
        type,
        categoryId,
        iconUrl: iconUrl.trim(),
        screenshots,
        videoUrl: videoUrl.trim(),
        apkUrl: finalApkUrl.trim(),
        releaseTag: finalTag.trim(),
        releaseUrl: finalReleaseUrl.trim(),
        externalUrl: externalUrl.trim(),
        version: version.trim(),
        fileSizeBytes: finalSize,
        sha256: finalSha.trim(),
        minAndroid: minAndroid.trim(),
        releaseDate: releaseDate.trim(),
        status,
        featured,
        popular,
        editorPick,
        editorialRating,
        editorialBadge: editorialBadge.trim(),
        keywords: keywordsText
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
      };

      if (isEditing && editingApp) {
        await updateApp(editingApp.id, payload, releaseNotes.trim());
        notify('تم تحديث بيانات التطبيق بنجاح', 'success');
      } else {
        await createApp(payload);
        notify('تم نشر التطبيق في المتجر بنجاح', 'success');
      }
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'فشل حفظ التطبيق', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 negm-glass overflow-y-auto p-4 sm:p-6">
      <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#11141F] p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/8 pb-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEditing ? `تعديل: ${editingApp?.name}` : 'إضافة تطبيق أو لعبة جديدة'}
          </h2>
          <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">اسم التطبيق / اللعبة *</label>
              <input
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Slug للرابط (إنجليزي) *</label>
              <input
                required
                disabled={isEditing}
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="pubg-mobile"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] font-mono-num disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">اسم المطور *</label>
              <input
                required
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">النوع</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'game' | 'app')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
              >
                <option value="game">لعبة (Game)</option>
                <option value="app">تطبيق (App)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">التصنيف</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
              >
                {(categories.length > 0
                  ? categories
                  : [{ id: 'action-games', nameAr: 'ألعاب أكشن' }, { id: 'tools', nameAr: 'أدوات' }]
                ).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">وصف قصير *</label>
            <input
              required
              maxLength={280}
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">الوصف الكامل *</label>
            <textarea
              required
              rows={4}
              value={fullDesc}
              onChange={(e) => setFullDesc(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">المميزات (ميزة في كل سطر)</label>
            <textarea
              rows={3}
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
            />
          </div>

          {/* Icon Upload */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
            <label className="block text-xs font-bold">أيقونة التطبيق (Supabase Storage: app-icons)</label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="url"
                value={iconUrl}
                onChange={(e) => setIconUrl(e.target.value)}
                placeholder="رابط الأيقونة أو ارفع ملفاً..."
                className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] text-xs"
              />
              <label className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-blue-600/15 text-blue-500 text-xs font-semibold cursor-pointer hover:bg-blue-600/25">
                <Upload className="w-4 h-4" />
                <span>رفع أيقونة</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && void handleUploadIcon(e.target.files[0])}
                />
              </label>
            </div>
          </div>

          {/* Screenshots Upload */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">صور Screenshots ({screenshots.length}/10)</label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600/15 text-violet-400 text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>رفع صور متعددة</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => e.target.files && void handleUploadScreenshots(e.target.files)}
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="url"
                value={newShotUrl}
                onChange={(e) => setNewShotUrl(e.target.value)}
                placeholder="أو أضف رابط صورة..."
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (newShotUrl.trim()) {
                    setScreenshots((p) => [...p, newShotUrl.trim()].slice(0, 10));
                    setNewShotUrl('');
                  }
                }}
                className="px-3 rounded-lg border border-white/10 text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> إضافة
              </button>
            </div>

            {screenshots.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {screenshots.map((shot, idx) => (
                  <div key={idx} className="relative w-24 h-16 rounded-lg overflow-hidden border border-white/10">
                    <img src={shot} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setScreenshots((p) => p.filter((_, i) => i !== idx))}
                      className="absolute top-1 end-1 p-1 rounded bg-black/70 text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* APK & GitHub Release Section */}
          <div className="rounded-xl border border-blue-500/25 bg-blue-600/5 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-blue-400">
                ملف APK وإصدار GitHub Releases (الحد الأقصى 2 GiB)
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>اختيار ملف APK</span>
                <input
                  type="file"
                  accept=".apk"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && void handleSelectApk(e.target.files[0])}
                />
              </label>
            </div>

            {apkFile && (
              <div className="text-xs text-emerald-400 flex items-center justify-between">
                <span>
                  ملف محدد: {apkFile.name} ({formatBytes(apkFile.size)})
                </span>
                {apkProgress > 0 && <span className="font-mono-num">{apkProgress}%</span>}
              </div>
            )}
            {apkProgress > 0 && (
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-blue-500 transition-all" style={{ width: `${apkProgress}%` }} />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">رقم الإصدار *</label>
                <input
                  required
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Android الأدنى</label>
                <input
                  required
                  value={minAndroid}
                  onChange={(e) => setMinAndroid(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">تاريخ الإصدار</label>
                <input
                  type="date"
                  required
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] font-mono-num text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder="رابط APK المباشر (يُملأ تلقائياً عند الرفع)"
                className="h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] text-xs"
              />
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="رابط خارجي اختياري"
                className="h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] text-xs"
              />
            </div>

            {isEditing && (
              <input
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="ملاحظات التحديث للإصدار الجديد (اختياري)"
                className="w-full h-9 px-3 rounded-lg border border-white/10 bg-[#0B0D14] text-xs"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">رابط فيديو توضيحي (اختياري)</label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">الكلمات المفتاحية (مفصولة بفاصلة)</label>
              <input
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="battle royale, action, online"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] text-xs"
              />
            </div>
          </div>

          {/* Editorial & Visibility Flags */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1.5">الحالة</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14]"
              >
                <option value="published">منشور (Published)</option>
                <option value="draft">مسودة (Draft)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Admin Editorial Rating (0 - 5)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={editorialRating}
                onChange={(e) => setEditorialRating(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">شارة التقييم التحريري</label>
              <input
                value={editorialBadge}
                onChange={(e) => setEditorialBadge(e.target.value)}
                placeholder="اختيار المحرر"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0D14] text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
              <span>مميز (Featured)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={popular} onChange={(e) => setPopular(e.target.checked)} />
              <span>شائع (Popular)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={editorPick} onChange={(e) => setEditorPick(e.target.checked)} />
              <span>مختار من الإدارة (Editor Pick)</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-white/8">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || uploadingMedia}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-bold"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEditing ? 'حفظ التعديلات' : 'نشر التطبيق'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
