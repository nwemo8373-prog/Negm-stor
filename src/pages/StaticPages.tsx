import { HelpCircle, Mail, Shield, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';
import { submitReportOrContact } from '../services/storeService';

export function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-8 space-y-4">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-blue-500" />
          <span>عن منصة NEGM STORE</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          NEGM STORE هي منصة متخصصة في استعراض وتحميل ألعاب وتطبيقات Android بإصدارات موثقة، مع فحص التوقيع الرقمي للملفات (SHA-256) وفصل واضح بين تقييمات المستخدمين الحقيقية والتقييم التحريري لإدارة المتجر.
        </p>
      </div>
    </div>
  );
}

export function ContactOrReportPage({ mode }: { mode: 'contact' | 'report' }) {
  const [searchParams] = useSearchParams();
  const { user, signInWithGoogle, notify } = useStore();
  const appSlug = searchParams.get('app') || '';

  const [senderName, setSenderName] = useState(user?.displayName || '');
  const [reason, setReason] = useState(mode === 'report' ? 'مشكلة في ملف APK أو رابط معطل' : '');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      void signInWithGoogle();
      return;
    }
    setSubmitting(true);
    try {
      await submitReportOrContact({
        targetType: mode === 'report' ? 'app' : 'contact',
        appSlug,
        senderName: senderName.trim() || user.displayName || 'User',
        reason: reason.trim(),
        details: details.trim(),
      });
      setDetails('');
      notify(mode === 'report' ? 'تم استلام بلاغك لمراجعته' : 'تم إرسال رسالتك لإدارة المتجر', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعذر الإرسال', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-8 space-y-6">
        <div className="flex items-center gap-2.5">
          <Mail className="w-6 h-6 text-blue-500" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'report' ? 'الإبلاغ عن تطبيق أو مشكلة' : 'اتصل بإدارة NEGM STORE'}
          </h1>
        </div>
        {appSlug && (
          <p className="text-xs text-blue-400 font-mono-num">التطبيق المحدد: {appSlug}</p>
        )}

        {!user ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0D14] flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">يرجى تسجيل الدخول بحساب Google لإرسال الطلب.</span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
            >
              دخول Google
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-sm">
            <input
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="الاسم"
              className="w-full h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14]"
            />
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={mode === 'report' ? 'سبب البلاغ' : 'الموضوع'}
              className="w-full h-10 px-3 rounded-xl border border-white/10 bg-[#0B0D14]"
            />
            <textarea
              required
              rows={5}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="اكتب التفاصيل كاملة..."
              className="w-full p-3 rounded-xl border border-white/10 bg-[#0B0D14]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              {submitting ? 'جارٍ الإرسال...' : 'إرسال'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function LegalPage({ type }: { type: 'privacy' | 'terms' | 'dmca' }) {
  const titles = {
    privacy: 'سياسة الخصوصية — Privacy Policy',
    terms: 'شروط الاستخدام — Terms of Service',
    dmca: 'سياسة حقوق الملكية — DMCA / Copyright Policy',
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-8 space-y-5">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-500" />
          <span>{titles[type]}</span>
        </h1>
        {type === 'privacy' && (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            يحترم NEGM STORE خصوصية المستخدمين. عند تسجيل الدخول عبر Google يتم تخزين الاسم والصورة العامة فقط لعرض التعليقات والمفضلة، بينما يُحفظ البريد الإلكتروني في مسار معزول لا يطلع عليه إلا صاحب الحساب وإدارة المتجر.
          </p>
        )}
        {type === 'terms' && (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            جميع ملفات APK يتم تحميلها وتثبيتها على مسؤولية المستخدم الشخصية. يُحظر استخدام المنصة في إرسال تعليقات مسيئة أو محاولات التلاعب بالتقييمات أو التحميلات.
          </p>
        )}
        {type === 'dmca' && (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            يلتزم NEGM STORE باحترام حقوق الملكية الفكرية. لأي طلبات إزالة DMCA أو مراجعة حقوق النشر، يرجى التواصل عبر صفحة الإبلاغ أو الاتصال بنا مع إرفاق رابط التطبيق وإثبات الملكية ليتم التعامل معه فوراً.
          </p>
        )}
      </div>
    </div>
  );
}

export function FaqPage() {
  const items = [
    {
      q: 'هل التحميل من NEGM STORE مجاني؟',
      a: 'نعم، تصفح وتحميل التطبيقات والألعاب المتاحة على المتجر مجاني بالكامل.',
    },
    {
      q: 'كيف أتأكد من سلامة ملف APK؟',
      a: 'تعرض نافذة التحميل رقم الإصدار، الحجم الفعلي للملف، مصدر الإصدار (GitHub Releases)، وبصمة SHA-256 عند توفرها.',
    },
    {
      q: 'لماذا يطلب المتجر تسجيل دخول Google للتقييم والتعليق؟',
      a: 'لمنع التقييمات الوهمية والتعليقات العشوائية، وضمان أن لكل مستخدم تقييماً واحداً حقيقياً قابلاً للتعديل.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-4">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
        <HelpCircle className="w-6 h-6 text-blue-500" />
        <span>الأسئلة الشائعة (FAQ)</span>
      </h1>
      <div className="space-y-3">
        {items.map((item) => (
          <div
            key={item.q}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141F] p-5 space-y-2"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{item.q}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <p className="text-5xl font-extrabold font-mono-num text-blue-500">404</p>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">الصفحة غير موجودة</h1>
      <p className="text-sm text-slate-500">
        الرابط المطلوب غير متاح أو تم نقله.
      </p>
      <Link
        to="/"
        className="inline-block px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold"
      >
        العودة إلى الرئيسية
      </Link>
    </div>
  );
}
