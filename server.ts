import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT) || 3000;
const PLATE_REGEX = /^(?:[A-Z]{3}[0-9][A-Z][0-9]{2}|[A-Z]{3}[0-9]{4})$/;
const DIGITS_REGEX = /^\d{1,8}$/;
const FIPE_YEAR_REGEX = /^\d{4}-\d{1,2}$/;

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

interface FipeOption {
  code: string;
  name: string;
}

const plateCache = new Map<string, CacheEntry>();
const fipeCache = new Map<string, CacheEntry>();

const PLATE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FIPE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function getCached(store: Map<string, CacheEntry>, key: string): unknown | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(store: Map<string, CacheEntry>, key: string, data: unknown, ttlMs: number): void {
  if (store.size > 500) {
    const firstKey = store.keys().next().value;
    if (firstKey) store.delete(firstKey);
  }
  store.set(key, { expiresAt: Date.now() + ttlMs, data });
}

async function fetchJsonWithTimeout(
  url: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: Headers; body: unknown }> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      ...headers,
    },
    signal: AbortSignal.timeout(9000),
  });

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text };
    }
  }

  return {
    status: response.status,
    headers: response.headers,
    body,
  };
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim();
}

function canonicalBrandName(raw: string): string {
  const upper = raw.trim().toUpperCase();
  if (upper === 'VW' || upper.startsWith('VW -') || upper.startsWith('VW/')) {
    return 'volkswagen';
  }
  if (upper === 'GM' || upper.includes('GM - CHEVROLET') || upper === 'GM/CHEVROLET') {
    return 'chevrolet';
  }
  if (upper === 'M.BENZ' || upper === 'MERCEDES BENZ' || upper === 'MERCEDES-BENZ') {
    return 'mercedes-benz';
  }
  return normalizeText(raw);
}

function parsePlateYear(rawYear: unknown, rawModelYear: unknown): number | null {
  const extractYear = (val: unknown): number | null => {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.trunc(val);
    if (typeof val === 'string') {
      const matches = val.match(/\b(19\d{2}|20\d{2})\b/g);
      if (matches && matches.length > 0) {
        return Number.parseInt(matches[matches.length - 1], 10);
      }
    }
    return null;
  };
  return extractYear(rawModelYear) ?? extractYear(rawYear);
}

async function fetchFipeBrands(): Promise<FipeOption[] | null> {
  const cacheKey = 'brands';
  const cached = getCached(fipeCache, cacheKey);
  if (cached) return cached as FipeOption[];

  const upstream = await fetchJsonWithTimeout('https://fipe.parallelum.com.br/api/v2/cars/brands');
  if (upstream.status === 200 && Array.isArray(upstream.body)) {
    const list = upstream.body as FipeOption[];
    setCached(fipeCache, cacheKey, list, FIPE_CACHE_TTL_MS);
    return list;
  }

  const brasilUpstream = await fetchJsonWithTimeout(
    'https://brasilapi.com.br/api/fipe/marcas/v1/carros'
  );
  if (brasilUpstream.status === 200 && Array.isArray(brasilUpstream.body)) {
    const mapped = brasilUpstream.body.map((item: { nome?: string; valor?: string }) => ({
      code: String(item.valor ?? ''),
      name: String(item.nome ?? ''),
    }));
    setCached(fipeCache, cacheKey, mapped, FIPE_CACHE_TTL_MS);
    return mapped;
  }

  return null;
}

async function fetchFipeModels(brandCode: string): Promise<FipeOption[] | null> {
  const cacheKey = `models:${brandCode}`;
  const cached = getCached(fipeCache, cacheKey);
  if (cached) return cached as FipeOption[];

  const upstream = await fetchJsonWithTimeout(
    `https://fipe.parallelum.com.br/api/v2/cars/brands/${encodeURIComponent(brandCode)}/models`
  );
  if (upstream.status === 200 && Array.isArray(upstream.body)) {
    const list = upstream.body as FipeOption[];
    setCached(fipeCache, cacheKey, list, FIPE_CACHE_TTL_MS);
    return list;
  }

  const brasilUpstream = await fetchJsonWithTimeout(
    `https://brasilapi.com.br/api/fipe/veiculos/v1/carros/${encodeURIComponent(brandCode)}`
  );
  if (brasilUpstream.status === 200 && Array.isArray(brasilUpstream.body)) {
    const mapped = brasilUpstream.body.map((item: { modelo?: string; valor?: string }) => ({
      code: String(item.valor ?? ''),
      name: String(item.modelo ?? ''),
    }));
    setCached(fipeCache, cacheKey, mapped, FIPE_CACHE_TTL_MS);
    return mapped;
  }

  return null;
}

