import { Bell, BellRing, Check, Download, Share2, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../contexts/StoreContext';
import { STORE_ASSETS } from '../lib/assets';

const BANNER_DISMISSED_KEY = 'negm_install_notify_banner_dismissed';

export function PWAHeaderActions() {
  const {
    pwa,
    notifications,
    notify,
    triggerInstallCelebration,
  } = useStore();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleInstallClick = async () => {
    if (pwa.isInstallable) {
      const ok = await pwa.install();
      if (ok) {
        triggerInstallCelebration(
          'تم تثبيت NEGM STORE على جهازك',
          'أصبح المتجر الآن مثبتاً كتطبيق سريع على الشاشة الرئيسية والوصول الفوري.'
        );
        notify('تم تثبيت المتجر على الشاشة الرئيسية بنجاح', 'success');
      }
    } else {
      setShowGuideModal(true);
    }
  };

  const handleNotifyClick = async () => {
    if (notifications.permission === 'granted' && notifications.enabled) {
      notify('إشعارات التطبيقات الجديدة مفعّلة بالفعل', 'info');
      return;
    }
    const res = await notifications.enableNotifications();
    if (res === 'granted') {
      notify('تم السماح بالإشعارات — سيصلك تنبيه عند نشر أي تطبيق جديد', 'success');
    } else if (res === 'unsupported') {
      notify('المتصفح الحالي لا يدعم إشعارات الويب', 'info');
    } else {
      notify('يرجى السماح بالإشعارات من إعدادات المتصفح لتلقي تنبيهات التطبيقات الجديدة', 'error');
    }
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        {!pwa.isInstalled && (
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-500/35 bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 dark:text-blue-400 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
            title="تثبيت NEGM STORE على الشاشة الرئيسية"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تثبيت المتجر</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleNotifyClick()}
          className={`p-2 rounded-lg border transition-colors relative ${
            notifications.enabled
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
              : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6'
          }`}
          title={
            notifications.enabled
              ? 'إشعارات نشر التطبيقات مفعّلة'
              : 'تفعيل إشعارات التطبيقات الجديدة'
          }
          aria-label="إشعارات التطبيقات الجديدة"
        >
          {notifications.enabled ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
          {!notifications.enabled && (
            <span className="absolute top-1 end-1 w-2 h-2 rounded-full bg-blue-500" />
          )}
        </button>
      </div>

      {showGuideModal && (
        <InstallInstructionsModal
          isIOS={pwa.isIOS}
          onClose={() => setShowGuideModal(false)}
          onCelebrate={() => {
            setShowGuideModal(false);
            triggerInstallCelebration(
              'NEGM STORE جاهز على شاشتك',
              'اتبع خطوات الإضافة من قائمة المتصفح لتشغيل المتجر من الشاشة الرئيسية مباشرة.'
            );
          }}
        />
      )}
    </>
  );
}

export function InstallAndNotifyBanner() {
  const { pwa, notifications, notify, triggerInstallCelebration } = useStore();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuide, setShowGuide] = useState(false);

  const shouldHide = dismissed || (pwa.isInstalled && notifications.enabled);
  if (shouldHide) {
    return showGuide ? (
      <InstallInstructionsModal
        isIOS={pwa.isIOS}
        onClose={() => setShowGuide(false)}
        onCelebrate={() => setShowGuide(false)}
      />
    ) : null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(BANNER_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (pwa.isInstallable) {
      const ok = await pwa.install();
      if (ok) {
        triggerInstallCelebration(
          'تم تثبيت NEGM STORE على الشاشة الرئيسية',
          'افتح المتجر مباشرة من أيقونته على خلفية جهازك بسرعة كاملة.'
        );
        notify('تم تثبيت التطبيق على الشاشة الرئيسية بنجاح', 'success');
      }
    } else {
      setShowGuide(true);
    }
  };

  const handleEnableNotify = async () => {
    const res = await notifications.enableNotifications();
    if (res === 'granted') {
      notify('تم السماح بالإشعارات بنجاح — سيصلك إشعار عند نشر كل تطبيق جديد', 'success');
    } else if (res === 'unsupported') {
      notify('متصفحك الحالي لا يدعم الإشعارات', 'info');
    } else {
      notify('تم رفض الإشعارات — يمكنك تفعيلها لاحقاً من إعدادات المتصفح', 'error');
    }
  };

  return (
    <>
      <aside className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-5 sm:max-w-md z-40 rounded-2xl border border-blue-500/35 bg-white/95 dark:bg-[#0D101B]/95 negm-glass shadow-[0_14px_45px_rgba(0,0,0,0.55)] p-4">
        <div className="flex items-start gap-3.5">
          <img
            src={STORE_ASSETS.storeEmblem}
            alt="NEGM STORE"
            className="w-12 h-12 rounded-xl object-cover border border-blue-500/30 shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                ثبّت NEGM STORE وفعّل الإشعارات
              </h3>
              <button
                type="button"
                onClick={handleDismiss}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/10 shrink-0"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              أضف المتجر إلى شاشتك الرئيسية كتطبيق مستقل واسمح بالإشعارات لتصلك الألعاب والتطبيقات الجديدة فور نشرها.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {!pwa.isInstalled && (
                <button
                  type="button"
                  onClick={() => void handleInstall()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-bold shadow-md transition-all"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>تثبيت على الشاشة الرئيسية</span>
                </button>
              )}

              {!notifications.enabled ? (
                <button
                  type="button"
                  onClick={() => void handleEnableNotify()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-500/35 bg-blue-600/10 hover:bg-blue-600/20 text-blue-600 dark:text-blue-400 text-xs font-bold transition-colors"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>السماح بالإشعارات</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500 px-2 py-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>الإشعارات مفعّلة</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </aside>

      {showGuide && (
        <InstallInstructionsModal
          isIOS={pwa.isIOS}
          onClose={() => setShowGuide(false)}
          onCelebrate={() => {
            setShowGuide(false);
            triggerInstallCelebration(
              'NEGM STORE على شاشتك الرئيسية',
              'اتبع خطوات الإضافة من المتصفح للوصول السريع مثل التطبيقات المثبتة.'
            );
          }}
        />
      )}
    </>
  );
}

function InstallInstructionsModal({
  isIOS,
  onClose,
  onCelebrate,
}: {
  isIOS: boolean;
  onClose: () => void;
  onCelebrate: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 negm-glass p-4">
      <div className="w-full max-w-md rounded-2xl border border-blue-500/30 bg-white dark:bg-[#0E111D] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={STORE_ASSETS.storeEmblem}
              alt="NEGM STORE"
              className="w-10 h-10 rounded-xl object-cover"
            />
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                تثبيت NEGM STORE على الخلفية
              </h3>
              <p className="text-xs text-slate-500">يعمل كتطبيق مستقل بملء الشاشة</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal ps-5">
            <li>
              اضغط على زر <strong>المشاركة <Share2 className="w-3.5 h-3.5 inline text-blue-500" /></strong> في شريط Safari.
            </li>
            <li>
              مرر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
            </li>
            <li>اضغط <strong>إضافة (Add)</strong> لتظهر أيقونة NEGM STORE على خلفية جهازك.</li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 list-decimal ps-5">
            <li>افتح قائمة المتصفح (⋮ أو أيقونة التثبيت في شريط العنوان).</li>
            <li>
              اختر <strong>تثبيت التطبيق (Install app)</strong> أو <strong>الإضافة إلى الشاشة الرئيسية</strong>.
            </li>
            <li>أكّد التثبيت ليتم تشغيل NEGM STORE مباشرة من خلفية الهاتف أو سطح المكتب.</li>
          </ol>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCelebrate}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
          >
            فهمت، لنبدأ
          </button>
        </div>
      </div>
    </div>
  );
}
