import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';

const FRONTEND_URL = 'http://localhost:5173';
const BACKEND_URL = 'http://localhost:5000/api/v1';
const AI_URL = 'http://localhost:8000';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@2026!';

const DEMO_ROLES = [
  { role: 'SUPER_ADMIN', email: 'superadmin@campussync.example' },
  { role: 'COLLEGE_ADMIN', email: 'admin@campussync.example' },
  { role: 'HOD', email: 'hod@campussync.example' },
  { role: 'FACULTY', email: 'faculty@campussync.example' },
  { role: 'CLASS_ADVISOR', email: 'advisor@campussync.example' },
  { role: 'SECURITY', email: 'security@campussync.example' },
  { role: 'STUDENT', email: 'student@campussync.example' },
  { role: 'PARENT', email: 'parent@campussync.example' },
];

async function main() {
  // 1. Verify Health Endpoints
  const [beHealth, aiHealth] = await Promise.all([
    fetch(`${BACKEND_URL}/health`).then((r) => r.json()),
    fetch(`${AI_URL}/health`).then((r) => r.json()),
  ]);
  console.log('BACKEND_HEALTH:', beHealth.data?.status);
  console.log('AI_HEALTH:', aiHealth.status, 'models_ready:', aiHealth.models_ready);

  // 2. Verify all 8 role logins + AI live bridge via API
  let studentToken = '';
  let adminToken = '';
  for (const acc of DEMO_ROLES) {
    const res = await fetch(`${BACKEND_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailOrId: acc.email, password: DEMO_PASSWORD }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(`Login failed for ${acc.role}: ${JSON.stringify(json)}`);
    }
    if (acc.role === 'STUDENT') studentToken = json.data.accessToken;
    if (acc.role === 'COLLEGE_ADMIN') adminToken = json.data.accessToken;
    console.log(`LOGIN_OK: ${acc.role}`);
  }

  // 3. Verify live Backend -> FastAPI AI Status & Assistant
  const aiStatusRes = await fetch(`${BACKEND_URL}/ai/status`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  }).then((r) => r.json());
  console.log('LIVE_AI_BRIDGE_AVAILABLE:', aiStatusRes.data?.available);

  const assistantRes = await fetch(`${BACKEND_URL}/ai/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ query: 'What is my current attendance?' }),
  }).then((r) => r.json());
  console.log('LIVE_ASSISTANT_ANSWER:', assistantRes.data?.answer);

  // 4. Launch Edge via Playwright and test UI, console errors & responsive viewports
  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true,
  });

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // Public Home Page + Contact Enquiry
  await page.goto(FRONTEND_URL, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="Full Name *"]', 'Playwright Verifier');
  await page.fill('input[placeholder="Email Address *"]', 'pw.verifier@example.edu');
  await page.fill('input[placeholder="Subject *"]', 'E2E Test Enquiry');
  await page.fill('textarea[placeholder="Your message *"]', 'Automated Playwright verification message.');
  await page.click('button:has-text("Submit Enquiry")');
  await page.waitForTimeout(800);

  // Login as College Admin in Browser
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="user@campussync.example"]', 'admin@campussync.example');
  await page.fill('input[placeholder="Enter password"]', DEMO_PASSWORD);
  await page.click('button:has-text("Sign In")');
  await page.waitForURL('**/dashboard', { timeout: 10000 });
  await page.waitForTimeout(1000);
  console.log('BROWSER_ADMIN_DASHBOARD_LOADED:', await page.locator('h1').textContent());

  // Navigate to key management pages
  for (const route of ['/academics', '/students', '/parents', '/users-roles', '/faculty', '/timetable', '/attendance', '/late-entries', '/leaves', '/gate-passes', '/counselling', '/ai-insights', '/communication', '/reports', '/settings', '/audit-logs']) {
    await page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      throw new Error(`Horizontal overflow detected on ${route} at 1440px`);
    }
  }
  console.log('ALL_16_ADMIN_ROUTES_ZERO_OVERFLOW_1440PX: PASS');

  // Responsive check at 375px and 768px
  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto(`${FRONTEND_URL}/dashboard`, { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      throw new Error(`Horizontal overflow detected on /dashboard at ${width}px`);
    }
    console.log(`RESPONSIVE_CHECK_${width}PX: PASS`);
  }

  // Test Campus AI Assistant widget in browser
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('button[aria-label="Open Campus AI Assistant"]');
  await page.waitForSelector('text=Campus AI Assistant');
  console.log('AI_ASSISTANT_WIDGET_OPENED: PASS');

  await browser.close();
  console.log('CONSOLE_ERRORS:', consoleErrors.length, 'PAGE_ERRORS:', pageErrors.length);
  if (consoleErrors.length > 0) console.log('CONSOLE_ERR_DETAILS:', consoleErrors);
  if (pageErrors.length > 0) throw new Error(`Page errors: ${pageErrors.join('; ')}`);
}

main().catch((err) => {
  console.error('E2E_FAILED:', err);
  process.exit(1);
});
