import fs from 'node:fs';
import path from 'node:path';

const rootDir = import.meta.dirname ? path.resolve(import.meta.dirname, '..') : process.cwd();
const distDir = path.resolve(rootDir, 'dist');
const configPath = path.resolve(rootDir, 'firebase-applet-config.json');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(str) {
  return escapeHtml(str);
}

function safeHttpUrl(url, fallback) {
  try {
    const parsed = new URL(String(url || ''));
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    // ignore invalid url
  }
  return fallback;
}

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue).filter((v) => v !== undefined);
  }
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function resolveSiteBaseUrl() {
  const cnamePath = path.resolve(rootDir, 'public/CNAME');
  if (fs.existsSync(cnamePath)) {
    const domain = fs.readFileSync(cnamePath, 'utf8').trim().split('\n')[0].trim();
    if (domain) return `https://${domain.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/`;
  }

  const envOrigin = (process.env.SITE_ORIGIN || '').trim().replace(/\/+$/, '');
  const envBase = (process.env.VITE_BASE_PATH || '').trim();
  const repoFull = (process.env.GITHUB_REPOSITORY || 'nwemo8373-prog/Negm-stor').trim();
  const [owner, repoName] = repoFull.split('/');

  const origin = envOrigin || `https://${owner || 'nwemo8373-prog'}.github.io`;
  if (envBase && envBase !== './') {
    const normalizedBase = envBase.startsWith('/') ? envBase : `/${envBase}`;
    return `${origin}${normalizedBase.endsWith('/') ? normalizedBase : `${normalizedBase}/`}`;
  }
  if (repoName && owner && repoName === `${owner}.github.io`) {
    return `${origin}/`;
  }
  return `${origin}/${repoName || 'Negm-stor'}/`;
}

async function fetchPublishedApps() {
  if (!fs.existsSync(configPath)) return [];
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const projectId = cfg.projectId;
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const apiKey = cfg.apiKey || '';
  if (!projectId) return [];

  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(dbId)}/documents:runQuery${apiKey ? `?key=${encodeURIComponent(apiKey)}` : ''}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'apps' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'EQUAL',
              value: { stringValue: 'published' },
            },
          },
          limit: 200,
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((row) => row && row.document && row.document.fields)
      .map((row) => {
        const fields = {};
        for (const [k, v] of Object.entries(row.document.fields || {})) {
          fields[k] = decodeFirestoreValue(v);
        }
        return fields;
      })
      .filter((app) => app.status === 'published' && app.slug && app.name);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function buildAppShareHtml(app, siteUrl) {
  const slug = String(app.slug).replace(/[^a-zA-Z0-9\-_]/g, '');
  const title = `${app.name}${app.version ? ` v${app.version}` : ''} — NEGM STORE`;
  const desc = [
    app.shortDesc || app.fullDesc || '',
    app.developer ? `المطور: ${app.developer}` : '',
    app.minAndroid ? `Android ${app.minAndroid}+` : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 260);

  const defaultBanner = `${siteUrl}og-negm-store.jpg`;
  const icon = safeHttpUrl(app.iconUrl, defaultBanner);
  const shareUrl = `${siteUrl}share/${encodeURIComponent(slug)}/`;
  const targetAppHashUrl = `../../#/app/${encodeURIComponent(slug)}`;

  const ratingCount = Number(app.ratingCount || 0);
  const ratingSum = Number(app.ratingSum || 0);
  const avgRating = ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(1)) : Number(app.editorialRating || 4.8);
  const screenshots = Array.isArray(app.screenshots)
    ? app.screenshots.map((s) => safeHttpUrl(s, '')).filter(Boolean)
    : [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: app.name,
    operatingSystem: 'Android',
    applicationCategory: app.type === 'game' ? 'GameApplication' : 'MobileApplication',
    softwareVersion: app.version || '1.0',
    description: app.shortDesc || app.fullDesc || title,
    image: icon,
    screenshot: screenshots,
    url: `${siteUrl}#/app/${encodeURIComponent(slug)}`,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    ...(ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: avgRating,
            ratingCount,
          },
        }
      : {}),
  };

  return `<!doctype html>
<html lang="ar" dir="rtl" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(desc)}" />
    <meta name="theme-color" content="#06070B" />
    <link rel="canonical" href="${escapeHtml(shareUrl)}" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="NEGM STORE" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(desc)}" />
    <meta property="og:image" content="${escapeHtml(icon)}" />
    <meta property="og:image:alt" content="${escapeHtml(app.name)}" />
    <meta property="og:url" content="${escapeHtml(shareUrl)}" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(desc)}" />
    <meta name="twitter:image" content="${escapeHtml(icon)}" />

    <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
    <meta http-equiv="refresh" content="0; url=${escapeHtml(targetAppHashUrl)}" />
    <script>
      window.location.replace(${JSON.stringify(targetAppHashUrl)});
    </script>
  </head>
  <body style="margin:0;background:#06070B;color:#F8FAFC;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;text-align:center;">
    <div style="max-width:440px;background:#0D101B;border:1px solid rgba(59,130,246,0.3);border-radius:20px;padding:28px;">
      <img src="${escapeHtml(icon)}" alt="${escapeHtml(app.name)}" style="width:92px;height:92px;border-radius:22px;object-fit:cover;margin-bottom:16px;border:1px solid rgba(255,255,255,0.12);" />
      <h1 style="font-size:22px;margin:0 0 8px;">${escapeHtml(app.name)}</h1>
      <p style="font-size:14px;color:#94A3B8;line-height:1.6;margin:0 0 20px;">${escapeHtml(desc)}</p>
      <a href="${escapeHtml(targetAppHashUrl)}" style="display:inline-block;padding:12px 24px;border-radius:12px;background:#2563EB;color:#FFFFFF;font-weight:700;text-decoration:none;">
        فتح في NEGM STORE
      </a>
    </div>
  </body>
</html>
`;
}

