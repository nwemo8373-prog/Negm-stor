import type { AppEntry, Category } from '../types/store';

export interface SearchMatch {
  app: AppEntry;
  score: number;
  matchReasonAr: string;
  matchReasonEn: string;
  snippet: string;
}

export function normalizeSearchText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSnippet(text: string, tokens: string[]): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= 130) return clean;

  const normClean = normalizeSearchText(clean);
  for (const tok of tokens) {
    const idx = normClean.indexOf(tok);
    if (idx >= 0) {
      const start = Math.max(0, idx - 35);
      const end = Math.min(clean.length, start + 130);
      return `${start > 0 ? '...' : ''}${clean.slice(start, end)}${end < clean.length ? '...' : ''}`;
    }
  }
  return `${clean.slice(0, 125)}...`;
}

export function searchApps(
  apps: AppEntry[],
  rawQuery: string,
  categories: Category[]
): SearchMatch[] {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) {
    return apps.map((app) => ({
      app,
      score: 0,
      matchReasonAr: '',
      matchReasonEn: '',
      snippet: app.shortDesc,
    }));
  }

  const tokens = normQuery.split(' ').filter((t) => t.length >= 1);
  const isSiteBrandQuery =
    normQuery === 'negm' ||
    normQuery === 'negm store' ||
    normQuery === 'متجر نجم' ||
    normQuery === 'نجم ستور';

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const results: SearchMatch[] = [];

  for (const app of apps) {
    const cat = catMap.get(app.categoryId);
    const nameN = normalizeSearchText(app.name);
    const slugN = normalizeSearchText(app.slug);
    const shortN = normalizeSearchText(app.shortDesc);
    const fullN = normalizeSearchText(app.fullDesc);
    const devN = normalizeSearchText(app.developer);
    const catArN = normalizeSearchText(cat?.nameAr || '');
    const catEnN = normalizeSearchText(cat?.nameEn || '');
    const keywordsN = normalizeSearchText((app.keywords || []).join(' '));
    const featuresN = normalizeSearchText((app.features || []).join(' '));
    const versionN = normalizeSearchText(app.version);

    let score = 0;
    let reasonAr = 'تطابق ذكي';
    let reasonEn = 'Smart Match';

    if (isSiteBrandQuery) {
      score += app.featured ? 80 : 40;
      reasonAr = 'منشور في NEGM STORE';
      reasonEn = 'Published on NEGM STORE';
    }

    if (nameN === normQuery) {
      score += 140;
      reasonAr = 'تطابق تام بالاسم';
      reasonEn = 'Exact Name Match';
    } else if (nameN.startsWith(normQuery)) {
      score += 105;
      reasonAr = 'يبدأ باسم البحث';
      reasonEn = 'Name Prefix Match';
    } else if (nameN.includes(normQuery)) {
      score += 80;
      reasonAr = 'تطابق في الاسم';
      reasonEn = 'Name Match';
    }

    if (slugN.includes(normQuery)) score += 45;

    if (shortN.includes(normQuery)) {
      score += 60;
      if (score < 80) {
        reasonAr = 'تطابق في الوصف المختصر';
        reasonEn = 'Description Match';
      }
    }

    if (fullN.includes(normQuery)) {
      score += 48;
      if (score < 70) {
        reasonAr = 'تطابق في الشرح التفصيلي';
        reasonEn = 'Full Details Match';
      }
    }

    if (featuresN.includes(normQuery) || keywordsN.includes(normQuery)) {
      score += 42;
      if (score < 70) {
        reasonAr = 'تطابق في المميزات والكلمات المفتاحية';
        reasonEn = 'Feature & Tag Match';
      }
    }

    if (devN.includes(normQuery)) {
      score += 36;
      if (score < 70) {
        reasonAr = 'تطابق في اسم المطور';
        reasonEn = 'Developer Match';
      }
    }

    if (catArN.includes(normQuery) || catEnN.includes(normQuery)) {
      score += 30;
      if (score < 70) {
        reasonAr = 'تطابق في التصنيف';
        reasonEn = 'Category Match';
      }
    }

    if (versionN.includes(normQuery)) {
      score += 22;
    }

    // Multi-word token scoring across all searchable fields combined
    const combined = `${nameN} ${slugN} ${shortN} ${fullN} ${featuresN} ${keywordsN} ${devN} ${catArN} ${catEnN} ${versionN} negm store متجر نجم`;
    let matchedTokens = 0;
    for (const token of tokens) {
      if (combined.includes(token)) {
        matchedTokens++;
        if (nameN.includes(token)) score += 22;
        else if (shortN.includes(token) || fullN.includes(token)) score += 14;
        else score += 9;
      }
    }

    if (tokens.length > 1 && matchedTokens === tokens.length) {
      score += 25;
    }

    // Only accept result if full query or all tokens (or majority for long queries) match
    const thresholdMet =
      score > 0 &&
      (isSiteBrandQuery ||
        matchedTokens === tokens.length ||
        (tokens.length >= 3 && matchedTokens >= Math.ceil(tokens.length * 0.6)));

    if (thresholdMet) {
      const snippetSource = fullN.includes(normQuery) && !shortN.includes(normQuery)
        ? app.fullDesc
        : app.shortDesc || app.fullDesc;
      results.push({
        app,
        score,
        matchReasonAr: reasonAr,
        matchReasonEn: reasonEn,
        snippet: buildSnippet(snippetSource, tokens),
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || b.app.downloadsCount - a.app.downloadsCount);
}
