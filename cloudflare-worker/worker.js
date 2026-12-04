/**
 * NEGM STORE — Secure Gateway Worker (Cloudflare Workers)
 *
 * Responsibilities:
 * 1. Cryptographically verifies Firebase Auth ID Tokens (RS256 via Google Public JWKs).
 * 2. Enforces strict Owner verification (email_verified === true && email === OWNER_EMAIL or uid === OWNER_UID).
 * 3. Creates GitHub Releases & uploads APK assets <= 95 MB (respecting Cloudflare Worker 100MB request limit).
 * 4. Proxies Owner image uploads to Supabase Storage using server-side SUPABASE_SERVICE_ROLE_KEY.
 * 5. Never exposes GitHub PAT or Supabase Service Role Key to the browser.
 *
 * Note on large APKs (> 95 MB up to 2 GiB GitHub Release Asset limit):
 * Cloudflare Workers cannot buffer >100 MB request bodies on standard plans.
 * For APKs between 95 MB and 2 GiB, deploy `apk-upload-relay/server.ts` on Cloud Run / Fly.io / VPS.
 */

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const MAX_WORKER_APK_BYTES = 95 * 1024 * 1024; // 95 MB safe ceiling under CF 100MB limit
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_BUCKETS = new Set([
  'app-icons',
  'app-screenshots',
  'game-covers',
  'banners',
  'tutorial-images',
]);

let cachedJwks = null;
let cachedJwksExpires = 0;

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0] || '';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders(request, env),
    },
  });
}

function base64UrlToUint8Array(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

async function getGoogleJwks() {
  const now = Date.now();
  if (cachedJwks && now < cachedJwksExpires) return cachedJwks;
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new Error('Failed to fetch Google JWKs');
  const body = await res.json();
  cachedJwks = body.keys || [];
  cachedJwksExpires = now + 3600 * 1000;
  return cachedJwks;
}

async function verifyFirebaseOwner(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) throw new Error('Missing Authorization Bearer token');

  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT');
  const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[1])));

  const projectId = env.FIREBASE_PROJECT_ID;
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) throw new Error('Invalid token audience');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid token issuer');
  }
  if (!payload.sub || payload.exp < nowSec || payload.iat > nowSec + 60) {
    throw new Error('Token expired or invalid');
  }

  const jwks = await getGoogleJwks();
  const jwk = jwks.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Matching JWK not found');

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlToUint8Array(parts[2]);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, signature, signedData);
  if (!valid) throw new Error('Invalid JWT signature');

  if (payload.email_verified !== true) throw new Error('Unverified email');

  const ownerEmail = (env.OWNER_EMAIL || '').toLowerCase();
  const ownerUid = env.OWNER_UID || '';
  const emailMatches = ownerEmail && (payload.email || '').toLowerCase() === ownerEmail;
  const uidMatches = ownerUid && payload.sub === ownerUid;
  if (!emailMatches && !uidMatches) {
    throw new Error('Forbidden: caller is not the store owner');
  }
  return payload;
}

