import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { test, expect } from '@playwright/test';
import { skipOnboardingIfOpen } from './helpers/onboarding.js';

const ROOT_DIR = process.cwd();
const INDEX_HTML_PATH = path.resolve(ROOT_DIR, 'index.html');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const DIST_INDEX_HTML_PATH = path.resolve(DIST_DIR, 'index.html');
const PUBLIC_HEADERS_PATH = path.resolve(ROOT_DIR, 'public', '_headers');
const DIST_HEADERS_PATH = path.resolve(DIST_DIR, '_headers');

function extractScriptTags(html) {
  const tags = [];
  const regex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    tags.push({
      attrs: match[1] || '',
      body: (match[2] || '').trim()
    });
  }
  return tags;
}

function parseHeadersFile(content) {
  const blocks = new Map();
  let currentRoute = null;

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t')) {
      currentRoute = trimmed;
      if (!blocks.has(currentRoute)) {
        blocks.set(currentRoute, new Map());
      }
    } else if (currentRoute) {
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx !== -1) {
        const name = trimmed.slice(0, colonIdx).trim().toLowerCase();
        const value = trimmed.slice(colonIdx + 1).trim();
        blocks.get(currentRoute).set(name, value);
      }
    }
  }

  return blocks;
}

function parseCspDirectives(cspValue) {
  const directives = new Map();
  for (const part of String(cspValue || '').split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const tokens = trimmed.split(/\s+/);
    directives.set(tokens[0].toLowerCase(), tokens.slice(1).map((t) => t.toLowerCase()));
  }
  return directives;
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.html') return 'text/html; charset=utf-8';
  if (ext === '.js' || ext === '.mjs') return 'application/javascript; charset=utf-8';
  if (ext === '.css') return 'text/css; charset=utf-8';
  if (ext === '.json') return 'application/json; charset=utf-8';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.png') return 'image/png';
  return 'application/octet-stream';
}

