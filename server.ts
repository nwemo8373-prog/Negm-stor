import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const app = express();
const PORT = 3000;
const OWNER_EMAIL = 'tiknegm@gmail.com';
const GH_COOKIE_NAME = 'negm_gh_token';
const GH_STATE_COOKIE = 'negm_gh_state';

app.set('trust proxy', 1);

function getAppUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (envUrl && !envUrl.includes('MY_APP_URL')) return envUrl;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function setIframeCookie(res: Response, name: string, value: string, maxAgeSec: number) {
  res.append(
    'Set-Cookie',
    `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSec}`
  );
}

function clearIframeCookie(res: Response, name: string) {
  res.append(
    'Set-Cookie',
    `${name}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
  );
}

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID.trim();
  try {
    const raw = fs.readFileSync(path.resolve('firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId) return parsed.projectId;
  } catch {
    // ignore missing config
  }
  return 'gen-lang-client-0776019211';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
let cachedJwks: Array<crypto.JsonWebKey & { kid?: string }> = [];
let cachedJwksExpires = 0;

async function getFirebaseJwks() {
  const now = Date.now();
  if (cachedJwks.length > 0 && now < cachedJwksExpires) return cachedJwks;
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new Error('Failed to fetch Firebase public keys');
  const body = (await res.json()) as { keys?: Array<crypto.JsonWebKey & { kid?: string }> };
  cachedJwks = body.keys || [];
  cachedJwksExpires = now + 3600 * 1000;
  return cachedJwks;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const pad = '='.repeat((4 - (segment.length % 4)) % 4);
  const b64 = (segment + pad).replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as T;
}

async function verifyOwnerFirebase(req: Request, res: Response, next: NextFunction) {
  try {
    // CSRF guard for cookie-authenticated routes
    const reqWith = req.headers['x-requested-with'];
    if (req.method !== 'GET' && reqWith !== 'XMLHttpRequest') {
      return res.status(403).json({ error: 'Missing X-Requested-With header' });
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'Missing Firebase Bearer token' });

    const parts = token.split('.');
    if (parts.length !== 3) return res.status(401).json({ error: 'Malformed Firebase JWT' });

    const header = decodeBase64UrlJson<{ kid?: string; alg?: string }>(parts[0]);
    const claims = decodeBase64UrlJson<{
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    }>(parts[1]);

    const nowSec = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || !header.kid) {
      return res.status(401).json({ error: 'Unsupported Firebase token header' });
    }
    if (
      claims.aud !== FIREBASE_PROJECT_ID ||
      claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !claims.sub ||
      !claims.exp ||
      claims.exp < nowSec ||
      (claims.iat && claims.iat > nowSec + 60)
    ) {
      return res.status(401).json({ error: 'Expired or invalid Firebase token claims' });
    }

    const jwks = await getFirebaseJwks();
    const jwk = jwks.find((k) => k.kid === header.kid);
    if (!jwk) return res.status(401).json({ error: 'Matching Firebase signing key not found' });

    const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const sigPad = '='.repeat((4 - (parts[2].length % 4)) % 4);
    const sigBuf = Buffer.from((parts[2] + sigPad).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    const valid = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, sigBuf);
    if (!valid) return res.status(401).json({ error: 'Invalid Firebase token signature' });

    if (claims.email_verified !== true || (claims.email || '').toLowerCase() !== OWNER_EMAIL) {
      return res.status(403).json({ error: 'Forbidden: Store Owner only' });
    }
    next();
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Unauthorized' });
  }
}

async function githubApi(ghToken: string, endpoint: string, init: RequestInit = {}) {
  return fetch(`https://api.github.com${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${ghToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'NEGM-STORE-OAuth/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.headers || {}),
    },
  });
}

// --- GitHub OAuth Endpoints ---

app.get('/api/github/status', async (req, res) => {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  const callbackUrl = `${getAppUrl(req)}/auth/callback`;
  const configured = Boolean(clientId && clientSecret);

  const cookies = parseCookies(req);
  const ghToken = cookies[GH_COOKIE_NAME];
  if (!ghToken) {
    return res.json({ configured, connected: false, callbackUrl });
  }

  try {
    const userRes = await githubApi(ghToken, '/user');
    if (!userRes.ok) {
      clearIframeCookie(res, GH_COOKIE_NAME);
      return res.json({ configured, connected: false, callbackUrl });
    }
    const ghUser = (await userRes.json()) as { login: string; avatar_url: string };
    return res.json({
      configured,
      connected: true,
      username: ghUser.login,
      avatarUrl: ghUser.avatar_url,
      callbackUrl,
    });
  } catch {
    return res.json({ configured, connected: false, callbackUrl });
  }
});