async function githubFetch(path, env, options = {}) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    throw new Error('Worker missing GITHUB_TOKEN or GITHUB_REPO');
  }
  return fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'NEGM-STORE-Worker/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return json({ ok: true, service: 'negm-store-gateway' }, 200, request, env);
    }

    if (url.pathname.startsWith('/share/') && request.method === 'GET') {
      const slug = url.pathname.replace(/^\/share\//, '').replace(/\/+$/, '');
      const safeSlug = slug.replace(/[^a-zA-Z0-9\-_]/g, '');
      const siteRoot = (env.ALLOWED_ORIGINS || 'https://nwemo8373-prog.github.io/Negm-stor').split(',')[0].trim().replace(/\/+$/, '');
      const targetUrl = `${siteRoot}/#/app/${encodeURIComponent(safeSlug)}`;
      let title = 'NEGM STORE — متجر الألعاب وتطبيقات Android';
      let desc = 'اكتشف وحمّل أحدث ألعاب وتطبيقات Android الموثقة على NEGM STORE.';
      let icon = `${siteRoot}/og-negm-store.jpg`;

      if (env.FIREBASE_PROJECT_ID && safeSlug) {
        try {
          const dbId = env.FIREBASE_DB_ID || '(default)';
          const fsRes = await fetch(
            `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
              env.FIREBASE_PROJECT_ID
            )}/databases/${encodeURIComponent(dbId)}/documents:runQuery`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                structuredQuery: {
                  from: [{ collectionId: 'apps' }],
                  where: {
                    compositeFilter: {
                      op: 'AND',
                      filters: [
                        { fieldFilter: { field: { fieldPath: 'slug' }, op: 'EQUAL', value: { stringValue: safeSlug } } },
                        { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
                      ],
                    },
                  },
                  limit: 1,
                },
              }),
            }
          );
          if (fsRes.ok) {
            const rows = await fsRes.json();
            const f = rows?.[0]?.document?.fields;
            if (f) {
              const name = f.name?.stringValue || safeSlug;
              const ver = f.version?.stringValue ? ` v${f.version.stringValue}` : '';
              title = `${name}${ver} — NEGM STORE`;
              desc = f.shortDesc?.stringValue || desc;
              icon = f.iconUrl?.stringValue || icon;
            }
          }
        } catch {
          // fallback to default store OG metadata
        }
      }

      const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return new Response(
        `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="NEGM STORE"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(icon)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(icon)}"><meta http-equiv="refresh" content="0;url=${esc(targetUrl)}"><script>location.replace(${JSON.stringify(targetUrl)})</script></head><body style="background:#06070B;color:#fff;font-family:sans-serif;text-align:center;padding:40px;"><a href="${esc(targetUrl)}" style="color:#60A5FA;">فتح في NEGM STORE</a></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } }
      );
    }

    try {
      await verifyFirebaseOwner(request, env);
    } catch (err) {
      return json({ error: err.message }, 401, request, env);
    }

    try {
      // 1. Upload image securely to Supabase Storage
      if (url.pathname === '/upload-image' && request.method === 'POST') {
        if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
          return json({ error: 'Supabase Worker secrets not configured' }, 500, request, env);
        }
        const form = await request.formData();
        const file = form.get('file');
        const bucket = String(form.get('bucket') || '');
        const objectPath = String(form.get('path') || '').replace(/[^a-zA-Z0-9._\-\/]/g, '');

        if (!ALLOWED_BUCKETS.has(bucket)) {
          return json({ error: 'Invalid Supabase bucket' }, 400, request, env);
        }
        if (!(file instanceof File) || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
          return json({ error: 'Image must be between 1B and 5MB' }, 400, request, env);
        }
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
          return json({ error: 'Unsupported image MIME type' }, 400, request, env);
        }

        const supaRes = await fetch(
          `${env.SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              'Content-Type': file.type,
              'x-upsert': 'true',
            },
            body: await file.arrayBuffer(),
          }
        );

        if (!supaRes.ok) {
          const detail = await supaRes.text();
          return json({ error: `Supabase upload failed: ${detail}` }, supaRes.status, request, env);
        }

        const publicUrl = `${env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${objectPath}`;
        return json({ publicUrl, bucket, path: objectPath }, 200, request, env);
      }

      // 2. Create GitHub Release & Upload APK (<= 95 MB)
      if (url.pathname === '/releases/upload' && request.method === 'POST') {
        const contentLength = Number(request.headers.get('Content-Length') || '0');
        if (contentLength > MAX_WORKER_APK_BYTES) {
          return json(
            {
              error:
                'APK exceeds Cloudflare Worker 95MB ceiling. Use the external Node upload relay (apk-upload-relay) for files up to 2 GiB.',
            },
            413,
            request,
            env
          );
        }

        const form = await request.formData();
        const file = form.get('file');
        const slug = String(form.get('slug') || '').replace(/[^a-z0-9\-]/g, '');
        const version = String(form.get('version') || '').replace(/[^a-zA-Z0-9._\-]/g, '');
        const appName = String(form.get('appName') || slug);
        const notes = String(form.get('notes') || '');

        if (!slug || !version || !(file instanceof File)) {
          return json({ error: 'Missing slug, version, or APK file' }, 400, request, env);
        }
        if (!file.name.toLowerCase().endsWith('.apk')) {
          return json({ error: 'Only .apk files are permitted' }, 400, request, env);
        }
        if (file.size > MAX_WORKER_APK_BYTES) {
          return json(
            { error: 'APK exceeds 95MB Cloudflare Worker buffer limit' },
            413,
            request,
            env
          );
        }

        const buf = await file.arrayBuffer();
        const magic = new Uint8Array(buf.slice(0, 4));
        if (!(magic[0] === 0x50 && magic[1] === 0x4b && magic[2] === 0x03 && magic[3] === 0x04)) {
          return json({ error: 'Invalid APK signature (missing PK ZIP header)' }, 400, request, env);
        }

        const tag = `${slug}-v${version}`;
        const repo = env.GITHUB_REPO;

        // Create or retrieve Release
        let releaseRes = await githubFetch(`/repos/${repo}/releases`, env, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tag_name: tag,
            name: `${appName} v${version}`,
            body: notes || `NEGM STORE release for ${appName} v${version}`,
            draft: false,
            prerelease: false,
          }),
        });

        if (releaseRes.status === 422) {
          releaseRes = await githubFetch(`/repos/${repo}/releases/tags/${tag}`, env);
        }
        if (!releaseRes.ok) {
          const detail = await releaseRes.text();
          return json({ error: `GitHub Release error: ${detail}` }, releaseRes.status, request, env);
        }

        const release = await releaseRes.json();
        const uploadBase = release.upload_url.replace('{?name,label}', '');
        const assetName = `${slug}-v${version}.apk`;

        const uploadRes = await fetch(
          `${uploadBase}?name=${encodeURIComponent(assetName)}`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.GITHUB_TOKEN}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/vnd.android.package-archive',
              'User-Agent': 'NEGM-STORE-Worker/1.0',
            },
            body: buf,
          }
        );

        if (!uploadRes.ok) {
          const detail = await uploadRes.text();
          return json({ error: `GitHub asset upload failed: ${detail}` }, uploadRes.status, request, env);
        }

        const asset = await uploadRes.json();
        return json(
          {
            tag,
            releaseUrl: release.html_url,
            assetUrl: asset.browser_download_url,
            fileSizeBytes: asset.size,
            releaseId: release.id,
          },
          200,
          request,
          env
        );
      }

      // 3. Delete GitHub Release by tag
      if (url.pathname === '/releases/delete' && request.method === 'DELETE') {
        const tag = url.searchParams.get('tag') || '';
        if (!tag) return json({ error: 'Missing tag parameter' }, 400, request, env);
        const repo = env.GITHUB_REPO;

        const relRes = await githubFetch(`/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`, env);
        if (relRes.ok) {
          const rel = await relRes.json();
          await githubFetch(`/repos/${repo}/releases/${rel.id}`, env, { method: 'DELETE' });
        }
        await githubFetch(`/repos/${repo}/git/refs/tags/${encodeURIComponent(tag)}`, env, {
          method: 'DELETE',
        });
        return json({ deleted: true, tag }, 200, request, env);
      }

      return json({ error: 'Not found' }, 404, request, env);
    } catch (err) {
      return json({ error: err.message || 'Internal Worker error' }, 500, request, env);
    }
  },
};
