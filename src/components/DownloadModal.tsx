import { AlertTriangle, CheckCircle2, Download, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../contexts/StoreContext';
import { formatBytes, isSafeHttpUrl } from '../lib/constants';
import { recordVerifiedDownload } from '../services/storeService';
import type { AppEntry } from '../types/store';

export function DownloadModal({
  app,
  onClose,
}: {
  app: AppEntry | null;
  onClose: () => void;
}) {
  const { user, notify, t, addLocalDownload, triggerInstallCelebration } = useStore();
  const [downloading, setDownloading] = useState(false);

  if (!app) return null;

  const targetUrl = isSafeHttpUrl(app.apkUrl)
    ? app.apkUrl!
    : isSafeHttpUrl(app.externalUrl)
      ? app.externalUrl!
      : '';

  const handleStartDownload = async () => {
    if (!targetUrl) {
      notify('عذراً، رابط التحميل غير متوفر أو غير صالح حالياً.', 'error');
      return;
    }
    setDownloading(true);
    try {
      if (user) {
        await recordVerifiedDownload(app, user.uid);
      }
      addLocalDownload(app);

      const link = document.createElement('a');
      link.href = targetUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = `${app.slug}-v${app.version}.apk`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      triggerInstallCelebration(
        `جاري تحميل وتجهيز ${app.name}`,
        `الإصدار v${app.version} · افتح ملف APK بعد انتهاء التحميل لتثبيته على جهاز Android.`,
        app.iconUrl
      );
      notify(`بدأ تحميل ${app.name} (v${app.version})`, 'success');
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر تسجيل التحميل', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 negm-glass flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#11141F] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              تأكيد تحميل {app.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {app.developer} · الإصدار <span className="font-mono-num">{app.version}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#0B0D14] p-4 space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">حجم الملف</span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
              {formatBytes(app.fileSizeBytes)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">نظام Android الأدنى</span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
              Android {app.minAndroid}+
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">المصدر</span>
            <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              {app.releaseUrl ? 'GitHub Releases' : 'رابط مباشر موثق'}
            </span>
          </div>
          {app.sha256 && (
            <div className="pt-2 border-t border-slate-200 dark:border-white/8">
              <span className="text-slate-500 block mb-1">SHA-256</span>
              <code className="block font-mono-num text-[11px] text-slate-600 dark:text-slate-300 break-all">
                {app.sha256}
              </code>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2.5 leading-relaxed">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.disclaimerDownload}</span>
        </div>

        {!targetUrl ? (
          <div className="text-xs text-rose-500 text-center py-2">
            رابط الملف غير متوفر حالياً لهذا الإصدار.
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleStartDownload()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'جارٍ التجهيز...' : 'بدء التنزيل الآن'}</span>
            </button>
            {isSafeHttpUrl(app.releaseUrl) && (
              <a
                href={app.releaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6"
                title="فتح صفحة الإصدار على GitHub"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        )}

        {!user && (
          <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
            سجّل دخولك لحفظ التنزيل في حسابك واحتساب التحميل الموثق.
          </p>
        )}
      </div>
    </div>
  );
}
