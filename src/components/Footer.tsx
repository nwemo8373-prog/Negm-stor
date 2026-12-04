import { Globe, Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../contexts/StoreContext';

export function Footer() {
  const { lang, setLang, theme, toggleTheme, settings } = useStore();

  return (
    <footer className="mt-16 border-t border-slate-200 dark:border-white/8 bg-white dark:bg-[#08090F]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {settings.storeName || 'NEGM STORE'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
              {lang === 'ar'
                ? 'منصة متخصصة في عرض وتحميل ألعاب وتطبيقات Android بإصدارات موثقة وتقييمات حقيقية من المستخدمين.'
                : 'Dedicated platform for discovering and downloading verified Android games and apps with authentic user reviews.'}
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6 transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/6 transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? (lang === 'ar' ? 'الوضع الفاتح' : 'Light') : (lang === 'ar' ? 'الوضع الداكن' : 'Dark')}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-bold text-slate-900 dark:text-white mb-3">
              {lang === 'ar' ? 'الأقسام' : 'Sections'}
            </h3>
            <ul className="space-y-2 text-slate-600 dark:text-slate-400">
              <li><Link to="/browse?type=game" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'الألعاب' : 'Games'}</Link></li>
              <li><Link to="/browse?type=app" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'التطبيقات' : 'Apps'}</Link></li>
              <li><Link to="/tutorials" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'الشروحات' : 'Tutorials'}</Link></li>
              <li><Link to="/favorites" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'المفضلة والتنزيلات' : 'Favorites & Downloads'}</Link></li>
              <li><Link to="/faq" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'الأسئلة الشائعة' : 'FAQ'}</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-bold text-slate-900 dark:text-white mb-3">
              {lang === 'ar' ? 'السياسات والدعم' : 'Legal & Support'}
            </h3>
            <ul className="space-y-2 text-slate-600 dark:text-slate-400">
              <li><Link to="/about" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'من نحن' : 'About Us'}</Link></li>
              <li><Link to="/contact" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'اتصل بنا' : 'Contact Us'}</Link></li>
              <li><Link to="/report" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'الإبلاغ عن تطبيق' : 'Report App'}</Link></li>
              <li><Link to="/privacy" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</Link></li>
              <li><Link to="/terms" className="hover:text-blue-500 transition-colors">{lang === 'ar' ? 'شروط الاستخدام' : 'Terms of Service'}</Link></li>
              <li><Link to="/dmca" className="hover:text-blue-500 transition-colors">DMCA / Copyright</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-white/6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-500">
          <p>© {new Date().getFullYear()} NEGM STORE. {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <p>{lang === 'ar' ? 'متوافق مع أجهزة Android · يعمل عبر GitHub Pages' : 'Android APK Store · Hosted on GitHub Pages'}</p>
        </div>
      </div>
    </footer>
  );
}
