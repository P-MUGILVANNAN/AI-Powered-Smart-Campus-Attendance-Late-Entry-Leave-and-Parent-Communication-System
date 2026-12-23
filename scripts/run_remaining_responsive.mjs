import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';

const FRONTEND_URL = 'http://localhost:5173';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@2026!';

async function loginBrowser(browser, email) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="user@campussync.example"]', email);
  await page.fill('input[placeholder="Enter password"]', DEMO_PASSWORD);
  await page.click('button:has-text("Sign In")');
  await page.waitForURL('**/dashboard', { timeout: 15000 });
  await page.waitForLoadState('networkidle');
  return { context, page };
}

async function main() {
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true,
  });

  try {
    const widths = [320, 375, 425, 768, 1024, 1280, 1440, 1920];
    const adminRoutes = [
      '/academics',
      '/faculty',
      '/parents',
      '/users-roles',
      '/timetable',
      '/late-entries',
      '/gate-passes',
      '/counselling',
      '/ai-insights',
      '/settings',
      '/profile',
      '/audit-logs',
    ];

    const adminBrowser = await loginBrowser(browser, 'admin@campussync.example');
    for (const width of widths) {
      await adminBrowser.page.setViewportSize({ width, height: 850 });
      for (const route of adminRoutes) {
        await adminBrowser.page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'networkidle' });
        const overflow = await adminBrowser.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        if (overflow) {
          throw new Error(`Horizontal overflow at ${width}px on ${route}`);
        }
      }
      console.log(`REMAINING_ADMIN_12_ROUTES_${width}PX: PASS`);
    }
    await adminBrowser.context.close();

    const stuBrowser = await loginBrowser(browser, 'student@campussync.example');
    for (const width of [320, 768, 1440]) {
      await stuBrowser.page.setViewportSize({ width, height: 850 });
      await stuBrowser.page.goto(`${FRONTEND_URL}/qr-scan`, { waitUntil: 'networkidle' });
      const overflow = await stuBrowser.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (overflow) {
        throw new Error(`Horizontal overflow at ${width}px on /qr-scan`);
      }
    }
    console.log('QR_SCAN_RESPONSIVE_320_768_1440: PASS');
    await stuBrowser.context.close();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('REMAINING_RESPONSIVE_FAILED:', err);
  process.exit(1);
});
