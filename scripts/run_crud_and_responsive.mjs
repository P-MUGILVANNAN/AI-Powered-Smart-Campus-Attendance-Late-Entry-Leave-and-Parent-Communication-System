import fs from 'fs';
import path from 'path';
import { chromium } from '../frontend/node_modules/playwright-core/index.mjs';

const FRONTEND_URL = 'http://localhost:5173';
const BACKEND_URL = 'http://localhost:5000/api/v1';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@2026!';

async function loginApi(email, password = DEMO_PASSWORD) {
  const res = await fetch(`${BACKEND_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ emailOrId: email, password }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`API login failed for ${email}: ${JSON.stringify(json)}`);
  return json.data;
}

async function loginBrowser(browser, email, password = DEMO_PASSWORD) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('input[placeholder="user@campussync.example"]', email);
  await page.fill('input[placeholder="Enter password"]', password);
  await page.click('button:has-text("Sign In")');
  await page.waitForURL('**/dashboard', { timeout: 15000 });
  await page.waitForLoadState('networkidle');
  return { context, page };
}

async function main() {
  const shotDir = path.resolve(process.cwd(), 'docs/screenshots');
  fs.mkdirSync(shotDir, { recursive: true });

  const browser = await chromium.launch({
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    headless: true,
  });

  try {
    // 1. Full CRUD Scenario 01: Admin creates Student -> creates Parent -> links Parent -> Student logs in -> Parent logs in & sees Student
    const adminAuth = await loginApi('admin@campussync.example');
    const depts = (await (await fetch(`${BACKEND_URL}/departments`, { headers: { Authorization: `Bearer ${adminAuth.accessToken}` } })).json()).data;
    const progs = (await (await fetch(`${BACKEND_URL}/programmes`, { headers: { Authorization: `Bearer ${adminAuth.accessToken}` } })).json()).data;
    const years = (await (await fetch(`${BACKEND_URL}/academic-years`, { headers: { Authorization: `Bearer ${adminAuth.accessToken}` } })).json()).data;
    const sems = (await (await fetch(`${BACKEND_URL}/semesters`, { headers: { Authorization: `Bearer ${adminAuth.accessToken}` } })).json()).data;
    const secs = (await (await fetch(`${BACKEND_URL}/sections?departmentId=${depts[0]._id}`, { headers: { Authorization: `Bearer ${adminAuth.accessToken}` } })).json()).data;

    const uniqueSuffix = Date.now().toString().slice(-5);
    const newStuEmail = `e2e.stu.${uniqueSuffix}@campussync.example`;
    const newParEmail = `e2e.par.${uniqueSuffix}@campussync.example`;
    const newStuName = `E2E Created Student ${uniqueSuffix}`;

    const stuCreateRes = await fetch(`${BACKEND_URL}/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.accessToken}` },
      body: JSON.stringify({
        studentIdCode: `STUE2E${uniqueSuffix}`,
        registerNumber: `2026E2E${uniqueSuffix}`,
        rollNumber: `E2E${uniqueSuffix}`,
        admissionNumber: `ADM${uniqueSuffix}`,
        fullName: newStuName,
        email: newStuEmail,
        mobileNumber: '9876501234',
        departmentId: depts[0]._id,
        programmeId: progs[0]._id,
        academicYearId: years[0]._id,
        semesterId: sems.find((s) => s.isCurrent)._id,
        sectionId: secs[0]._id,
        password: DEMO_PASSWORD,
      }),
    });
    const stuJson = await stuCreateRes.json();
    if (!stuCreateRes.ok) throw new Error(`Create student failed: ${JSON.stringify(stuJson)}`);
    const createdStudentId = stuJson.data._id;

    const parCreateRes = await fetch(`${BACKEND_URL}/parents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.accessToken}` },
      body: JSON.stringify({
        fullName: `E2E Guardian ${uniqueSuffix}`,
        email: newParEmail,
        mobileNumber: '9876505678',
        studentId: createdStudentId,
        relationship: 'Mother',
        password: DEMO_PASSWORD,
      }),
    });
    if (!parCreateRes.ok) throw new Error(`Create parent failed: ${await parCreateRes.text()}`);

    // New Student logs in via Browser
    const stuBrowser = await loginBrowser(browser, newStuEmail);
    await stuBrowser.page.waitForSelector('text=STUDENT Dashboard');
    await stuBrowser.context.close();

    // New Parent logs in via Browser and verifies newly linked student appears
    const parBrowser = await loginBrowser(browser, newParEmail);
    await parBrowser.page.waitForSelector(`text=${newStuName}`, { timeout: 10000 });
    await parBrowser.context.close();
    console.log('CRUD_SCENARIO_01_CREATE_LINK_LOGIN_SYNC: PASS');

    // 2. Responsive UI Verification across ALL 8 viewports & multiple pages + Dark Mode
    const adminBrowser = await loginBrowser(browser, 'admin@campussync.example');
    const widths = [320, 375, 425, 768, 1024, 1280, 1440, 1920];
    const routesToCheck = ['/dashboard', '/students', '/attendance', '/leaves', '/reports', '/communication'];

    for (const width of widths) {
      await adminBrowser.page.setViewportSize({ width, height: 850 });
      for (const route of routesToCheck) {
        await adminBrowser.page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'networkidle' });
        const overflow = await adminBrowser.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        if (overflow) {
          throw new Error(`Horizontal overflow at ${width}px on ${route}`);
        }
      }
      if ([375, 768, 1440].includes(width)) {
        await adminBrowser.page.goto(`${FRONTEND_URL}/dashboard`, { waitUntil: 'networkidle' });
        await adminBrowser.page.screenshot({ path: path.join(shotDir, `admin-dashboard-${width}px.png`), fullPage: false });
      }
      console.log(`RESPONSIVE_6_ROUTES_${width}PX: PASS`);
    }

    // Verify Dark Mode toggle
    await adminBrowser.page.setViewportSize({ width: 1440, height: 900 });
    await adminBrowser.page.goto(`${FRONTEND_URL}/dashboard`, { waitUntil: 'networkidle' });
    await adminBrowser.page.click('button[title="Toggle theme"]');
    const isDark = await adminBrowser.page.evaluate(() => document.documentElement.classList.contains('dark'));
    if (!isDark) throw new Error('Dark mode did not activate');
    await adminBrowser.page.screenshot({ path: path.join(shotDir, 'admin-dashboard-dark-1440px.png'), fullPage: false });
    console.log('DARK_MODE_TOGGLE_AND_SCREENSHOT: PASS');

    await adminBrowser.context.close();
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('CRUD_RESPONSIVE_FAILED:', err);
  process.exit(1);
});