async function fetchFipeYears(brandCode: string, modelCode: string): Promise<FipeOption[] | null> {
  const cacheKey = `years:${brandCode}:${modelCode}`;
  const cached = getCached(fipeCache, cacheKey);
  if (cached) return cached as FipeOption[];

  const upstream = await fetchJsonWithTimeout(
    `https://fipe.parallelum.com.br/api/v2/cars/brands/${encodeURIComponent(brandCode)}/models/${encodeURIComponent(modelCode)}/years`
  );
  if (upstream.status === 200 && Array.isArray(upstream.body)) {
    const list = upstream.body as FipeOption[];
    setCached(fipeCache, cacheKey, list, FIPE_CACHE_TTL_MS);
    return list;
  }

  return null;
}

async function fetchFipeDetail(
  brandCode: string,
  modelCode: string,
  yearCode: string
): Promise<Record<string, unknown> | null> {
  const cacheKey = `detail:${brandCode}:${modelCode}:${yearCode}`;
  const cached = getCached(fipeCache, cacheKey);
  if (cached) return cached as Record<string, unknown>;

  const upstream = await fetchJsonWithTimeout(
    `https://fipe.parallelum.com.br/api/v2/cars/brands/${encodeURIComponent(brandCode)}/models/${encodeURIComponent(modelCode)}/years/${encodeURIComponent(yearCode)}`
  );
  if (upstream.status === 200 && upstream.body && typeof upstream.body === 'object') {
    const detail = upstream.body as Record<string, unknown>;
    setCached(fipeCache, cacheKey, detail, FIPE_CACHE_TTL_MS);
    return detail;
  }

  return null;
}

function matchBrandOption(brandRaw: string, brands: FipeOption[]): FipeOption | null {
  const target = canonicalBrandName(brandRaw);
  const rawNorm = normalizeText(brandRaw);
  if (!target && !rawNorm) return null;

  let best: { option: FipeOption; score: number } | null = null;
  for (const option of brands) {
    const optCanon = canonicalBrandName(option.name);
    const optNorm = normalizeText(option.name);
    let score = 0;

    if (optCanon === target || optNorm === rawNorm) {
      score = 100;
    } else if (optCanon.includes(target) || target.includes(optCanon)) {
      score = 70;
    } else {
      const targetWords = target.split(' ').filter((w) => w.length >= 2);
      const optWords = new Set(optNorm.split(' '));
      const overlap = targetWords.filter((w) => optWords.has(w)).length;
      if (overlap > 0) score = overlap * 20;
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { option, score };
    }
  }
  return best ? best.option : null;
}

