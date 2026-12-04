import { createClient } from '@supabase/supabase-js';
import { auth } from '../lib/firebase';
import { MAX_IMAGE_BYTES } from '../lib/constants';
import { getGitHubOAuthStatus } from './githubOAuthService';
import type { StoreSettings } from '../types/store';

export type SupabaseBucket =
  | 'app-icons'
  | 'app-screenshots'
  | 'game-covers'
  | 'banners'
  | 'tutorial-images';

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return 'صيغة الصورة غير مدعومة. المسموح فقط: PNG, JPG, WEBP.';
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return 'حجم الصورة يجب أن يكون أقل من 5 MB.';
  }
  return null;
}

export async function uploadImageToSupabase(
  file: File,
  bucket: SupabaseBucket,
  slugPrefix: string,
  settings: StoreSettings
): Promise<string> {
  const validationErr = validateImageFile(file);
  if (validationErr) throw new Error(validationErr);

  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول كمالك لرفع الصور.');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const safePrefix = slugPrefix.replace(/[^a-z0-9\-]/g, '') || 'asset';
  const filePath = `${safePrefix}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;

  // 1. Automatic Free Path: GitHub OAuth Repo CDN (zero Supabase setup needed!)
  const ghStatus = await getGitHubOAuthStatus();
  const targetRepo = (settings.githubRepo || (ghStatus.username ? `${ghStatus.username}/negm-store-files` : '')).trim();
  if (ghStatus.connected && targetRepo) {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/github/upload-image', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': file.type,
        'X-Requested-With': 'XMLHttpRequest',
        'X-Repo': targetRepo,
        'X-Folder': bucket,
        'X-File-Name': `${safePrefix}.${ext}`,
      },
      body: await file.arrayBuffer(),
    });
    const body = (await res.json()) as { publicUrl?: string; error?: string };
    if (!res.ok || !body.publicUrl) {
      throw new Error(body.error || 'فشل رفع الصورة إلى مستودع GitHub');
    }
    return body.publicUrl;
  }

  // 2. Cloudflare Worker proxy to Supabase Storage
  const workerUrl = (settings.workerUrl || '').replace(/\/$/, '');
  if (workerUrl) {
    const idToken = await user.getIdToken();
    const form = new FormData();
    form.append('file', file);
    form.append('bucket', bucket);
    form.append('path', filePath);

    const res = await fetch(`${workerUrl}/upload-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: form,
    });
    const body = (await res.json()) as { publicUrl?: string; error?: string };
    if (!res.ok || !body.publicUrl) {
      throw new Error(body.error || 'فشل رفع الصورة عبر Cloudflare Worker');
    }
    return body.publicUrl;
  }

  // 3. Direct Supabase Storage if configured
  const supabaseUrl = (settings.supabaseUrl || '').trim();
  const supabaseAnonKey = (settings.supabaseAnonKey || '').trim();
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
      contentType: file.type,
      upsert: true,
    });
    if (error) {
      throw new Error(`فشل الرفع إلى Supabase (${bucket}): ${error.message}`);
    }
    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  }

  throw new Error(
    'يرجى ربط حساب GitHub عبر زر OAuth في لوحة المالك (أو إضافة Supabase) لتفعيل رفع الصور تلقائياً.'
  );
}
