# Responsive Screen Matrix — CampusSync AI

Verified via Playwright (`scripts/run_crud_and_responsive.mjs`) using Microsoft Edge across 6 key routes (`/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication`) + Dark Mode toggle. Screenshots saved in `./screenshots/`.

| Viewport Width | Tested Routes | Horizontal Overflow | Screenshot | Status |
| :---: | :--- | :---: | :--- | :---: |
| `320px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | - | PASS |
| `375px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | [admin-dashboard-375px.png](./screenshots/admin-dashboard-375px.png) | PASS |
| `425px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | - | PASS |
| `768px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | [admin-dashboard-768px.png](./screenshots/admin-dashboard-768px.png) | PASS |
| `1024px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | - | PASS |
| `1280px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | - | PASS |
| `1440px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` (+ Dark Mode) | None | [admin-dashboard-1440px.png](./screenshots/admin-dashboard-1440px.png), [admin-dashboard-dark-1440px.png](./screenshots/admin-dashboard-dark-1440px.png) | PASS |
| `1920px` | `/dashboard`, `/students`, `/attendance`, `/leaves`, `/reports`, `/communication` | None | - | PASS |