function matchModelOptions(modelRaw: string, models: FipeOption[], maxResults = 2): FipeOption[] {
  const norm = normalizeText(modelRaw);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter((t) => t.length >= 2 || /\d/.test(t));
  const primary = rawTokens[0] || '';
  const compactPrimary = primary.replace(/\./g, '');
  const genericTokens = new Set(['flex', '4p', '2p', '5p', 'aut', 'mec', 'mt', 'at', 'cvt']);

  const scored: { option: FipeOption; score: number }[] = [];
  for (const option of models) {
    const optNorm = normalizeText(option.name);
    const optTokens = optNorm.split(' ');
    const optSet = new Set(optTokens);
    const optCompact = optNorm.replace(/[\s.]+/g, '');
    let score = 0;

    if (optNorm === norm) score += 100;
    if (
      compactPrimary &&
      (optTokens[0]?.replace(/\./g, '') === compactPrimary || optCompact.startsWith(compactPrimary))
    ) {
      score += 20;
    } else if (primary && optSet.has(primary)) {
      score += 12;
    }

    for (let i = 1; i < rawTokens.length; i += 1) {
      const token = rawTokens[i];
      if (optSet.has(token) || optNorm.includes(token)) {
        score += /\d/.test(token) ? 8 : genericTokens.has(token) ? 2 : 6;
      }
    }

    if (score >= 12) scored.push({ option, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((s) => s.option);
}

function matchYearOption(
  targetYear: number | null,
  fuelRaw: string,
  years: FipeOption[]
): FipeOption | null {
  if (years.length === 0) return null;
  const fuelNorm = normalizeText(fuelRaw);
  const preferredSuffix = fuelNorm.includes('diesel')
    ? '-3'
    : fuelNorm.includes('alcool') || fuelNorm.includes('etanol')
      ? '-2'
      : '-1';

  const pool = years.filter((y) => !y.code.startsWith('32000'));
  const candidates = pool.length > 0 ? pool : years;

  if (!targetYear) return candidates[0] ?? null;

  const exact = candidates.filter((y) => y.code.startsWith(`${targetYear}-`));
  if (exact.length > 0) {
    return exact.find((y) => y.code.endsWith(preferredSuffix)) ?? exact[0];
  }

  const adjacent = candidates.filter(
    (y) => y.code.startsWith(`${targetYear - 1}-`) || y.code.startsWith(`${targetYear + 1}-`)
  );
  if (adjacent.length > 0) {
    return adjacent.find((y) => y.code.endsWith(preferredSuffix)) ?? adjacent[0];
  }

  return null;
}

async function enrichPlateFipePrices(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const rawFipeList = Array.isArray(payload.fipePrices) ? payload.fipePrices : [];
  const targetYear = parsePlateYear(payload.year, payload.modelYear);

  // 1. Enrich any codeFipe entries missing a price via BrasilAPI
  if (rawFipeList.length > 0) {
    const enriched = await Promise.all(
      rawFipeList.map(async (entry) => {
        if (!entry || typeof entry !== 'object') return entry;
        const obj = { ...(entry as Record<string, unknown>) };
        const hasPrice =
          (typeof obj.price === 'string' && obj.price.trim().length > 0) ||
          (typeof obj.price === 'number' && obj.price > 0);
        const codeFipe = typeof obj.codeFipe === 'string' ? obj.codeFipe.trim() : '';

        if (!hasPrice && codeFipe) {
          try {
            const brasil = await fetchJsonWithTimeout(
              `https://brasilapi.com.br/api/fipe/preco/v1/${encodeURIComponent(codeFipe)}`
            );
            if (brasil.status === 200 && Array.isArray(brasil.body) && brasil.body.length > 0) {
              const rows = brasil.body as Record<string, unknown>[];
              const yearMatch =
                (targetYear
                  ? rows.find((r) => Number(r.anoModelo) === targetYear)
                  : undefined) ?? rows[0];
              if (yearMatch && typeof yearMatch.valor === 'string') {
                obj.price = yearMatch.valor;
                if (!obj.model && typeof yearMatch.modelo === 'string') {
                  obj.model = yearMatch.modelo;
                }
              }
            }
          } catch {
            // Keep partial match cleanly
          }
        }
        return obj;
      })
    );

    const withValidPrice = enriched.some(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).price === 'string' &&
        ((item as Record<string, unknown>).price as string).trim().length > 0
    );
    if (withValidPrice) {
      return { ...payload, fipePrices: enriched };
    }
  }

  // 2. If plate API returned brand/model/year without FIPE prices, auto-resolve from FIPE catalog
  const brand = typeof payload.brand === 'string' ? payload.brand.trim() : '';
  const model = typeof payload.model === 'string' ? payload.model.trim() : '';
  const fuel = typeof payload.fuel === 'string' ? payload.fuel.trim() : '';
  if (!brand || !model) return payload;

  try {
    const brands = await fetchFipeBrands();
    if (!brands) return payload;

    const brandOption = matchBrandOption(brand, brands);
    if (!brandOption) return payload;

    const models = await fetchFipeModels(brandOption.code);
    if (!models) return payload;

    const candidateModels = matchModelOptions(model, models, 2);
    if (candidateModels.length === 0) return payload;

    const resolvedMatches: Record<string, unknown>[] = [];
    for (const candidateModel of candidateModels) {
      const years = await fetchFipeYears(brandOption.code, candidateModel.code);
      if (!years) continue;
      const yearOption = matchYearOption(targetYear, fuel, years);
      if (!yearOption) continue;
      const detail = await fetchFipeDetail(brandOption.code, candidateModel.code, yearOption.code);
      if (detail && typeof detail.price === 'string' && detail.price.trim()) {
        resolvedMatches.push({
          codeFipe: typeof detail.codeFipe === 'string' ? detail.codeFipe : '',
          model: typeof detail.model === 'string' ? detail.model : candidateModel.name,
          price: detail.price,
        });
      }
    }

    if (resolvedMatches.length > 0) {
      return {
        ...payload,
        fipePrices: resolvedMatches,
      };
    }
  } catch {
    // Non-blocking fallback
  }

  return payload;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/plates/:plate', async (req, res) => {
    const cleanPlate = String(req.params.plate || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');

    if (!PLATE_REGEX.test(cleanPlate)) {
      res.status(400).json({
        error: 'INVALID_PLATE',
        message: 'Informe uma placa válida no formato antigo (ABC1234) ou Mercosul (BRA2E19).',
      });
      return;
    }

    const cached = getCached(plateCache, cleanPlate);
    if (cached) {
      res.json({ ...(cached as Record<string, unknown>), cached: true });
      return;
    }

    const token = process.env.FIPE_PLATE_API_TOKEN?.trim();
    const requestHeaders: Record<string, string> = {};
    if (token) {
      requestHeaders['X-Subscription-Token'] = token;
    }

    try {
      const upstreamUrl = `https://fipe.parallelum.com.br/api/v2/plates/${encodeURIComponent(cleanPlate)}`;
      const upstream = await fetchJsonWithTimeout(upstreamUrl, requestHeaders);

      if (upstream.status === 200 && upstream.body && typeof upstream.body === 'object') {
        const quotaHeader = upstream.headers.get('x-plate-quota-remaining');
        const quotaRemaining = quotaHeader !== null ? Number.parseInt(quotaHeader, 10) : null;
        const basePayload: Record<string, unknown> = {
          ...(upstream.body as Record<string, unknown>),
          quotaRemaining: Number.isFinite(quotaRemaining) ? quotaRemaining : null,
        };
        const enrichedPayload = await enrichPlateFipePrices(basePayload);
        setCached(plateCache, cleanPlate, enrichedPayload, PLATE_CACHE_TTL_MS);
        res.json(enrichedPayload);
        return;
      }

      if (upstream.status === 404) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'Placa não localizada na base pública. Você pode preencher pela Tabela FIPE abaixo.',
        });
        return;
      }

      if (upstream.status === 429) {
        res.status(429).json({
          error: 'QUOTA_EXCEEDED',
          message:
            'Limite gratuito de consultas por placa atingido no momento. Use a busca pela Tabela FIPE abaixo.',
        });
        return;
      }

      res.status(502).json({
        error: 'UPSTREAM_ERROR',
        message: 'Não foi possível consultar a placa agora. Use a busca pela Tabela FIPE abaixo.',
      });
    } catch {
      res.status(502).json({
        error: 'UPSTREAM_ERROR',
        message: 'Tempo limite excedido ao consultar a placa. Use a busca pela Tabela FIPE abaixo.',
      });
    }
  });

  app.get('/api/fipe/brands', async (_req, res) => {
    try {
      const brands = await fetchFipeBrands();
      if (brands) {
        res.json(brands);
        return;
      }
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Tabela FIPE indisponível.' });
    } catch {
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Tabela FIPE indisponível.' });
    }
  });

  app.get('/api/fipe/brands/:brandCode/models', async (req, res) => {
    const brandCode = String(req.params.brandCode || '').trim();
    if (!DIGITS_REGEX.test(brandCode)) {
      res.status(400).json({ error: 'INVALID_BRAND', message: 'Código de marca inválido.' });
      return;
    }

    try {
      const models = await fetchFipeModels(brandCode);
      if (models) {
        res.json(models);
        return;
      }
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Não foi possível carregar modelos.' });
    } catch {
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Não foi possível carregar modelos.' });
    }
  });

  app.get('/api/fipe/brands/:brandCode/models/:modelCode/years', async (req, res) => {
    const brandCode = String(req.params.brandCode || '').trim();
    const modelCode = String(req.params.modelCode || '').trim();
    if (!DIGITS_REGEX.test(brandCode) || !DIGITS_REGEX.test(modelCode)) {
      res.status(400).json({ error: 'INVALID_PARAMS', message: 'Parâmetros FIPE inválidos.' });
      return;
    }

    try {
      const years = await fetchFipeYears(brandCode, modelCode);
      if (years) {
        res.json(years);
        return;
      }
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Não foi possível carregar anos.' });
    } catch {
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Não foi possível carregar anos.' });
    }
  });

  app.get('/api/fipe/brands/:brandCode/models/:modelCode/years/:yearCode', async (req, res) => {
    const brandCode = String(req.params.brandCode || '').trim();
    const modelCode = String(req.params.modelCode || '').trim();
    const yearCode = String(req.params.yearCode || '').trim();
    if (
      !DIGITS_REGEX.test(brandCode) ||
      !DIGITS_REGEX.test(modelCode) ||
      !FIPE_YEAR_REGEX.test(yearCode)
    ) {
      res.status(400).json({ error: 'INVALID_PARAMS', message: 'Parâmetros FIPE inválidos.' });
      return;
    }

    try {
      const detail = await fetchFipeDetail(brandCode, modelCode, yearCode);
      if (detail) {
        res.json(detail);
        return;
      }
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Não foi possível obter valor FIPE.' });
    } catch {
      res.status(502).json({ error: 'FIPE_UNAVAILABLE', message: 'Não foi possível obter valor FIPE.' });
    }
  });

  const isDev = process.env.NODE_ENV === 'development';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AutoLaByte server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
