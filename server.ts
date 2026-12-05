import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');
const isProd = process.env.NODE_ENV === 'production';

type RateDirection = 'up' | 'down' | 'flat';

interface IbjaPurityRates {
  gold999: number;
  gold995: number;
  gold916: number;
  gold750: number;
  gold585: number;
}

interface IbjaRatesPayload {
  source: string;
  sourceUrl: string;
  date: string;
  session: 'AM' | 'PM';
  fetchedAt: string;
  perGram: IbjaPurityRates;
  changePerGram: IbjaPurityRates;
  arrows: Record<keyof IbjaPurityRates, RateDirection>;
}

function extractSpanNumber(html: string, id: string): number | null {
  const re = new RegExp(`id=["']${id}["'][^>]*>\\s*([0-9,]+(?:\\.[0-9]+)?)\\s*<`, 'i');
  const match = html.match(re);
  if (!match) return null;
  const num = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(num) && num > 0 ? num : null;
}

function extractArrowDirection(html: string, purity: string): RateDirection | null {
  const greenRe = new RegExp(`id=["']GoldRatesCompare${purity}Green["']`, 'i');
  const redRe = new RegExp(`id=["']GoldRatesCompare${purity}Red["']`, 'i');
  if (greenRe.test(html)) return 'up';
  if (redRe.test(html)) return 'down';

  const blockRe = new RegExp(`id=["']GoldRatesCompare${purity}["'][\\s\\S]{0,260}`, 'i');
  const block = html.match(blockRe)?.[0] ?? '';
  if (/green-arrow/i.test(block)) return 'up';
  if (/red-arrow/i.test(block)) return 'down';
  return null;
}

interface SessionRow {
  date: string;
  perGram: Partial<IbjaPurityRates>;
}

function parseDateKey(dateStr: string): number {
  const parts = dateStr.split('/');
  if (parts.length !== 3) return 0;
  const [dd, mm, yyyy] = parts.map(Number);
  if (!dd || !mm || !yyyy) return 0;
  return yyyy * 10000 + mm * 100 + dd;
}

function extractSessionRows(html: string, tabId: 'tab-am' | 'tab-pm'): SessionRow[] {
  const tabMatch = html.match(
    new RegExp(`id=["']${tabId}["'][\\s\\S]*?<tbody>([\\s\\S]*?)<\\/tbody>`, 'i')
  );
  if (!tabMatch) return [];

  const rows = tabMatch[1].match(/<tr>[\s\S]*?<\/tr>/gi) ?? [];
  const parsed: SessionRow[] = [];

  for (const rowHtml of rows.slice(0, 3)) {
    const dateMatch = rowHtml.match(/<strong>\s*(\d{2}\/\d{2}\/\d{4})\s*<\/strong>/i);
    if (!dateMatch) continue;

    const readCell = (label: string): number | undefined => {
      const m = rowHtml.match(
        new RegExp(`data-label=["']${label}["'][^>]*>\\s*([0-9,]+(?:\\.[0-9]+)?)\\s*<`, 'i')
      );
      if (!m) return undefined;
      const val10g = Number(m[1].replace(/,/g, ''));
      if (!Number.isFinite(val10g) || val10g <= 0) return undefined;
      return Math.round(val10g / 10);
    };

    parsed.push({
      date: dateMatch[1],
      perGram: {
        gold999: readCell('Gold 999'),
        gold995: readCell('Gold 995'),
        gold916: readCell('Gold 916'),
        gold750: readCell('Gold 750'),
        gold585: readCell('Gold 585'),
      },
    });
  }

  return parsed;
}

function extractLatestDate(html: string): string {
  const tableDateMatch = html.match(/<strong>\s*(\d{2}\/\d{2}\/\d{4})\s*<\/strong>/i);
  if (tableDateMatch) return tableDateMatch[1];
  const pdfDateMatch = html.match(/Pdf_\d+_(\d{4})(\d{2})(\d{2})/i);
  if (pdfDateMatch) {
    return `${pdfDateMatch[3]}/${pdfDateMatch[2]}/${pdfDateMatch[1]}`;
  }
  return new Date().toLocaleDateString('en-GB');
}

