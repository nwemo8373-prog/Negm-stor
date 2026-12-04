import { Category, Language } from '../types/store';

export const OWNER_EMAIL = (import.meta.env.VITE_OWNER_EMAIL || 'tiknegm@gmail.com').toLowerCase();
export const OWNER_UID = (import.meta.env.VITE_OWNER_UID || '').trim();

export const MAX_APK_BYTES = 2 * 1024 * 1024 * 1024 - 1; // < 2 GiB GitHub limit
export const WORKER_SAFE_APK_BYTES = 95 * 1024 * 1024; // 95 MB Cloudflare Worker safe limit
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const DEFAULT_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  { id: 'action-games', nameAr: 'ألعاب أكشن', nameEn: 'Action Games', type: 'game', order: 1 },
  { id: 'adventure-games', nameAr: 'ألعاب مغامرات', nameEn: 'Adventure Games', type: 'game', order: 2 },
  { id: 'racing-games', nameAr: 'ألعاب سباق', nameEn: 'Racing Games', type: 'game', order: 3 },
  { id: 'sports-games', nameAr: 'ألعاب رياضية', nameEn: 'Sports Games', type: 'game', order: 4 },
  { id: 'online-games', nameAr: 'ألعاب أونلاين', nameEn: 'Online Games', type: 'game', order: 5 },
  { id: 'tools', nameAr: 'أدوات', nameEn: 'Tools & Utilities', type: 'app', order: 6 },
  { id: 'social', nameAr: 'تواصل اجتماعي', nameEn: 'Social', type: 'app', order: 7 },
  { id: 'photography', nameAr: 'تصوير', nameEn: 'Photography', type: 'app', order: 8 },
  { id: 'video-editing', nameAr: 'تحرير فيديو', nameEn: 'Video Editing', type: 'app', order: 9 },
  { id: 'productivity', nameAr: 'إنتاجية', nameEn: 'Productivity', type: 'app', order: 10 },
  { id: 'education', nameAr: 'تعليم', nameEn: 'Education', type: 'app', order: 11 },
  { id: 'personalization', nameAr: 'تخصيص الهاتف', nameEn: 'Personalization', type: 'app', order: 12 },
];

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

export function formatCount(num: number, lang: Language = 'ar'): string {
  if (!num || num < 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}${lang === 'ar' ? 'م' : 'M'}`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}${lang === 'ar' ? 'ألف' : 'K'}`;
  return String(num);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
}

export async function validateApkFile(file: File): Promise<{ valid: boolean; reason?: string; sha256?: string }> {
  if (!file.name.toLowerCase().endsWith('.apk')) {
    return { valid: false, reason: 'الملف المختار ليس بصيغة .apk صالحة.' };
  }
  if (file.size <= 0) {
    return { valid: false, reason: 'حجم ملف APK فارغ.' };
  }
  if (file.size > MAX_APK_BYTES) {
    return { valid: false, reason: 'حجم الملف يتجاوز حد GitHub Releases البالغ 2 GiB.' };
  }
  // Check PK\x03\x04 ZIP magic bytes (Android APK is a signed ZIP archive)
  const headerBuf = await file.slice(0, 4).arrayBuffer();
  const bytes = new Uint8Array(headerBuf);
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) {
    return { valid: false, reason: 'توقيع الملف غير صالح: هذا الملف ليس أرشيف APK حقيقياً.' };
  }
  // Compute SHA-256 for files <= 250 MB in browser to keep low-end phones responsive
  let sha256 = '';
  if (file.size <= 250 * 1024 * 1024 && window.crypto?.subtle) {
    const fullBuf = await file.arrayBuffer();
    const digest = await window.crypto.subtle.digest('SHA-256', fullBuf);
    sha256 = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return { valid: true, sha256 };
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const COPY = {
  ar: {
    brand: 'NEGM STORE',
    navHome: 'الرئيسية',
    navGames: 'الألعاب',
    navApps: 'التطبيقات',
    navTutorials: 'الشروحات',
    navFavorites: 'المفضلة',
    signInGoogle: 'دخول Google',
    signOut: 'تسجيل الخروج',
    ownerDashboard: 'لوحة المالك',
    searchPlaceholder: 'ابحث عن لعبة، تطبيق، مطور، أو كلمة مفتاحية...',
    heroTitle: 'منصة ألعاب وتطبيقات Android بإصدارات موثقة',
    heroSubtitle: 'اكتشف أحدث الألعاب والتطبيقات المختارة بعناية مع روابط تحميل مباشرة وفحص سلامة الملفات وتقييمات حقيقية.',
    browseGames: 'استكشف الألعاب',
    browseApps: 'تصفح التطبيقات',
    featuredApps: 'التطبيقات المميزة',
    topDownloadedGames: 'الألعاب الأكثر تحميلاً',
    latestAdditions: 'أحدث الإضافات',
    topRatedGames: 'الألعاب الأكثر تقييماً',
    recentlyUpdated: 'المحدثة حديثاً',
    byCategory: 'تصفح حسب التصنيف',
    editorPicks: 'اختيارات إدارة المتجر',
    freeGames: 'الألعاب المجانية',
    mostPopular: 'الأكثر شعبية',
    details: 'التفاصيل',
    download: 'تحميل',
    downloads: 'تحميل',
    version: 'الإصدار',
    emptyCatalogTitle: 'المتجر جاهز لاستقبال أول تطبيق',
    emptyCatalogDesc: 'لم يقم المالك بنشر تطبيقات في هذا القسم بعد. عند تسجيل دخول المالك وإضافة أول تطبيق سيظهر هنا مباشرة.',
    offlineNotice: 'أنت غير متصل بالإنترنت حالياً — يتم عرض البيانات المخزنة مؤقتاً فقط.',
    disclaimerDownload: 'تنبيه: يتم تحميل وتثبيت ملفات APK على مسؤولية المستخدم الشخصية. تحقق من التوقيع ورقم الإصدار والمصدر قبل التثبيت.',
  },
  en: {
    brand: 'NEGM STORE',
    navHome: 'Home',
    navGames: 'Games',
    navApps: 'Apps',
    navTutorials: 'Tutorials',
    navFavorites: 'Favorites',
    signInGoogle: 'Sign in with Google',
    signOut: 'Sign out',
    ownerDashboard: 'Owner Console',
    searchPlaceholder: 'Search games, apps, developers, or keywords...',
    heroTitle: 'Verified Android Games & Apps Platform',
    heroSubtitle: 'Discover curated Android games and utilities with direct release links, integrity verification, and real user ratings.',
    browseGames: 'Explore Games',
    browseApps: 'Browse Apps',
    featuredApps: 'Featured Apps',
    topDownloadedGames: 'Top Downloaded Games',
    latestAdditions: 'Latest Additions',
    topRatedGames: 'Top Rated Games',
    recentlyUpdated: 'Recently Updated',
    byCategory: 'Browse by Category',
    editorPicks: "Editor's Picks",
    freeGames: 'Free Games',
    mostPopular: 'Most Popular',
    details: 'Details',
    download: 'Download',
    downloads: 'downloads',
    version: 'Version',
    emptyCatalogTitle: 'Catalog ready for first release',
    emptyCatalogDesc: 'No published apps in this section yet. Once the store owner publishes an entry, it appears here live.',
    offlineNotice: 'You are currently offline — showing cached catalog data only.',
    disclaimerDownload: 'Notice: APK files are downloaded and installed at your own responsibility. Verify version, source, and hash before installing.',
  },
} as const;
