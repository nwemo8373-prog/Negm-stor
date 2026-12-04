import { Check, Copy, ExternalLink, Share2, Sparkles, Star, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../contexts/StoreContext';
import { STORE_ASSETS } from '../lib/assets';
import { formatCount } from '../lib/constants';
import type { AppEntry } from '../types/store';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  app?: AppEntry | null;
}

export function getSiteRootUrl(): string {
  if (typeof window === 'undefined') return 'https://nwemo8373-prog.github.io/Negm-stor/';
  const base = import.meta.env.BASE_URL || '/';
  if (base.startsWith('/')) {
    return new URL(base, window.location.origin).toString();
  }
  return new URL('./', window.location.href.split('#')[0]).toString();
}

export function buildPublicShareUrl(app?: AppEntry | null): string {
  const baseUrl = getSiteRootUrl();
  if (!app) return baseUrl;
  return `${baseUrl}share/${encodeURIComponent(app.slug)}/`;
}

export function ShareModal({ open, onClose, app }: ShareModalProps) {
  const { lang, notify } = useStore();
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isApp = Boolean(app);
  const shareUrl = buildPublicShareUrl(app);
  const directAppUrl = app
    ? `${getSiteRootUrl()}#/app/${encodeURIComponent(app.slug)}`
    : shareUrl;

  const title = app ? `${app.name} (v${app.version}) — NEGM STORE` : 'NEGM STORE — متجر الألعاب وتطبيقات Android';
  const description = app
    ? `${app.shortDesc} · المطور: ${app.developer} · Android ${app.minAndroid}+`
    : 'اكتشف وحمّل أحدث ألعاب وتطبيقات Android الموثقة على NEGM STORE بروابط مباشرة وتقييمات حقيقية.';
  const previewImage = app?.iconUrl || STORE_ASSETS.storeEmblem;
  const screenshotPreview = app?.screenshots?.[0] || STORE_ASSETS.heroBanner;

  const shareMessage = app
    ? `🔥 ${app.name} (v${app.version}) متاح الآن للتحميل على NEGM STORE!\n${app.shortDesc}\nالتحميل المباشر:`
    : `🚀 استكشف NEGM STORE — أقوى متجر لألعاب وتطبيقات Android الموثقة بروابط مباشرة:`;

  const avgRating =
    app && app.ratingCount > 0
      ? (app.ratingSum / app.ratingCount).toFixed(1)
      : app?.editorialRating
        ? app.editorialRating.toFixed(1)
        : '4.9';

  const handleCopy = async (textToCopy: string) => {
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    notify('تم نسخ رابط المشاركة الذكي بنجاح', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      const shareData: ShareData = {
        title,
        text: `${shareMessage}\n`,
        url: shareUrl,
      };
      if (previewImage && 'canShare' in navigator) {
        try {
          const resp = await fetch(previewImage);
          if (resp.ok) {
            const blob = await resp.blob();
            const ext = blob.type.includes('png') ? 'png' : 'jpg';
            const file = new File([blob], `${app ? app.slug : 'negm-store'}.${ext}`, {
              type: blob.type || 'image/jpeg',
            });
            if (navigator.canShare({ files: [file] })) {
              shareData.files = [file];
            }
          }
        } catch {
          // share link + text even if CORS prevents fetching remote icon bytes
        }
      }
      await navigator.share(shareData);
    } catch {
      // user cancelled
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 negm-glass p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-blue-500/30 bg-white dark:bg-[#0D101B] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              {isApp ? `مشاركة ${app?.name}` : 'مشاركة متجر NEGM STORE'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Rich Social Card Preview */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-blue-500 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>معاينة بطاقة الرابط عند المشاركة على WhatsApp وTelegram</span>
            </p>

            <div className="rounded-2xl border border-slate-200 dark:border-white/12 bg-slate-50 dark:bg-[#070910] overflow-hidden shadow-inner">
              <div className="relative h-32 w-full overflow-hidden bg-slate-900">
                <img
                  src={screenshotPreview}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070910] via-[#070910]/45 to-transparent" />
                <span className="absolute top-2.5 start-3 px-2 py-0.5 rounded-md bg-black/70 border border-white/15 text-[10px] font-bold text-blue-300">
                  NEGM STORE
                </span>
              </div>

              <div className="p-4 -mt-8 relative flex items-start gap-3.5">
                <img
                  src={previewImage}
                  alt={app?.name || 'NEGM STORE'}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-blue-500/45 bg-[#0D101B] shadow-lg shrink-0"
                />
                <div className="min-w-0 flex-1 pt-2">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-1 leading-relaxed">
                    {description}
                  </p>
                  {app && (
                    <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500 tabular-nums">
                      <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                        <Star className="w-3 h-3 fill-amber-400" />
                        {avgRating}
                      </span>
                      <span>{formatCount(app.downloadsCount, lang)} تحميل</span>
                      <span className="font-mono-num">v{app.version}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Copyable Smart Link */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-[#070910] p-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              dir="ltr"
              className="flex-1 bg-transparent px-2 text-xs font-mono-num text-slate-700 dark:text-slate-300 focus:outline-none truncate"
            />
            <button
              type="button"
              onClick={() => void handleCopy(shareUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
            </button>
          </div>

          {/* Share Platforms Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-bold">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${shareMessage}\n${shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-600/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600/25 transition-colors"
            >
              <span>WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareMessage)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-sky-600/15 border border-sky-500/35 text-sky-600 dark:text-sky-400 hover:bg-sky-600/25 transition-colors"
            >
              <span>Telegram</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-600/15 border border-blue-500/35 text-blue-600 dark:text-blue-400 hover:bg-blue-600/25 transition-colors"
            >
              <span>Facebook</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMessage)}&url=${encodeURIComponent(shareUrl)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-500/15 border border-slate-500/35 text-slate-700 dark:text-slate-200 hover:bg-slate-500/25 transition-colors"
            >
              <span>X / Twitter</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            {isApp && (
              <button
                type="button"
                onClick={() => void handleCopy(directAppUrl)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:bg-white/10"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>الرابط المباشر</span>
              </button>
            )}
            {typeof navigator.share === 'function' && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white hover:from-blue-500 hover:to-violet-500 col-span-2 sm:col-span-1"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>مشاركة النظام</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
