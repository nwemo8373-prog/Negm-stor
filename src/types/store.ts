export type AppType = 'game' | 'app';
export type PublishStatus = 'published' | 'draft';
export type Language = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';

export interface Category {
  id: string;
  nameAr: string;
  nameEn: string;
  type: 'game' | 'app' | 'both';
  imageUrl?: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppEntry {
  id: string;
  slug: string;
  name: string;
  shortDesc: string;
  fullDesc: string;
  features?: string[];
  developer: string;
  type: AppType;
  categoryId: string;
  iconUrl: string;
  coverUrl?: string;
  screenshots: string[];
  videoUrl?: string;
  apkUrl?: string;
  releaseTag?: string;
  releaseUrl?: string;
  externalUrl?: string;
  version: string;
  fileSizeBytes: number;
  sha256?: string;
  minAndroid: string;
  releaseDate: string;
  status: PublishStatus;
  featured: boolean;
  popular: boolean;
  editorPick: boolean;
  editorialRating: number;
  editorialBadge?: string;
  keywords: string[];
  downloadsCount: number;
  likesCount: number;
  ratingSum: number;
  ratingCount: number;
  star1: number;
  star2: number;
  star3: number;
  star4: number;
  star5: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppRelease {
  id: string;
  appId: string;
  version: string;
  tag: string;
  assetUrl: string;
  releaseUrl: string;
  fileSizeBytes: number;
  sha256?: string;
  notes?: string;
  status: PublishStatus;
  createdAt?: unknown;
}

export interface AppComment {
  id: string;
  appId: string;
  uid: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  ownerReply?: string;
  ownerReplyAt?: unknown;
  status: 'visible' | 'hidden';
  reported: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppRating {
  appId: string;
  uid: string;
  stars: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Tutorial {
  id: string;
  slug: string;
  title: string;
  coverImage?: string;
  images: string[];
  steps: string[];
  videoUrl?: string;
  linkedAppId?: string;
  status: PublishStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Report {
  id: string;
  targetType: 'app' | 'comment' | 'contact';
  targetId?: string;
  appSlug?: string;
  uid: string;
  senderName: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StoreSettings {
  storeName: string;
  adsensePublisherId?: string;
  adsEnabled: boolean;
  adSlotHomeBanner?: string;
  adSlotAppPage?: string;
  hiddenAdRoutes: string[];
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  workerUrl?: string;
  githubRepo?: string;
  supportEmail?: string;
  updatedAt?: unknown;
}

export interface AdminLog {
  id: string;
  adminUid: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  favorites: string[];
  followedCategories: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface LocalDownloadEntry {
  appId: string;
  slug: string;
  name: string;
  version: string;
  iconUrl: string;
  downloadedAt: string;
}
