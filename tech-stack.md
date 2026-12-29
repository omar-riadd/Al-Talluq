# Tech Stack: Company Website + Admin Panel

One TypeScript app serving the public site, the admin panel and the server logic.

## Core
| Area | Choice | Why |
|---|---|---|
| Language | TypeScript (strict mode), plus SQL and CSS | One typed language for frontend and backend |
| Runtime | Node.js 24 LTS | Long-term support release |
| Framework | Next.js 16 (App Router), 16.5.2 or newer patch | Server rendering for SEO, frontend and backend together |
| UI library | React 19 | Used by Next.js |
| Package manager | pnpm | Fast, strict lockfile |

## Frontend
| Area | Choice |
|---|---|
| Styling | Tailwind CSS v4, with design tokens as CSS variables |
| Admin components | shadcn/ui |
| Arabic / English | next-intl; `/ar` and `/en` routes; RTL through logical CSS properties |
| Forms | React Hook Form + Zod |

## Backend and data
| Area | Choice |
|---|---|
| API | Server Actions for admin mutations; Route Handlers where an HTTP endpoint is needed |
| Validation | Zod, on the server for every input |
| Database | PostgreSQL 17+ (local on client Windows PC; portable to Neon if migrated later) |
| ORM and migrations | Drizzle ORM + Drizzle Kit |
| Authentication | Better Auth; email + password, no public sign-up, two-factor for admins |
| File storage | Cloudflare R2 (EU jurisdiction, free tier: public `media.al-talluq.com` + private + backup buckets) |
| Image processing | sharp |
| Email (contact form) | Resend (free tier, verified on `al-talluq.com`) |
| Spam protection | Cloudflare Turnstile + PostgreSQL rate limiting (`cf-connecting-ip`) + Cloudflare WAF |

## Admin panel scope (`/admin`)
- Manage services, projects, awards, clients, gallery and company details
- Arabic and English fields for all content
- Draft / published state; private items never reach the public site
- Contact inquiry inbox
- Roles: admin and editor
- Every admin action checks the session and role on the server

Not included: ERP, accounting, HR or payroll.

## Quality and deployment
| Area | Choice |
|---|---|
| Lint and format | ESLint + Prettier |
| Tests | Vitest (logic), Playwright (main flows, both languages) |
| CI | GitHub Actions: type check, lint, test, build |
| Hosting & Domain | Self-hosted on client's Windows PC (Node.js 24 + local PostgreSQL) via **Cloudflare Tunnel (`cloudflared`)** & Cloudflare Free DNS for **`al-talluq.com`** (registered on Namecheap) |
| Repository | Private GitHub repo |

## Rules
- Use the latest stable version of each library at setup, and commit `pnpm-lock.yaml`.
- Secrets live in environment variables; commit only `.env.example`.
- Never commit `client.pdf`, `site-data/` or `content.md`.
- Confirm hosting and service costs with the client before deployment.