app.get('/api/github/auth/url', (req, res) => {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return res.status(400).json({
      error: 'GitHub OAuth App credentials (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET) are not configured yet.',
      callbackUrl: `${getAppUrl(req)}/auth/callback`,
    });
  }

  const state = crypto.randomBytes(16).toString('hex');
  setIframeCookie(res, GH_STATE_COOKIE, state, 600);

  const redirectUri = `${getAppUrl(req)}/auth/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'repo workflow',
    state,
  });
  return res.json({
    url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    callbackUrl: redirectUri,
  });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  try {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const cookies = parseCookies(req);
    const savedState = cookies[GH_STATE_COOKIE] || '';
    clearIframeCookie(res, GH_STATE_COOKIE);

    if (!code || !state || !savedState || state !== savedState) {
      return res.status(400).send('Invalid OAuth state or missing code.');
    }

    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    const redirectUri = `${getAppUrl(req)}/auth/callback`;

    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = (await tokenRes.json()) as { access_token?: string; error_description?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      return res
        .status(400)
        .send(`GitHub OAuth exchange failed: ${tokenData.error_description || 'Unknown error'}`);
    }

    setIframeCookie(res, GH_COOKIE_NAME, tokenData.access_token, 60 * 60 * 24 * 30);

    return res.send(`<!doctype html>
<html lang="ar" dir="rtl">
  <body style="background:#06070B;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
    <div style="text-align:center;">
      <p>تم ربط حساب GitHub بنجاح. سيتم إغلاق هذه النافذة تلقائياً...</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS', provider: 'github' }, '*');
        window.close();
      } else {
        window.location.href = '/#/admin';
      }
    </script>
  </body>
</html>`);
  } catch (err) {
    return res.status(500).send(err instanceof Error ? err.message : 'OAuth error');
  }
});

app.post('/api/github/disconnect', verifyOwnerFirebase, (_req, res) => {
  clearIframeCookie(res, GH_COOKIE_NAME);
  res.json({ ok: true });
});

app.post('/api/github/setup-repos', express.json(), verifyOwnerFirebase, async (req, res) => {
  const ghToken = parseCookies(req)[GH_COOKIE_NAME];
  if (!ghToken) return res.status(401).json({ error: 'حساب GitHub غير مربوط بعد.' });

  try {
    const userRes = await githubApi(ghToken, '/user');
    if (!userRes.ok) return res.status(401).json({ error: 'انتهت جلسة GitHub، أعد الربط.' });
    const ghUser = (await userRes.json()) as { login: string };
    const owner = ghUser.login;

    const filesRepoName = 'negm-store-files';
    const siteRepoName = 'negm-store';

    const ensureRepo = async (name: string, description: string) => {
      const check = await githubApi(ghToken, `/repos/${owner}/${name}`);
      if (check.ok) return;
      const create = await githubApi(ghToken, '/user/repos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          private: false,
          auto_init: true,
        }),
      });
      if (!create.ok) {
        const detail = await create.text();
        throw new Error(`فشل إنشاء مستودع ${name}: ${detail}`);
      }
    };

    await ensureRepo(filesRepoName, 'NEGM STORE — APK Releases & Public App Media CDN');
    await ensureRepo(siteRepoName, 'NEGM STORE — Static Storefront on GitHub Pages');

    // Enable GitHub Pages (GitHub Actions workflow build type)
    let pagesUrl = `https://${owner}.github.io/${siteRepoName}/`;
    const pagesCheck = await githubApi(ghToken, `/repos/${owner}/${siteRepoName}/pages`);
    if (!pagesCheck.ok) {
      const enablePages = await githubApi(ghToken, `/repos/${owner}/${siteRepoName}/pages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ build_type: 'workflow' }),
      });
      if (enablePages.ok) {
        const pData = (await enablePages.json()) as { html_url?: string };
        if (pData.html_url) pagesUrl = pData.html_url;
      }
    } else {
      const pData = (await pagesCheck.json()) as { html_url?: string };
      if (pData.html_url) pagesUrl = pData.html_url;
    }

    res.json({
      username: owner,
      filesRepo: `${owner}/${filesRepoName}`,
      siteRepo: `${owner}/${siteRepoName}`,
      pagesUrl,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'GitHub setup error' });
  }
});

// Upload image (<= 5MB) to GitHub repository media/ folder and return jsDelivr CDN URL
app.post('/api/github/upload-image', verifyOwnerFirebase, async (req, res) => {
  const ghToken = parseCookies(req)[GH_COOKIE_NAME];
  if (!ghToken) return res.status(401).json({ error: 'حساب GitHub غير مربوط.' });

  try {
    const contentType = req.headers['content-type'] || '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(contentType)) {
      return res.status(400).json({ error: 'صيغة الصورة غير مدعومة (PNG/JPG/WEBP فقط).' });
    }
    const repo = String(req.headers['x-repo'] || '').trim();
    const folder = String(req.headers['x-folder'] || 'misc').replace(/[^a-z0-9\-]/g, '');
    const fileName = String(req.headers['x-file-name'] || 'image.png').replace(/[^a-zA-Z0-9._\-]/g, '');
    if (!repo || !repo.includes('/')) {
      return res.status(400).json({ error: 'اسم المستودع غير صالح.' });
    }

    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > 5 * 1024 * 1024) {
        return res.status(413).json({ error: 'حجم الصورة يتجاوز 5 MB.' });
      }
      chunks.push(buf);
    }
    const contentBase64 = Buffer.concat(chunks).toString('base64');
    const objectPath = `media/${folder}/${Date.now()}_${fileName}`;

    const putRes = await githubApi(ghToken, `/repos/${repo}/contents/${objectPath}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `NEGM STORE upload ${objectPath}`,
        content: contentBase64,
      }),
    });

    if (!putRes.ok) {
      const detail = await putRes.text();
      return res.status(putRes.status).json({ error: `فشل رفع الصورة إلى GitHub: ${detail}` });
    }

    const publicUrl = `https://cdn.jsdelivr.net/gh/${repo}@main/${objectPath}`;
    return res.json({ publicUrl, path: objectPath });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Image upload failed' });
  }
});

