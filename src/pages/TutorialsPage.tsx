import { BookOpen, ChevronLeft, PlayCircle } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { STORE_ASSETS } from '../lib/assets';
import { isSafeHttpUrl } from '../lib/constants';

export function TutorialsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { tutorials, apps } = useStore();

  const publishedTutorials = useMemo(
    () => tutorials.filter((t) => t.status === 'published'),
    [tutorials]
  );

  if (slug) {
    const tut = tutorials.find((t) => t.slug === slug || t.id === slug);
    if (!tut) {
      return (
        <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">الشرح غير موجود</h1>
          <Link to="/tutorials" className="text-blue-500 hover:underline text-sm">
            العودة إلى قائمة الشروحات
          </Link>
        </div>
      );
    }

    const linkedApp = apps.find((a) => a.id === tut.linkedAppId || a.slug === tut.linkedAppId);

    return (
      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <Link
          to="/tutorials"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-500 hover:underline"
        >
          <span>كل الشروحات</span>
          <ChevronLeft className="w-4 h-4" />
        </Link>

        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F]">
          <img
            src={tut.coverImage || STORE_ASSETS.tutorialCover}
            alt={tut.title}
            referrerPolicy="no-referrer"
            className="w-full h-64 sm:h-80 object-cover"
          />
          <div className="p-6 sm:p-8 space-y-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {tut.title}
            </h1>

            {linkedApp && (
              <Link
                to={`/app/${linkedApp.slug}`}
                className="flex items-center justify-between p-4 rounded-xl border border-blue-500/25 bg-blue-600/10 hover:bg-blue-600/15 transition-colors"
              >
                <div>
                  <p className="text-xs text-blue-400 font-semibold">التطبيق المرتبط بالشرح</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {linkedApp.name} (v{linkedApp.version})
                  </p>
                </div>
                <span className="text-xs font-bold text-blue-500">صفحة التطبيق</span>
              </Link>
            )}

            {isSafeHttpUrl(tut.videoUrl) && (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-black">
                {tut.videoUrl!.includes('youtube.com') || tut.videoUrl!.includes('youtu.be') ? (
                  <iframe
                    src={tut.videoUrl!
                      .replace('watch?v=', 'embed/')
                      .replace('youtu.be/', 'www.youtube.com/embed/')}
                    title={tut.title}
                    className="w-full h-72"
                    allowFullScreen
                  />
                ) : (
                  <video src={tut.videoUrl} controls className="w-full h-72" />
                )}
              </div>
            )}

            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">خطوات الاستخدام</h2>
              <ol className="space-y-3">
                {tut.steps.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-white/8 bg-slate-50 dark:bg-[#0B0D14]"
                  >
                    <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {i + 1}
                    </span>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-0.5">
                      {step}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {tut.images.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                {tut.images.map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt={`${tut.title} ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="rounded-xl border border-slate-200 dark:border-white/10 w-full h-56 object-cover"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-blue-500" />
            <span>الشروحات والأدلة التعليمية</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            شروحات التثبيت والاستخدام الموثقة من إدارة NEGM STORE
          </p>
        </div>
      </div>

      {publishedTutorials.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-12 text-center space-y-3">
          <PlayCircle className="w-8 h-8 text-blue-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            لا توجد شروحات منشورة بعد
          </h2>
          <p className="text-sm text-slate-500">
            يمكن لمالك المتجر نشر شروحات مصورة وفيديو وربطها مباشرة بالتطبيقات من لوحة الإدارة.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {publishedTutorials.map((tut) => (
            <Link
              key={tut.id}
              to={`/tutorials/${tut.slug}`}
              className="group rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] hover:border-blue-500/40 transition-colors"
            >
              <img
                src={tut.coverImage || STORE_ASSETS.tutorialCover}
                alt={tut.title}
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="p-4 space-y-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-blue-500 transition-colors">
                  {tut.title}
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  {tut.steps.length} خطوات
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