async function main() {
  if (!fs.existsSync(distDir)) return;

  const siteUrl = resolveSiteBaseUrl();
  const apps = await fetchPublishedApps();
  const today = new Date().toISOString().slice(0, 10);

  // Update robots.txt with exact resolved siteUrl
  fs.writeFileSync(
    path.resolve(distDir, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`,
    'utf8'
  );

  // Generate per-app share pages for rich OpenGraph previews on GitHub Pages
  const shareRoot = path.resolve(distDir, 'share');
  fs.mkdirSync(shareRoot, { recursive: true });

  for (const app of apps) {
    const slug = String(app.slug).replace(/[^a-zA-Z0-9\-_]/g, '');
    if (!slug) continue;
    const dir = path.resolve(shareRoot, slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.resolve(dir, 'index.html'), buildAppShareHtml(app, siteUrl), 'utf8');
  }

  // Generate sitemap.xml including homepage, browse, tutorials, and every app share page + images
  const urlEntries = [
    `  <url>\n    <loc>${escapeXml(siteUrl)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n    <image:image>\n      <image:loc>${escapeXml(`${siteUrl}og-negm-store.jpg`)}</image:loc>\n      <image:title>NEGM STORE</image:title>\n    </image:image>\n  </url>`,
    ...apps.map((app) => {
      const slug = encodeURIComponent(String(app.slug));
      const icon = safeHttpUrl(app.iconUrl, `${siteUrl}og-negm-store.jpg`);
      const shots = Array.isArray(app.screenshots)
        ? app.screenshots.map((s) => safeHttpUrl(s, '')).filter(Boolean).slice(0, 4)
        : [];
      const imagesXml = [icon, ...shots]
        .map(
          (img) =>
            `    <image:image>\n      <image:loc>${escapeXml(img)}</image:loc>\n      <image:title>${escapeXml(app.name)}</image:title>\n    </image:image>`
        )
        .join('\n');
      return `  <url>\n    <loc>${escapeXml(`${siteUrl}share/${slug}/`)}</loc>\n    <lastmod>${escapeXml(app.releaseDate || today)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n${imagesXml}\n  </url>`;
    }),
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlEntries.join('\n')}
</urlset>
`;

  fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
  console.log(`Generated static SEO sitemap & ${apps.length} app share card(s) for ${siteUrl}`);
}

void main();