// Stream APK upload (up to 2 GiB) directly to GitHub Releases
app.post('/api/github/upload-apk', verifyOwnerFirebase, async (req, res) => {
  const ghToken = parseCookies(req)[GH_COOKIE_NAME];
  if (!ghToken) return res.status(401).json({ error: 'حساب GitHub غير مربوط.' });

  try {
    const repo = String(req.headers['x-repo'] || '').trim();
    const slug = String(req.headers['x-app-slug'] || '').replace(/[^a-z0-9\-]/g, '');
    const version = String(req.headers['x-app-version'] || '').replace(/[^a-zA-Z0-9._\-]/g, '');
    const appName = decodeURIComponent(String(req.headers['x-app-name'] || slug));
    const notes = decodeURIComponent(String(req.headers['x-app-notes'] || ''));
    const contentLength = Number(req.headers['content-length'] || 0);

    if (!repo || !slug || !version || contentLength <= 0 || contentLength > 2147483648) {
      return res.status(400).json({ error: 'بيانات الملف أو الحجم (الحد الأقصى 2 GiB) غير صالحة.' });
    }

    const tag = `${slug}-v${version}`;
    let relRes = await githubApi(ghToken, `/repos/${repo}/releases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tag_name: tag,
        name: `${appName} v${version}`,
        body: notes || `NEGM STORE release ${appName} v${version}`,
      }),
    });

    if (relRes.status === 422) {
      relRes = await githubApi(ghToken, `/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`);
    }
    if (!relRes.ok) {
      return res.status(relRes.status).json({ error: await relRes.text() });
    }

    const release = (await relRes.json()) as { id: number; html_url: string; upload_url: string };
    const uploadBase = release.upload_url.replace('{?name,label}', '');
    const assetName = `${slug}-v${version}.apk`;

    const webStream = Readable.toWeb(req) as unknown as BodyInit;
    const uploadRes = await fetch(`${uploadBase}?name=${encodeURIComponent(assetName)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Length': String(contentLength),
        'User-Agent': 'NEGM-STORE-OAuth/1.0',
      },
      duplex: 'half',
      body: webStream,
    } as RequestInit);

    if (!uploadRes.ok) {
      return res.status(uploadRes.status).json({ error: await uploadRes.text() });
    }

    const asset = (await uploadRes.json()) as { browser_download_url: string; size: number };
    return res.json({
      tag,
      releaseUrl: release.html_url,
      assetUrl: asset.browser_download_url,
      fileSizeBytes: asset.size,
    });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'APK upload failed' });
  }
});

app.delete('/api/github/releases/:tag', verifyOwnerFirebase, async (req, res) => {
  const ghToken = parseCookies(req)[GH_COOKIE_NAME];
  if (!ghToken) return res.status(401).json({ error: 'حساب GitHub غير مربوط.' });

  try {
    const repo = String(req.query.repo || '').trim();
    const tag = String(req.params.tag || '').trim();
    if (!repo || !tag) return res.status(400).json({ error: 'Missing repo or tag' });

    const relRes = await githubApi(ghToken, `/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`);
    if (relRes.ok) {
      const rel = (await relRes.json()) as { id: number };
      await githubApi(ghToken, `/repos/${repo}/releases/${rel.id}`, { method: 'DELETE' });
    }
    await githubApi(ghToken, `/repos/${repo}/git/refs/tags/${encodeURIComponent(tag)}`, {
      method: 'DELETE',
    });
    return res.json({ deleted: true, tag });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Delete failed' });
  }
});

// --- Vite / Static Serving ---

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist'));
  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEGM STORE server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
