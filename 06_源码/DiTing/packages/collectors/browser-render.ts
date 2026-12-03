import { chromium } from 'playwright';
import { assertPublicUrl, fetchText } from './network.js';

/** Render a public article in-process. Every browser network request is routed
 * through the DNS-pinned native fetcher; Chromium itself never reaches out. */
export async function renderPublicArticle(
  url: string,
  signal: AbortSignal,
  pageFetcher: typeof fetchText = fetchText,
  validate: typeof assertPublicUrl = assertPublicUrl,
) {
  const original = await validate(url), origin = original.url.origin;
  const browser = await chromium.launch({ headless: true, timeout: 10000 });
  let requests = 0, blocked = 0, bytes = 0;
  const context = await browser.newContext({ javaScriptEnabled: true, serviceWorkers: 'block', acceptDownloads: false });
  const abort = () => { void browser.close().catch(() => {}); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    await context.route('**/*', async route => {
      const target = route.request().url();
      try {
        if (route.request().method() !== 'GET' || !/^https?:\/\//i.test(target) || new URL(target).origin !== origin || requests >= 10) {
          blocked++; await route.abort(); return;
        }
        requests++;
        const response = await pageFetcher(target, signal, true, { allowedOrigins: [origin] });
        bytes += Buffer.byteLength(response.text);
        if (bytes > 2_000_000) throw new Error('动态渲染总响应超过 2MB 上限');
        const type = String(response.headers?.['content-type'] || 'text/html').split(';')[0];
        // fetchText has already decoded the source to a JS string; Playwright
        // encodes that body as UTF-8, so declare UTF-8 even for GBK origins.
        await route.fulfill({ status: 200, contentType: `${type}; charset=utf-8`, body: response.text });
      } catch { blocked++; await route.abort().catch(() => {}); }
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(1200);
    if (new URL(page.url()).origin !== origin) throw new Error('动态渲染跳转到原始域名之外');
    const html = await page.content();
    if (!html.trim()) throw new Error('动态渲染未取得 HTML');
    return { html, url: page.url(), requests, blocked, bytes };
  } finally {
    signal.removeEventListener('abort', abort);
    await browser.close().catch(() => {});
  }
}
