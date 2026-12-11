const { chromium } = require('/tmp/janedore-e2e/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  // Keep the test focused on navigation; the app's backend is not required.
  await page.route('**/api/**', route => route.fulfill({
    status: 404,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'E2E test: backend endpoint not mocked' })
  }));

  try {
    await page.goto('http://127.0.0.1:4173/app-preview/', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    await page.locator('.bottom-nav').waitFor({ state: 'visible', timeout: 20000 });
    const homeSearch = page.locator('header.app-header > .app-search-row > .app-search-field');
    const searchCount = await homeSearch.count();
    if (searchCount !== 1) {
      throw new Error(`Expected exactly one Home search field, found ${searchCount}.`);
    }
    await homeSearch.waitFor({ state: 'visible', timeout: 15000 });
    await page.locator('#app-welcome').waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Home -> Search -> QR scanner -> Back to Search -> Back to Home.
    await homeSearch.click();
    await page.locator('#app-search-view').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('.app-search-view-scan').click();
    await page.locator('#app-qr-scan-view').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#app-qr-scan-back').click();
    await page.locator('#app-qr-scan-view').waitFor({ state: 'hidden', timeout: 10000 });
    await page.locator('#app-search-view').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#app-search-view-back').click();
    await page.locator('#app-search-view').waitFor({ state: 'hidden', timeout: 10000 });
    await page.locator('.app-tab-content[data-view="Home"]').waitFor({ state: 'visible', timeout: 10000 });

    const before = await page.locator('.bottom-nav').evaluate(el => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, position: getComputedStyle(el).position };
    });

    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(500);

    const after = await page.locator('.bottom-nav').evaluate(el => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top,
        bottom: r.bottom,
        position: getComputedStyle(el).position,
        transform: getComputedStyle(el).transform,
        opacity: getComputedStyle(el).opacity,
        parent: el.parentElement?.className || el.parentElement?.tagName
      };
    });
    const scrollY = await page.evaluate(() => window.scrollY);

    fs.mkdirSync(path.join(process.cwd(), 'artifacts'), { recursive: true });
    await page.screenshot({
      path: path.join(process.cwd(), 'artifacts', 'bottom-nav-after-qr.png'),
      fullPage: false
    });

    const viewportHeight = await page.evaluate(() => window.innerHeight);
    const report = {
      sequence: 'Home -> Search -> QR scanner -> Back to Search -> Back to Home -> scroll',
      scrollY,
      before,
      after,
      topMovementPx: Math.round((after.top - before.top) * 100) / 100,
      bottomGapPx: Math.round((viewportHeight - after.bottom) * 100) / 100,
      pageErrors
    };
    console.log(JSON.stringify(report, null, 2));

    if (scrollY < 100) throw new Error('Home page did not scroll far enough for the test.');
    if (after.position !== 'fixed') throw new Error(`Bottom navigation is not fixed (position: ${after.position}).`);
    if (Math.abs(after.top - before.top) > 2) throw new Error(`Bottom navigation moved vertically by ${report.topMovementPx}px after scrolling.`);
    if (Math.abs(viewportHeight - after.bottom) > 2) throw new Error(`Bottom navigation is not flush with the viewport bottom (gap: ${report.bottomGapPx}px).`);

    console.log('PASS: bottom navigation remained fixed after returning from the QR scanner.');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exit(1);
});
