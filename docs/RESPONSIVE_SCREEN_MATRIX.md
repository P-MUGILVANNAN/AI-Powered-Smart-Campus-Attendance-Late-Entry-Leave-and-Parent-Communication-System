# Responsive Screen Matrix — CampusSync AI

Verified via Playwright (`scripts/run_full_20_e2e.mjs` & `scripts/run_e2e.mjs`) using Microsoft Edge (`document.documentElement.scrollWidth <= window.innerWidth`, 0 uncaught page errors):

| Viewport Width | Tested Scope | Horizontal Overflow | Status |
| :---: | :--- | :---: | :---: |
| `320px` | `/dashboard` (Mobile XS) | None | PASS |
| `375px` | `/dashboard` (Mobile S) | None | PASS |
| `425px` | `/dashboard` (Mobile L) | None | PASS |
| `768px` | `/dashboard` (Tablet) | None | PASS |
| `1024px` | `/dashboard` (Laptop) | None | PASS |
| `1280px` | `/dashboard` (Desktop) | None | PASS |
| `1440px` | All 16 admin routes + role portals | None | PASS |
| `1920px` | `/dashboard` (Full HD) | None | PASS |
