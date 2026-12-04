/**
 * NEGM STORE — External Large APK Streaming Relay (Optional, for APKs 95 MB – 2 GiB)
 *
 * Why this exists:
 * Cloudflare Workers limit HTTP request bodies to 100 MB on Free/Pro plans.
 * GitHub Releases permits assets up to 2 GiB, and uploads.github.com does not allow browser CORS.
 * Deploy this standalone Node service on Cloud Run / Fly.io / Railway / VPS if you upload APKs > 95 MB.
 *
 * Required environment variables:
 *   PORT=8080
 *   FIREBASE_PROJECT_ID=gen-lang-client-0776019211
 *   OWNER_EMAIL=tiknegm@gmail.com
 *   GITHUB_TOKEN=<PAT scoped strictly to contents:write on negm-store-files>
 *   GITHUB_REPO=your-username/negm-store-files
 *   ALLOWED_ORIGIN=https://your-username.github.io
 */
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import express from 'express';

const app = express();
const PORT = Number(process.env.PORT || 8080);
const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const FIREBASE_PROJECT_ID = (process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0776019211').trim();
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'tiknegm@gmail.com').trim().toLowerCase();

let cachedJwks: Array<crypto.JsonWebKey & { kid?: string }> = [];
let cachedJwksExpires = 0;

async function verifyFirebaseOwnerToken(token: string) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed Firebase JWT');

  const decodePart = <T,>(seg: string) => {
    const pad = '='.repeat((4 - (seg.length % 4)) % 4);
    return JSON.parse(Buffer.from((seg + pad).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) as T;
  };

  const header = decodePart<{ kid?: string; alg?: string }>(parts[0]);
  const claims = decodePart<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    email_verified?: boolean;
  }>(parts[1]);

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    header.alg !== 'RS256' ||
    !header.kid ||
    claims.aud !== FIREBASE_PROJECT_ID ||
    claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    !claims.sub ||
    !claims.exp ||
    claims.exp < nowSec
  ) {
    throw new Error('Invalid or expired Firebase token');
  }

  if (cachedJwks.length === 0 || Date.now() >= cachedJwksExpires) {
    const res = await fetch(GOOGLE_JWKS_URL);
    if (!res.ok) throw new Error('Failed to fetch Firebase JWKs');
    const body = (await res.json()) as { keys?: Array<crypto.JsonWebKey & { kid?: string }> };
    cachedJwks = body.keys || [];
    cachedJwksExpires = Date.now() + 3600 * 1000;
  }

  const jwk = cachedJwks.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Matching JWK not found');
  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const sigPad = '='.repeat((4 - (parts[2].length % 4)) % 4);
  const sigBuf = Buffer.from((parts[2] + sigPad).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const valid = crypto.verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, sigBuf);
  if (!valid) throw new Error('Invalid Firebase token signature');

  if (claims.email_verified !== true || (claims.email || '').toLowerCase() !== OWNER_EMAIL) {
    throw new Error('Forbidden: Owner only');
  }
}

app.use((req, res, next) => {
  const origin = req.headers.origin || '';
  const allowed = (process.env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-App-Slug, X-App-Version, X-App-Name');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.get('/health', (_req, res) => res.json({ ok: true, maxBytes: 2147483648 }));

app.post('/releases/stream-apk', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) return res.status(401).json({ error: 'Missing Bearer ID token' });

    try {
      await verifyFirebaseOwnerToken(token);
    } catch (authErr) {
      const msg = authErr instanceof Error ? authErr.message : 'Unauthorized';
      return res.status(msg.startsWith('Forbidden') ? 403 : 401).json({ error: msg });
    }

    const slug = String(req.headers['x-app-slug'] || '').replace(/[^a-z0-9\-]/g, '');
    const version = String(req.headers['x-app-version'] || '').replace(/[^a-zA-Z0-9._\-]/g, '');
    const appName = String(req.headers['x-app-name'] || slug);
    const contentLength = Number(req.headers['content-length'] || 0);
    if (!slug || !version || contentLength <= 0 || contentLength > 2147483648) {
      return res.status(400).json({ error: 'Invalid headers or file size exceeds 2 GiB' });
    }

    const repo = process.env.GITHUB_REPO || '';
    const ghToken = process.env.GITHUB_TOKEN || '';
    const tag = `${slug}-v${version}`;

    let relRes = await fetch(`https://api.github.com/repos/${repo}/releases`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'NEGM-STORE-Relay/1.0',
      },
      body: JSON.stringify({ tag_name: tag, name: `${appName} v${version}` }),
    });
    if (relRes.status === 422) {
      relRes = await fetch(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, {
        headers: { Authorization: `Bearer ${ghToken}`, Accept: 'application/vnd.github+json', 'User-Agent': 'NEGM-STORE-Relay/1.0' },
      });
    }
    if (!relRes.ok) return res.status(relRes.status).json({ error: await relRes.text() });
    const release = (await relRes.json()) as { id: number; html_url: string; upload_url: string };
    const uploadBase = release.upload_url.replace('{?name,label}', '');
    const assetName = `${slug}-v${version}.apk`;

    // Stream raw request body directly to GitHub Release asset endpoint without buffering 2 GiB in RAM
    const webStream = Readable.toWeb(req) as unknown as BodyInit;
    const uploadRes = await fetch(`${uploadBase}?name=${encodeURIComponent(assetName)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Length': String(contentLength),
        'User-Agent': 'NEGM-STORE-Relay/1.0',
      },
      duplex: 'half',
      body: webStream,
    } as RequestInit);
    if (!uploadRes.ok) return res.status(uploadRes.status).json({ error: await uploadRes.text() });
    const asset = (await uploadRes.json()) as { browser_download_url: string; size: number };
    return res.json({ tag, releaseUrl: release.html_url, assetUrl: asset.browser_download_url, fileSizeBytes: asset.size });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Relay error' });
  }
});

app.listen(PORT, () => console.log(`NEGM STORE APK Relay listening on port ${PORT}`));
