import { auth } from '../lib/firebase';

export interface GitHubOAuthStatus {
  configured: boolean;
  connected: boolean;
  username?: string;
  avatarUrl?: string;
  callbackUrl: string;
}

export async function getGitHubOAuthStatus(): Promise<GitHubOAuthStatus> {
  try {
    const res = await fetch('/api/github/status', { credentials: 'include' });
    if (!res.ok) {
      return { configured: false, connected: false, callbackUrl: `${window.location.origin}/auth/callback` };
    }
    return (await res.json()) as GitHubOAuthStatus;
  } catch {
    return { configured: false, connected: false, callbackUrl: `${window.location.origin}/auth/callback` };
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
