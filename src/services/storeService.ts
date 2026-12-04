import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_CATEGORIES } from '../lib/constants';
import type {
  AdminLog,
  AppComment,
  AppEntry,
  AppRating,
  AppRelease,
  Category,
  Report,
  StoreSettings,
  Tutorial,
  UserProfile,
} from '../types/store';

function cleanStr(val: string | undefined, max: number): string {
  return (val || '').trim().slice(0, max);
}

function cleanUrl(val: string | undefined, max = 1500): string {
  const trimmed = (val || '').trim().slice(0, max);
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  return '';
}

export async function logAdminAction(
  action: string,
  targetType: string,
  targetId: string,
  summary: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `adminLogs/${logId}`;
  try {
    await setDoc(doc(db, 'adminLogs', logId), {
      adminUid: uid,
      action: cleanStr(action, 80),
      targetType: cleanStr(targetType, 40),
      targetId: cleanStr(targetId, 120),
      summary: cleanStr(summary, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function checkIsAdmin(uid: string, email?: string | null, emailVerified?: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email && email.toLowerCase() === 'tiknegm@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function syncUserProfileOnLogin(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const profileRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');
  try {
    const snap = await getDoc(profileRef);
    const displayName = cleanStr(user.displayName || user.email?.split('@')[0] || 'User', 100);
    const photoURL = cleanUrl(user.photoURL || '', 1000);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        photoURL,
        favorites: [],
        followedCategories: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }
    if (user.email) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: cleanStr(user.email, 200),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  cb: (profile: UserProfile | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      cb(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
  );
}

export async function toggleFavoriteApp(uid: string, appId: string, currentFavorites: string[]): Promise<string[]> {
  const exists = currentFavorites.includes(appId);
  const next = exists
    ? currentFavorites.filter((id) => id !== appId)
    : [appId, ...currentFavorites].slice(0, 100);
  try {
    await updateDoc(doc(db, 'users', uid), {
      favorites: next,
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function toggleFollowCategory(
  uid: string,
  categoryId: string,
  currentFollowed: string[]
): Promise<string[]> {
  const exists = currentFollowed.includes(categoryId);
  const next = exists
    ? currentFollowed.filter((id) => id !== categoryId)
    : [categoryId, ...currentFollowed].slice(0, 30);
  try {
    await updateDoc(doc(db, 'users', uid), {
      followedCategories: next,
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeCategories(cb: (cats: Category[]) => void): Unsubscribe {
  const q = query(collection(db, 'categories'), orderBy('order', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ ...(d.data() as Category), id: d.id }));
      cb(items);
    },
    (err) => {
      console.warn('Categories listener fallback:', err.message);
      cb([]);
    }
  );
}

export async function seedDefaultCategories(): Promise<void> {
  try {
    for (const cat of DEFAULT_CATEGORIES) {
      const ref = doc(db, 'categories', cat.id);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...cat,
          imageUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await logAdminAction('SEED_CATEGORIES', 'category', 'all', 'تهيئة التصنيفات الافتراضية للمتجر');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'categories');
  }
}

export async function saveCategory(
  cat: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const ref = doc(db, 'categories', cat.id);
  try {
    if (isNew) {
      await setDoc(ref, {
        id: cat.id,
        nameAr: cleanStr(cat.nameAr, 80),
        nameEn: cleanStr(cat.nameEn, 80),
        type: cat.type,
        imageUrl: cleanUrl(cat.imageUrl),
        order: Number(cat.order) || 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('CREATE_CATEGORY', 'category', cat.id, `إضافة تصنيف: ${cat.nameAr}`);
    } else {
      await updateDoc(ref, {
        nameAr: cleanStr(cat.nameAr, 80),
        nameEn: cleanStr(cat.nameEn, 80),
        type: cat.type,
        imageUrl: cleanUrl(cat.imageUrl),
        order: Number(cat.order) || 1,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('UPDATE_CATEGORY', 'category', cat.id, `تعديل تصنيف: ${cat.nameAr}`);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    await logAdminAction('DELETE_CATEGORY', 'category', categoryId, `حذف التصنيف: ${categoryId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export function subscribeApps(isOwner: boolean, cb: (apps: AppEntry[]) => void): Unsubscribe {
  const q = isOwner
    ? query(collection(db, 'apps'), orderBy('updatedAt', 'desc'))
    : query(collection(db, 'apps'), where('status', '==', 'published'));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Omit<AppEntry, 'id'>), id: d.id }));
      cb(list);
    },
    (err) => {
      console.warn('Apps listener fallback:', err.message);
      cb([]);
    }
  );
}

export interface SaveAppInput {
  slug: string;
  name: string;
  shortDesc: string;
  fullDesc: string;
  features: string[];
  developer: string;
  type: 'game' | 'app';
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
  status: 'published' | 'draft';
  featured: boolean;
  popular: boolean;
  editorPick: boolean;
  editorialRating: number;
  editorialBadge?: string;
  keywords: string[];
}

export async function createApp(input: SaveAppInput): Promise<string> {
  const appId = input.slug;
  const ref = doc(db, 'apps', appId);
  try {
    const payload = {
      slug: cleanStr(input.slug, 100),
      name: cleanStr(input.name, 120),
      shortDesc: cleanStr(input.shortDesc, 280),
      fullDesc: cleanStr(input.fullDesc, 10000),
      features: input.features.map((f) => cleanStr(f, 200)).filter(Boolean).slice(0, 20),
      developer: cleanStr(input.developer, 120),
      type: input.type,
      categoryId: cleanStr(input.categoryId, 80),
      iconUrl: cleanUrl(input.iconUrl),
      coverUrl: cleanUrl(input.coverUrl),
      screenshots: input.screenshots.map((s) => cleanUrl(s)).filter(Boolean).slice(0, 10),
      videoUrl: cleanUrl(input.videoUrl),
      apkUrl: cleanUrl(input.apkUrl),
      releaseTag: cleanStr(input.releaseTag, 120),
      releaseUrl: cleanUrl(input.releaseUrl),
      externalUrl: cleanUrl(input.externalUrl),
      version: cleanStr(input.version, 40),
      fileSizeBytes: Math.max(0, Number(input.fileSizeBytes) || 0),
      sha256: cleanStr(input.sha256, 128),
      minAndroid: cleanStr(input.minAndroid, 30),
      releaseDate: cleanStr(input.releaseDate, 40),
      status: input.status,
      featured: Boolean(input.featured),
      popular: Boolean(input.popular),
      editorPick: Boolean(input.editorPick),
      editorialRating: Math.min(5, Math.max(0, Number(input.editorialRating) || 0)),
      editorialBadge: cleanStr(input.editorialBadge, 60),
      keywords: input.keywords.map((k) => cleanStr(k, 50)).filter(Boolean).slice(0, 15),
      downloadsCount: 0,
      likesCount: 0,
      ratingSum: 0,
      ratingCount: 0,
      star1: 0,
      star2: 0,
      star3: 0,
      star4: 0,
      star5: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);

    if (payload.apkUrl && payload.releaseTag) {
      const relId = `rel_${Date.now()}`;
      await setDoc(doc(db, 'apps', appId, 'releases', relId), {
        appId,
        version: payload.version,
        tag: payload.releaseTag,
        assetUrl: payload.apkUrl,
        releaseUrl: payload.releaseUrl || payload.apkUrl,
        fileSizeBytes: payload.fileSizeBytes,
        sha256: payload.sha256,
        notes: `الإصدار الأولي v${payload.version}`,
        status: payload.status,
        createdAt: serverTimestamp(),
      });
    }

    await logAdminAction('CREATE_APP', 'app', appId, `إضافة ${payload.type === 'game' ? 'لعبة' : 'تطبيق'}: ${payload.name} v${payload.version}`);
    return appId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `apps/${appId}`);
  }
}

export async function updateApp(
  appId: string,
  input: SaveAppInput,
  releaseNote?: string
): Promise<void> {
  const ref = doc(db, 'apps', appId);
  try {
    const existingSnap = await getDoc(ref);
    const prevVersion = existingSnap.exists() ? (existingSnap.data() as AppEntry).version : '';

    const payload = {
      slug: cleanStr(input.slug, 100),
      name: cleanStr(input.name, 120),
      shortDesc: cleanStr(input.shortDesc, 280),
      fullDesc: cleanStr(input.fullDesc, 10000),
      features: input.features.map((f) => cleanStr(f, 200)).filter(Boolean).slice(0, 20),
      developer: cleanStr(input.developer, 120),
      type: input.type,
      categoryId: cleanStr(input.categoryId, 80),
      iconUrl: cleanUrl(input.iconUrl),
      coverUrl: cleanUrl(input.coverUrl),
      screenshots: input.screenshots.map((s) => cleanUrl(s)).filter(Boolean).slice(0, 10),
      videoUrl: cleanUrl(input.videoUrl),
      apkUrl: cleanUrl(input.apkUrl),
      releaseTag: cleanStr(input.releaseTag, 120),
      releaseUrl: cleanUrl(input.releaseUrl),
      externalUrl: cleanUrl(input.externalUrl),
      version: cleanStr(input.version, 40),
      fileSizeBytes: Math.max(0, Number(input.fileSizeBytes) || 0),
      sha256: cleanStr(input.sha256, 128),
      minAndroid: cleanStr(input.minAndroid, 30),
      releaseDate: cleanStr(input.releaseDate, 40),
      status: input.status,
      featured: Boolean(input.featured),
      popular: Boolean(input.popular),
      editorPick: Boolean(input.editorPick),
      editorialRating: Math.min(5, Math.max(0, Number(input.editorialRating) || 0)),
      editorialBadge: cleanStr(input.editorialBadge, 60),
      keywords: input.keywords.map((k) => cleanStr(k, 50)).filter(Boolean).slice(0, 15),
      updatedAt: serverTimestamp(),
    };

    await updateDoc(ref, payload);

    if (payload.apkUrl && payload.releaseTag && payload.version !== prevVersion) {
      const relId = `rel_${Date.now()}`;
      await setDoc(doc(db, 'apps', appId, 'releases', relId), {
        appId,
        version: payload.version,
        tag: payload.releaseTag,
        assetUrl: payload.apkUrl,
        releaseUrl: payload.releaseUrl || payload.apkUrl,
        fileSizeBytes: payload.fileSizeBytes,
        sha256: payload.sha256,
        notes: cleanStr(releaseNote || `تحديث إلى v${payload.version}`, 2000),
        status: payload.status,
        createdAt: serverTimestamp(),
      });
    }

    await logAdminAction('UPDATE_APP', 'app', appId, `تحديث ${payload.name} (v${payload.version})`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}`);
  }
}

export async function quickUpdateAppFlags(
  appId: string,
  updates: Partial<Pick<AppEntry, 'status' | 'featured' | 'popular' | 'editorPick'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'apps', appId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('QUICK_UPDATE_APP', 'app', appId, `تعديل حالة التطبيق ${appId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}`);
  }
}

export async function deleteAppCompletely(appId: string): Promise<void> {
  try {
    const subcols = ['releases', 'comments', 'likes', 'ratings', 'downloads'];
    for (const sub of subcols) {
      const snap = await getDocs(collection(db, 'apps', appId, sub));
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    }
    await deleteDoc(doc(db, 'apps', appId));
    await logAdminAction('DELETE_APP', 'app', appId, `حذف التطبيق بالكامل: ${appId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `apps/${appId}`);
  }
}

export function subscribeAppReleases(appId: string, isOwner: boolean, cb: (rels: AppRelease[]) => void): Unsubscribe {
  const q = isOwner
    ? query(collection(db, 'apps', appId, 'releases'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'apps', appId, 'releases'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ ...(d.data() as Omit<AppRelease, 'id'>), id: d.id })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `apps/${appId}/releases`)
  );
}

export async function deleteAppReleaseRecord(appId: string, releaseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'apps', appId, 'releases', releaseId));
    await logAdminAction('DELETE_RELEASE', 'release', `${appId}/${releaseId}`, `حذف سجل إصدار من ${appId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `apps/${appId}/releases/${releaseId}`);
  }
}

// --- Likes, Ratings, Downloads (Atomic Batches matching Security Rules) ---

export async function getUserAppInteractions(
  appId: string,
  uid: string
): Promise<{ liked: boolean; userStars: number; downloaded: boolean }> {
  try {
    const [likeSnap, ratingSnap, dlSnap] = await Promise.all([
      getDoc(doc(db, 'apps', appId, 'likes', uid)),
      getDoc(doc(db, 'apps', appId, 'ratings', uid)),
      getDoc(doc(db, 'apps', appId, 'downloads', uid)),
    ]);
    return {
      liked: likeSnap.exists(),
      userStars: ratingSnap.exists() ? (ratingSnap.data() as AppRating).stars : 0,
      downloaded: dlSnap.exists(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `apps/${appId}/interactions`);
  }
}

export async function toggleAppLike(app: AppEntry, uid: string, currentlyLiked: boolean): Promise<boolean> {
  const appRef = doc(db, 'apps', app.id);
  const likeRef = doc(db, 'apps', app.id, 'likes', uid);
  const batch = writeBatch(db);
  try {
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(appRef, {
        likesCount: Math.max(0, app.likesCount - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        appId: app.id,
        uid,
        createdAt: serverTimestamp(),
      });
      batch.update(appRef, {
        likesCount: app.likesCount + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${app.id}/likes/${uid}`);
  }
}

export async function submitAppRating(
  app: AppEntry,
  uid: string,
  newStars: number,
  prevStars: number
): Promise<void> {
  const stars = Math.min(5, Math.max(1, Math.round(newStars)));
  const appRef = doc(db, 'apps', app.id);
  const ratingRef = doc(db, 'apps', app.id, 'ratings', uid);
  const batch = writeBatch(db);

  const starFieldUpdate = {
    star1: app.star1 + (stars === 1 ? 1 : 0) - (prevStars === 1 ? 1 : 0),
    star2: app.star2 + (stars === 2 ? 1 : 0) - (prevStars === 2 ? 1 : 0),
    star3: app.star3 + (stars === 3 ? 1 : 0) - (prevStars === 3 ? 1 : 0),
    star4: app.star4 + (stars === 4 ? 1 : 0) - (prevStars === 4 ? 1 : 0),
    star5: app.star5 + (stars === 5 ? 1 : 0) - (prevStars === 5 ? 1 : 0),
  };

  try {
    if (prevStars > 0) {
      batch.update(ratingRef, {
        stars,
        updatedAt: serverTimestamp(),
      });
      batch.update(appRef, {
        ratingSum: app.ratingSum + (stars - prevStars),
        ...starFieldUpdate,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ratingRef, {
        appId: app.id,
        uid,
        stars,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(appRef, {
        ratingSum: app.ratingSum + stars,
        ratingCount: app.ratingCount + 1,
        ...starFieldUpdate,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${app.id}/ratings/${uid}`);
  }
}

export async function recordVerifiedDownload(app: AppEntry, uid: string): Promise<void> {
  const dlRef = doc(db, 'apps', app.id, 'downloads', uid);
  try {
    const existingDl = await getDoc(dlRef);
    if (existingDl.exists()) return; // Already recorded once for this account

    const batch = writeBatch(db);
    batch.set(dlRef, {
      appId: app.id,
      appName: cleanStr(app.name, 120),
      uid,
      version: cleanStr(app.version, 40),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'apps', app.id), {
      downloadsCount: app.downloadsCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `apps/${app.id}/downloads/${uid}`);
  }
}

// --- Comments ---

export function subscribeAppComments(
  appId: string,
  isOwner: boolean,
  uid: string | undefined,
  cb: (comments: AppComment[]) => void
): Unsubscribe {
  const q = isOwner
    ? query(collection(db, 'apps', appId, 'comments'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'apps', appId, 'comments'), where('status', '==', 'visible'));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as Omit<AppComment, 'id'>), id: d.id }))
        .filter((c) => isOwner || c.status === 'visible' || c.uid === uid);
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `apps/${appId}/comments`)
  );
}

export async function addComment(appId: string, text: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول للتعليق');
  const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'apps', appId, 'comments', commentId), {
      appId,
      uid: user.uid,
      authorName: cleanStr(user.displayName || user.email?.split('@')[0] || 'User', 100),
      authorPhoto: cleanUrl(user.photoURL || '', 1000),
      text: cleanStr(text, 1500),
      ownerReply: '',
      status: 'visible',
      reported: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `apps/${appId}/comments/${commentId}`);
  }
}

export async function editOwnComment(appId: string, commentId: string, text: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'apps', appId, 'comments', commentId), {
      text: cleanStr(text, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}/comments/${commentId}`);
  }
}

export async function deleteComment(appId: string, commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'apps', appId, 'comments', commentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `apps/${appId}/comments/${commentId}`);
  }
}

export async function replyToCommentAsOwner(
  appId: string,
  commentId: string,
  reply: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'apps', appId, 'comments', commentId), {
      ownerReply: cleanStr(reply, 1500),
      ownerReplyAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('REPLY_COMMENT', 'comment', commentId, `الرد على تعليق في ${appId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}/comments/${commentId}`);
  }
}

export async function moderateCommentAsOwner(
  appId: string,
  commentId: string,
  status: 'visible' | 'hidden',
  reported = false
): Promise<void> {
  try {
    await updateDoc(doc(db, 'apps', appId, 'comments', commentId), {
      status,
      reported,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('MODERATE_COMMENT', 'comment', commentId, `تغيير حالة التعليق إلى ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}/comments/${commentId}`);
  }
}

export async function reportComment(
  appId: string,
  appSlug: string,
  commentId: string,
  reason: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول للإبلاغ');
  try {
    await updateDoc(doc(db, 'apps', appId, 'comments', commentId), {
      reported: true,
      updatedAt: serverTimestamp(),
    });
    const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, 'reports', reportId), {
      targetType: 'comment',
      targetId: `${appId}/${commentId}`,
      appSlug,
      uid: user.uid,
      senderName: cleanStr(user.displayName || 'User', 100),
      reason: cleanStr(reason, 160),
      details: `إبلاغ عن تعليق (${commentId}) في تطبيق ${appSlug}`,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `apps/${appId}/comments/${commentId}`);
  }
}

// --- Tutorials ---

export function subscribeTutorials(isOwner: boolean, cb: (items: Tutorial[]) => void): Unsubscribe {
  const q = isOwner
    ? query(collection(db, 'tutorials'), orderBy('updatedAt', 'desc'))
    : query(collection(db, 'tutorials'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ ...(d.data() as Omit<Tutorial, 'id'>), id: d.id })));
    },
    (err) => {
      console.warn('Tutorials listener fallback:', err.message);
      cb([]);
    }
  );
}

export async function saveTutorial(
  tut: Omit<Tutorial, 'id' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const id = tut.slug;
  const ref = doc(db, 'tutorials', id);
  try {
    const base = {
      slug: cleanStr(tut.slug, 100),
      title: cleanStr(tut.title, 160),
      coverImage: cleanUrl(tut.coverImage),
      images: tut.images.map((img) => cleanUrl(img)).filter(Boolean).slice(0, 15),
      steps: tut.steps.map((s) => cleanStr(s, 2000)).filter(Boolean).slice(0, 30),
      videoUrl: cleanUrl(tut.videoUrl),
      linkedAppId: cleanStr(tut.linkedAppId, 100),
      status: tut.status,
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
      await logAdminAction('CREATE_TUTORIAL', 'tutorial', id, `نشر شرح: ${base.title}`);
    } else {
      await updateDoc(ref, base);
      await logAdminAction('UPDATE_TUTORIAL', 'tutorial', id, `تعديل شرح: ${base.title}`);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `tutorials/${id}`);
  }
}

export async function deleteTutorial(tutorialId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tutorials', tutorialId));
    await logAdminAction('DELETE_TUTORIAL', 'tutorial', tutorialId, `حذف الشرح: ${tutorialId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tutorials/${tutorialId}`);
  }
}

// --- Reports & Contact Us ---

export async function submitReportOrContact(input: {
  targetType: 'app' | 'comment' | 'contact';
  targetId?: string;
  appSlug?: string;
  senderName: string;
  reason: string;
  details: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول لإرسال البلاغ أو الرسالة');
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      targetType: input.targetType,
      targetId: cleanStr(input.targetId, 150),
      appSlug: cleanStr(input.appSlug, 120),
      uid: user.uid,
      senderName: cleanStr(input.senderName || user.displayName || 'User', 100),
      reason: cleanStr(input.reason, 160),
      details: cleanStr(input.details, 2000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export function subscribeReports(cb: (reports: Report[]) => void): Unsubscribe {
  const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Omit<Report, 'id'>), id: d.id }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
  );
}

export async function updateReportStatus(
  reportId: string,
  status: 'open' | 'resolved' | 'dismissed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_REPORT', 'report', reportId, `تحديث حالة البلاغ إلى ${status}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

// --- Settings & Admin Logs ---

export function subscribeStoreSettings(cb: (settings: StoreSettings) => void): Unsubscribe {
  const defaultSettings = (): StoreSettings => ({
    storeName: 'NEGM STORE',
    adsensePublisherId: '',
    adsEnabled: false,
    adSlotHomeBanner: '',
    adSlotAppPage: '',
    hiddenAdRoutes: ['/admin'],
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
    workerUrl: import.meta.env.VITE_WORKER_URL || '',
    githubRepo: import.meta.env.VITE_GITHUB_RELEASES_REPO || '',
    supportEmail: 'tiknegm@gmail.com',
  });

  return onSnapshot(
    doc(db, 'settings', 'store'),
    (snap) => {
      if (snap.exists()) {
        cb(snap.data() as StoreSettings);
      } else {
        cb(defaultSettings());
      }
    },
    (err) => {
      console.warn('Store settings listener fallback:', err.message);
      cb(defaultSettings());
    }
  );
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      storeName: cleanStr(settings.storeName || 'NEGM STORE', 80),
      adsensePublisherId: cleanStr(settings.adsensePublisherId, 60),
      adsEnabled: Boolean(settings.adsEnabled),
      adSlotHomeBanner: cleanStr(settings.adSlotHomeBanner, 60),
      adSlotAppPage: cleanStr(settings.adSlotAppPage, 60),
      hiddenAdRoutes: (settings.hiddenAdRoutes || []).slice(0, 20),
      supabaseUrl: cleanUrl(settings.supabaseUrl, 500),
      supabaseAnonKey: cleanStr(settings.supabaseAnonKey, 1000),
      workerUrl: cleanUrl(settings.workerUrl, 500),
      githubRepo: cleanStr(settings.githubRepo, 200),
      supportEmail: cleanStr(settings.supportEmail, 200),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_SETTINGS', 'settings', 'store', 'تحديث إعدادات المتجر والإعلانات والتخزين');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/store');
  }
}

export function subscribeAdminLogs(cb: (logs: AdminLog[]) => void): Unsubscribe {
  const q = query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Omit<AdminLog, 'id'>), id: d.id }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'adminLogs')
  );
}

export async function fetchOwnerStatsOverview(): Promise<{
  totalUsers: number;
  totalComments: number;
}> {
  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    return {
      totalUsers: usersSnap.size,
      totalComments: 0,
    };
  } catch {
    return { totalUsers: 0, totalComments: 0 };
  }
}
