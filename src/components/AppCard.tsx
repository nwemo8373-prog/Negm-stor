import { Download, Gamepad2, Smartphone, Star } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { formatBytes, formatCount } from '../lib/constants';
import type { AppEntry } from '../types/store';

export function AppCard({
  app,
  onDownload,
}: {
  app: AppEntry;
  onDownload?: (app: AppEntry) => void;
}) {
  const navigate = useNavigate();
  const { categories, lang, t } = useStore();
  const [imgFailed, setImgFailed] = useState(false);

  const category = categories.find((c) => c.id === app.categoryId);
  const categoryName = category
    ? lang === 'ar'
      ? category.nameAr
      : category.nameEn
    : app.categoryId;

  const avgRating =
    app.ratingCount > 0 ? (app.ratingSum / app.ratingCount).toFixed(1) : app.editorialRating.toFixed(1);

  return (
    <article
      onClick={() => navigate(`/app/${app.slug}`)}
      className="group cursor-pointer rounded-xl border border-slate-200 dark:border-white/8 bg-white dark:bg-[#11141F] hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all duration-200 hover:-translate-y-0.5 p-4 flex flex-col justify-between gap-4"
    >
      <div className="flex items-start gap-3.5">
        <div className="w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-gradient-to-br from-blue-600/20 to-violet-600/20 shrink-0 flex items-center justify-center">
          {app.iconUrl && !imgFailed ? (
            <img
              src={app.iconUrl}
              alt={app.name}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : app.type === 'game' ? (
            <Gamepad2 className="w-7 h-7 text-blue-400" />
          ) : (
            <Smartphone className="w-7 h-7 text-violet-400" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-500 transition-colors">
              {app.name}
            </h3>
            {app.status === 'draft' && (
              <span className="text-[11px] font-medium text-amber-500 shrink-0">مسودة</span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {categoryName} · v<span className="font-mono-num">{app.version}</span>
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-2 leading-relaxed">
            {app.shortDesc}
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 dark:border-white/6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            {avgRating}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatCount(app.downloadsCount, lang)} {t.downloads}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{formatBytes(app.fileSizeBytes)}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/app/${app.slug}`);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6 transition-colors whitespace-nowrap"
          >
            {t.details}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onDownload) onDownload(app);
              else navigate(`/app/${app.slug}`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.download}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
