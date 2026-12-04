import { auth } from '../lib/firebase';
import { validateApkFile, WORKER_SAFE_APK_BYTES } from '../lib/constants';
import { getGitHubOAuthStatus } from './githubOAuthService';
import type { StoreSettings } from '../types/store';

export interface ReleaseUploadResult {
  tag: string;
  releaseUrl: string;
  assetUrl: string;
  fileSizeBytes: number;
  sha256: string;
}

export async function uploadApkToGitHubRelease(
  params: {
    file: File;
    slug: string;
    version: string;
    appName: string;
    notes?: string;
    settings: StoreSettings;
    onProgress?: (percent: number) => void;
  },
  maxRetries = 2
): Promise<ReleaseUploadResult> {
  const { file, slug, version, appName, notes, settings, onProgress } = params;
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول بحساب المالك قبل رفع ملف APK.');

  const check = await validateApkFile(file);
  if (!check.valid) throw new Error(check.reason || 'ملف APK غير صالح');

  const ghStatus = await getGitHubOAuthStatus();
  const targetRepo = (settings.githubRepo || (ghStatus.username ? `${ghStatus.username}/negm-store-files` : '')).trim();
  const useOAuthServer = Boolean(ghStatus.connected && targetRepo);

  const workerUrl = (settings.workerUrl || '').replace(/\/$/, '');
  const largeRelayUrl = (import.meta.env.VITE_LARGE_APK_RELAY_URL || '').replace(/\/$/, '');
  const isLargeFile = file.size > WORKER_SAFE_APK_BYTES;

  if (!useOAuthServer) {
    if (isLargeFile && !largeRelayUrl) {
      throw new Error(
        'ملف APK يتجاوز 95 MB: يرجى ربط GitHub OAuth من لوحة المالك للرفع المباشر حتى 2 GiB أو إعداد خدمة البث.'
      );
    }
    if (!isLargeFile && !workerUrl) {
      throw new Error(
        'يرجى ربط حساب GitHub عبر OAuth من لوحة المالك (أو إعداد Cloudflare Worker) لرفع ملف APK إلى GitHub Releases.'
      );
    }
  }

  const idToken = await user.getIdToken();

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await new Promise<ReleaseUploadResult>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        const endpoint = useOAuthServer
          ? '/api/github/upload-apk'
          : isLargeFile
            ? `${largeRelayUrl}/releases/stream-apk`
            : `${workerUrl}/releases/upload`;

        xhr.open('POST', endpoint, true);
        xhr.withCredentials = useOAuthServer;
        xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && onProgress) {
            onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
          }
        };

        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || '{}') as {
              tag?: string;
              releaseUrl?: string;
              assetUrl?: string;
              fileSizeBytes?: number;
              error?: string;
            };
            if (xhr.status >= 200 && xhr.status < 300 && parsed.assetUrl && parsed.tag) {
              onProgress?.(100);
              resolve({
                tag: parsed.tag,
                releaseUrl: parsed.releaseUrl || parsed.assetUrl,
                assetUrl: parsed.assetUrl,
                fileSizeBytes: parsed.fileSizeBytes || file.size,
                sha256: check.sha256 || '',
              });
            } else {
              reject(new Error(parsed.error || `HTTP ${xhr.status} أثناء رفع APK`));
            }
          } catch {
            reject(new Error(`استجابة غير صالحة من الخادم (${xhr.status})`));
          }
        };

        xhr.onerror = () => reject(new Error('انقطع الاتصال بالشبكة أثناء رفع ملف APK'));
        xhr.ontimeout = () => reject(new Error('انتهت مهلة رفع الملف'));

        if (useOAuthServer) {
          xhr.setRequestHeader('Content-Type', 'application/vnd.android.package-archive');
          xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
          xhr.setRequestHeader('X-Repo', targetRepo);
          xhr.setRequestHeader('X-App-Slug', slug);
          xhr.setRequestHeader('X-App-Version', version);
          xhr.setRequestHeader('X-App-Name', encodeURIComponent(appName));
          xhr.setRequestHeader('X-App-Notes', encodeURIComponent(notes || ''));
          xhr.send(file);
        } else if (isLargeFile) {
          xhr.setRequestHeader('Content-Type', 'application/vnd.android.package-archive');
          xhr.setRequestHeader('X-App-Slug', slug);
          xhr.setRequestHeader('X-App-Version', version);
          xhr.setRequestHeader('X-App-Name', appName);
          xhr.send(file);
        } else {
          const form = new FormData();
          form.append('file', file);
          form.append('slug', slug);
          form.append('version', version);
          form.append('appName', appName);
          form.append('notes', notes || '');
          xhr.send(form);
        }
      });
      return result;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      }
    }
  }

  throw lastErr || new Error('فشل رفع ملف APK إلى GitHub Releases');
}

export async function deleteGitHubReleaseByTag(tag: string, settings: StoreSettings): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('غير مصرح');
  const idToken = await user.getIdToken();

  const ghStatus = await getGitHubOAuthStatus();
  const targetRepo = (settings.githubRepo || (ghStatus.username ? `${ghStatus.username}/negm-store-files` : '')).trim();
  if (ghStatus.connected && targetRepo) {
    const res = await fetch(
      `/api/github/releases/${encodeURIComponent(tag)}?repo=${encodeURIComponent(targetRepo)}`,
      {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(body.error || 'تعذر حذف الإصدار من GitHub Releases');
    }
    return;
  }

  const workerUrl = (settings.workerUrl || '').replace(/\/$/, '');
  if (!workerUrl) return;
  const res = await fetch(`${workerUrl}/releases/delete?tag=${encodeURIComponent(tag)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'تعذر حذف الإصدار من GitHub Releases');
  }
}
