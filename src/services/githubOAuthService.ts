import { auth } from '../lib/firebase';

export interface GitHubOAuthStatus {
  backendAvailable: boolean;
  configured: boolean;
  connected: boolean;
  username?: string;
  avatarUrl?: string;
  callbackUrl: string;
}

export async function getGitHubOAuthStatus(): Promise<GitHubOAuthStatus> {
  const fallbackCallback = `${window.location.origin}/auth/callback`;
  try {
    const res = await fetch('/api/github/status', { credentials: 'include' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { backendAvailable: false, configured: false, connected: false, callbackUrl: fallbackCallback };
    }
    const data = (await res.json()) as Partial<GitHubOAuthStatus>;
    return {
      backendAvailable: true,
      configured: Boolean(data.configured),
      connected: Boolean(data.connected),
      username: data.username,
      avatarUrl: data.avatarUrl,
      callbackUrl: data.callbackUrl || fallbackCallback,
    };
  } catch {
    return { backendAvailable: false, configured: false, connected: false, callbackUrl: fallbackCallback };
  }
}

export async function startGitHubOAuthPopup(): Promise<void> {
  const res = await fetch('/api/github/auth/url', { credentials: 'include' });
  const body = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !body.url) {
    throw new Error(body.error || 'تعذر بدء تسجيل دخول GitHub OAuth');
  }
  const popup = window.open(body.url, 'negm_github_oauth', 'width=640,height=740');
  if (!popup) {
    throw new Error('تم حظر النافذة المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.');
  }
}

export async function setupGitHubRepositories(): Promise<{
  username: string;
  filesRepo: string;
  siteRepo: string;
  pagesUrl: string;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error('يجب تسجيل الدخول كمالك أولاً.');
  const idToken = await user.getIdToken();

  const res = await fetch('/api/github/setup-repos', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
  });
  const body = (await res.json()) as {
    username?: string;
    filesRepo?: string;
    siteRepo?: string;
    pagesUrl?: string;
    error?: string;
  };
  if (!res.ok || !body.filesRepo) {
    throw new Error(body.error || 'فشل إنشاء مستودعات GitHub وتفعيل Pages');
  }
  return {
    username: body.username || '',
    filesRepo: body.filesRepo,
    siteRepo: body.siteRepo || '',
    pagesUrl: body.pagesUrl || '',
  };
}

export async function disconnectGitHubOAuth(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const idToken = await user.getIdToken();
  await fetch('/api/github/disconnect', {
    method: 'POST',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'X-Requested-With': 'XMLHttpRequest',
    },
  });
}