function startStaticDistServer(headersBlock) {
  const securityHeaders = {};
  for (const [k, v] of headersBlock.entries()) {
    if (k !== 'strict-transport-security') {
      securityHeaders[k] = v;
    }
  }

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const relPath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
    const safePath = path.resolve(DIST_DIR, relPath);

    if (!safePath.startsWith(DIST_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', ...securityHeaders });
      res.end('Not found');
      return;
    }

    res.writeHead(200, {
      'content-type': getContentType(safePath),
      ...securityHeaders
    });
    fs.createReadStream(safePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

test.describe('Project Tandem — Infrastructure Hardening, CSP & Zero-Backend E2E Suite', () => {
  test.beforeAll(() => {
    if (!fs.existsSync(DIST_INDEX_HTML_PATH) || !fs.existsSync(DIST_HEADERS_PATH)) {
      execSync('npx vite build', { cwd: ROOT_DIR, stdio: 'pipe' });
    }
  });

  test('INFRA-01: Source index.html and built dist/index.html contain zero inline <script> tags', () => {
    for (const htmlPath of [INDEX_HTML_PATH, DIST_INDEX_HTML_PATH]) {
      expect(fs.existsSync(htmlPath)).toBe(true);
      const html = fs.readFileSync(htmlPath, 'utf8');
      const scriptTags = extractScriptTags(html);

      expect(scriptTags.length).toBeGreaterThan(0);
      for (const tag of scriptTags) {
        expect(tag.attrs).toMatch(/\btype\s*=\s*["']module["']/i);
        expect(tag.attrs).toMatch(/\bsrc\s*=\s*["'][^"']+["']/i);
        expect(tag.body).toBe('');
      }
    }

    const privacyHtml = fs.readFileSync(path.resolve(ROOT_DIR, 'public', 'privacy.html'), 'utf8');
    expect(extractScriptTags(privacyHtml)).toHaveLength(0);

    const termsHtml = fs.readFileSync(path.resolve(ROOT_DIR, 'public', 'terms.html'), 'utf8');
    expect(extractScriptTags(termsHtml)).toHaveLength(0);
    expect(termsHtml).not.toMatch(/<script\b/i);
  });

  test('INFRA-02: public/_headers and dist/_headers enforce HSTS, strict CSP without unsafe-inline, form-action, and /sw.js max-age=0', () => {
    expect(fs.existsSync(PUBLIC_HEADERS_PATH)).toBe(true);
    expect(fs.existsSync(DIST_HEADERS_PATH)).toBe(true);

    const publicRaw = fs.readFileSync(PUBLIC_HEADERS_PATH, 'utf8');
    const distRaw = fs.readFileSync(DIST_HEADERS_PATH, 'utf8');
    expect(distRaw).toBe(publicRaw);

    for (const raw of [publicRaw, distRaw]) {
      const blocks = parseHeadersFile(raw);
      const rootHeaders = blocks.get('/*');
      const swHeaders = blocks.get('/sw.js');

      expect(rootHeaders).toBeDefined();
      expect(swHeaders).toBeDefined();

      const hsts = rootHeaders.get('strict-transport-security') || '';
      expect(hsts).toContain('max-age=31536000');
      expect(hsts).toContain('includeSubDomains');
      expect(hsts).toContain('preload');

      expect(rootHeaders.get('x-frame-options')).toBe('DENY');
      expect(rootHeaders.get('x-content-type-options')).toBe('nosniff');
      expect(rootHeaders.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(rootHeaders.get('permissions-policy')).toBe(
        'camera=(), microphone=(self), geolocation=()'
      );

      const csp = rootHeaders.get('content-security-policy') || '';
      const directives = parseCspDirectives(csp);

      expect(directives.get('default-src')).toEqual(["'self'"]);
      expect(directives.get('script-src')).toEqual(["'self'"]);
      expect(directives.get('script-src')).not.toContain("'unsafe-inline'");
      expect(directives.get('script-src')).not.toContain("'unsafe-eval'");
      expect(directives.get('form-action')).toEqual(["'self'"]);
      expect(directives.get('object-src')).toEqual(["'none'"]);
      expect(directives.get('base-uri')).toEqual(["'self'"]);
      expect(directives.get('frame-ancestors')).toEqual(["'none'"]);
      expect(directives.get('connect-src')).toEqual(["'self'"]);

      const swCacheControl = swHeaders.get('cache-control') || '';
      expect(swCacheControl).toContain('max-age=0');
      expect(swCacheControl).toContain('must-revalidate');
    }
  });

  test('INFRA-03: Normal app navigation across overview, income, expenses, and scenario triggers zero external fetch/XHR calls', async ({ page }) => {
    const pageErrors = [];
    const consoleErrors = [];
    const recordedRequests = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => {
      recordedRequests.push({
        url: req.url(),
        resourceType: req.resourceType(),
        method: req.method()
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await skipOnboardingIfOpen(page);
    const localOrigin = new URL(page.url()).origin;

    // 1. Overview tab + interactive savings adjustment
    await expect(page.locator('.hero-hero-number')).toBeVisible();

    // 2. Income tab + interactive salary update
    await page.locator('.sidebar-nav-item:has-text("Income")').click();
    const salaryInput = page.locator('input[type="number"]').first();
    await expect(salaryInput).toBeVisible();
    await salaryInput.fill('145000');

    // 3. Expenses tab
    await page.locator('.sidebar-nav-item:has-text("Expenses")').click();
    await expect(page.locator('.expenses-total-amt')).toBeVisible();

    // 4. What-if scenario tab + preset toggle
    await page.locator('.sidebar-nav-item:has-text("What-if")').click();
    await expect(page.locator('section[aria-label*="What-If"]')).toBeVisible();
    await page.locator('.cat-filter-btn:has-text("Parental leave")').click();
    await expect(page.locator('.cashflow-flow-list')).toBeVisible();

    // Return to Overview and open/close utility modals
    await page.locator('.sidebar-nav-item:has-text("Overview")').click();
    await expect(page.locator('.hero-hero-number')).toBeVisible();

    await page.locator('.sidebar-meta-btn:has-text("Export")').click();
    await expect(page.locator('.modal-content')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.locator('.sidebar-meta-btn:has-text("ATO Rates & Math")').click();
    await expect(page.locator('.modal-title:has-text("ATO Tax Rates & Financial Assumptions")')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.locator('.sidebar-meta-btn:has-text("Feedback & Ideas")').click();
    await expect(page.locator('.modal-title:has-text("Shape Project Tandem")')).toBeVisible();
    await page.keyboard.press('Escape');

    // Verify ZERO external fetch / XHR / WebSocket / EventSource / Beacon / Script requests
    const runtimeNetworkTypes = new Set(['fetch', 'xhr', 'websocket', 'eventsource', 'beacon', 'ping', 'script']);
    const externalRuntimeCalls = recordedRequests.filter((req) => {
      if (!runtimeNetworkTypes.has(req.resourceType)) return false;
      return new URL(req.url).origin !== localOrigin;
    });
    expect(externalRuntimeCalls).toEqual([]);

    // Any fetch or xhr call at all must strictly target the local origin
    const externalFetchOrXhr = recordedRequests.filter(
      (req) => (req.resourceType === 'fetch' || req.resourceType === 'xhr') && new URL(req.url).origin !== localOrigin
    );
    expect(externalFetchOrXhr).toEqual([]);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('INFRA-04: Production dist/ bundle runs under live enforced _headers CSP without securitypolicyviolation', async ({ page }) => {
    const blocks = parseHeadersFile(fs.readFileSync(DIST_HEADERS_PATH, 'utf8'));
    const { server, baseUrl } = await startStaticDistServer(blocks.get('/*'));

    const pageErrors = [];
    const consoleErrors = [];
    const externalFetchOrXhr = [];

    try {
      await page.addInitScript(() => {
        window.__cspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          window.__cspViolations.push({
            violatedDirective: event.violatedDirective,
            effectiveDirective: event.effectiveDirective,
            blockedURI: event.blockedURI
          });
        });
      });

      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('request', (req) => {
        const type = req.resourceType();
        if (type === 'fetch' || type === 'xhr') {
          if (new URL(req.url()).origin !== baseUrl) {
            externalFetchOrXhr.push({ url: req.url(), type });
          }
        }
      });

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(baseUrl);
      await skipOnboardingIfOpen(page);
      await expect(page.locator('.hero-hero-number')).toBeVisible();

      await page.locator('.sidebar-nav-item:has-text("Income")').click();
      await expect(page.locator('input[type="number"]').first()).toBeVisible();

      await page.locator('.sidebar-nav-item:has-text("Expenses")').click();
      await expect(page.locator('.expenses-total-amt')).toBeVisible();

      await page.locator('.sidebar-nav-item:has-text("What-if")').click();
      await expect(page.locator('section[aria-label*="What-If"]')).toBeVisible();

      const cspViolations = await page.evaluate(() => window.__cspViolations || []);
      expect(cspViolations).toEqual([]);
      expect(externalFetchOrXhr).toEqual([]);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('INFRA-05: public and built dist/.well-known/assetlinks.json match, pass Digital Asset Links format, and serve with HTTP 200', async ({ request }) => {
    const publicAssetLinksPath = path.resolve(ROOT_DIR, 'public', '.well-known', 'assetlinks.json');
    const distAssetLinksPath = path.resolve(DIST_DIR, '.well-known', 'assetlinks.json');

    expect(fs.existsSync(publicAssetLinksPath)).toBe(true);
    expect(fs.existsSync(distAssetLinksPath)).toBe(true);

    const publicRaw = fs.readFileSync(publicAssetLinksPath, 'utf8');
    const distRaw = fs.readFileSync(distAssetLinksPath, 'utf8');
    expect(distRaw).toBe(publicRaw);

    const blocks = parseHeadersFile(fs.readFileSync(DIST_HEADERS_PATH, 'utf8'));
    const { server, baseUrl } = await startStaticDistServer(blocks.get('/*'));

    try {
      const response = await request.get(`${baseUrl}/.well-known/assetlinks.json`);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toContain('application/json');

      const parsed = await response.json();
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.map((item) => item?.target?.package_name)).toEqual([
        'app.pages.project_tandem.twa',
        'dev.pages.project_tandem.twa'
      ]);

      const sha256Pattern = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
      for (const entry of parsed) {
        expect(entry.relation).toEqual(['delegate_permission/common.handle_all_urls']);
        expect(entry.target.namespace).toBe('android_app');
        expect(entry.target.sha256_cert_fingerprints.length).toBeGreaterThan(0);
        for (const fp of entry.target.sha256_cert_fingerprints) {
          expect(fp).toMatch(sha256Pattern);
        }
        expect(new Set(entry.target.sha256_cert_fingerprints).size).toBe(
          entry.target.sha256_cert_fingerprints.length
        );
      }
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('INFRA-06: GET /robots.txt, /sitemap.xml, and /og-card.png return valid SEO assets and index.html loads non-blocking Google Fonts without inline onload', async ({ request }) => {
    const robotsRes = await request.get('/robots.txt');
    expect(robotsRes.status()).toBe(200);
    const robotsContentType = robotsRes.headers()['content-type'] || '';
    expect(robotsContentType).not.toContain('text/html');

    const robotsBody = await robotsRes.text();
    expect(robotsBody).toContain('User-agent: *');
    expect(robotsBody).toContain('Allow: /');
    expect(robotsBody).toContain('Sitemap: https://projecttandem.app/sitemap.xml');
    expect(robotsBody).not.toMatch(/<!doctype\s+html|<html/i);

    const sitemapRes = await request.get('/sitemap.xml');
    expect(sitemapRes.status()).toBe(200);
    const sitemapBody = await sitemapRes.text();
    expect(sitemapBody).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(sitemapBody).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(sitemapBody).toContain('<loc>https://projecttandem.app/</loc>');
    expect(sitemapBody).toContain('<loc>https://projecttandem.app/privacy.html</loc>');
    expect(sitemapBody).toContain('<loc>https://projecttandem.app/terms.html</loc>');

    const ogCardRes = await request.get('/og-card.png');
    expect(ogCardRes.status()).toBe(200);
    expect(ogCardRes.headers()['content-type'] || '').toContain('image/png');
    const ogBuf = await ogCardRes.body();
    expect(ogBuf.length).toBeGreaterThan(1000);
    expect(ogBuf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(ogBuf.readUInt32BE(16)).toBe(1200);
    expect(ogBuf.readUInt32BE(20)).toBe(630);

    const indexHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    const fontsLinkMatch = indexHtml.match(/<link\b[^>]*\bid=["']google-fonts-stylesheet["'][^>]*>/i);
    expect(fontsLinkMatch).not.toBeNull();
    expect(fontsLinkMatch[0]).toMatch(/\bmedia=["']print["']/i);
    expect(fontsLinkMatch[0]).not.toMatch(/\bonload\s*=/i);
  });

  test('INFRA-07: GET /privacy.html returns HTTP 200 with Editorial Warm Paper theme, non-advice notice, zero scripts, and clean mobile layout', async ({
    page,
    request
  }) => {
    const res = await request.get('/privacy.html');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type'] || '').toContain('text/html');

    const html = await res.text();
    expect(extractScriptTags(html)).toHaveLength(0);
    expect(html).not.toMatch(/<script\b/i);
    expect(html).toContain('#F6F4EF');
    expect(html).toContain('Not Personal Financial, Superannuation, Credit, or Tax Advice');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/privacy.html');

    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#F6F4EF');
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    const backLink = page.locator('a[href="/"]');
    await expect(backLink).toBeVisible();
    await backLink.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.hero-hero-number')).toBeVisible();
  });

  test('INFRA-08: GET /terms.html returns HTTP 200 with Editorial Warm Paper theme, ACL & non-advice notice, zero scripts, viewport-fit=cover, and clean mobile layout', async ({
    page,
    request
  }) => {
    // Assert index.html and dist/index.html include viewport-fit=cover for Android 15/16 edge-to-edge
    for (const htmlPath of [INDEX_HTML_PATH, DIST_INDEX_HTML_PATH]) {
      const htmlContent = fs.readFileSync(htmlPath, 'utf8');
      expect(htmlContent).toMatch(/<meta\b[^>]*name=["']viewport["'][^>]*viewport-fit=cover/i);
    }

    const res = await request.get('/terms.html');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type'] || '').toContain('text/html');

    const html = await res.text();
    expect(extractScriptTags(html)).toHaveLength(0);
    expect(html).not.toMatch(/<script\b/i);
    expect(html).toContain('#F6F4EF');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('Not Personal Financial, Superannuation, Credit, or Tax Advice');
    expect(html).toContain('Australian Consumer Law');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/terms.html');

    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#F6F4EF');
    const viewportContent = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportContent || '').toContain('viewport-fit=cover');

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Verify /privacy.html cross-link is visible and works
    const privacyCrossLink = page.locator('a.back-link[href="/privacy.html"]');
    await expect(privacyCrossLink).toBeVisible();
    await privacyCrossLink.click();
    await expect(page).toHaveURL(/\/privacy\.html$/);
    await expect(page.locator('h1')).toContainText('Privacy Policy');

    // Return to /terms.html and verify "← Back to Project Tandem" navigates back to app
    await page.goto('/terms.html');
    const backLink = page.locator('a.back-link[href="/"]');
    await expect(backLink).toBeVisible();
    await expect(backLink).toContainText('Back to Project Tandem');
    await backLink.click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.hero-hero-number')).toBeVisible();
  });
});