async function fetchIbjaFromWeb(): Promise<IbjaRatesPayload> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const resp = await fetch('https://www.ibjarates.com/', {
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FlateRateCalculator/1.0)',
        Accept: 'text/html,application/xhtml+xml',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    });
    if (!resp.ok) {
      throw new Error(`IBJA returned HTTP ${resp.status}`);
    }
    const html = await resp.text();
    const amRows = extractSessionRows(html, 'tab-am');
    const pmRows = extractSessionRows(html, 'tab-pm');
    const latestAm = amRows[0];
    const latestPm = pmRows[0];

    const amKey = latestAm ? parseDateKey(latestAm.date) : 0;
    const pmKey = latestPm ? parseDateKey(latestPm.date) : 0;
    const session: 'AM' | 'PM' = pmKey >= amKey && pmKey > 0 ? 'PM' : 'AM';
    const latestRow = session === 'PM' ? latestPm : latestAm;
    const priorRow =
      session === 'PM'
        ? latestAm && latestAm.date === latestPm?.date
          ? latestAm
          : pmRows[1] ?? latestAm
        : latestPm ?? amRows[1];

    const gold999 = extractSpanNumber(html, 'GoldRatesCompare999') ?? latestRow?.perGram.gold999 ?? null;
    const gold995 = extractSpanNumber(html, 'GoldRatesCompare995') ?? latestRow?.perGram.gold995 ?? null;
    const gold916 = extractSpanNumber(html, 'GoldRatesCompare916') ?? latestRow?.perGram.gold916 ?? null;
    const gold750 = extractSpanNumber(html, 'GoldRatesCompare750') ?? latestRow?.perGram.gold750 ?? null;
    const gold585 = extractSpanNumber(html, 'GoldRatesCompare585') ?? latestRow?.perGram.gold585 ?? null;

    if (!gold999 || !gold916) {
      throw new Error('Could not parse IBJA gold rate tags');
    }

    const perGram: IbjaPurityRates = {
      gold999,
      gold995: gold995 ?? Math.round(gold999 * 0.996),
      gold916,
      gold750: gold750 ?? Math.round(gold999 * 0.75),
      gold585: gold585 ?? Math.round(gold999 * 0.585),
    };

    const computeChange = (key: keyof IbjaPurityRates): number => {
      const prevVal = priorRow?.perGram[key];
      if (typeof prevVal === 'number' && prevVal > 0) {
        return perGram[key] - prevVal;
      }
      return 0;
    };

    const changePerGram: IbjaPurityRates = {
      gold999: computeChange('gold999'),
      gold995: computeChange('gold995'),
      gold916: computeChange('gold916'),
      gold750: computeChange('gold750'),
      gold585: computeChange('gold585'),
    };

    const resolveDir = (purity: string, key: keyof IbjaPurityRates): RateDirection => {
      const arrow = extractArrowDirection(html, purity);
      if (arrow) return arrow;
      if (changePerGram[key] > 0) return 'up';
      if (changePerGram[key] < 0) return 'down';
      return 'flat';
    };

    return {
      source: 'ibjarates.com',
      sourceUrl: 'https://www.ibjarates.com/',
      date: latestRow?.date || extractLatestDate(html),
      session,
      fetchedAt: new Date().toISOString(),
      perGram,
      changePerGram,
      arrows: {
        gold999: resolveDir('999', 'gold999'),
        gold995: resolveDir('995', 'gold995'),
        gold916: resolveDir('916', 'gold916'),
        gold750: resolveDir('750', 'gold750'),
        gold585: resolveDir('585', 'gold585'),
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');

  app.get('/api/ibja-rates', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    try {
      const data = await fetchIbjaFromWeb();
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch IBJA rates';
      res.status(502).json({ error: message });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
