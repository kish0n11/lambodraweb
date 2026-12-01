# Lambodra — Real-Estate Listing Platform

[![CI](https://github.com/kish0n11/lambodraplotsfinal/actions/workflows/ci.yml/badge.svg)](https://github.com/kish0n11/lambodraplotsfinal/actions/workflows/ci.yml)

A full-stack web application for **Lambodra Construction & Estates** (Ranchi, Jharkhand). Visitors search and filter land listings, view property details with a map, and send enquiries. The owner manages listings and leads from a secured admin dashboard.

It grew out of a static HTML/CSS/JS brochure site (the original is in the `lambodraplots` repository) into a database-backed application with a REST API, authentication, an admin panel and automated tests.

**Live demo:** _add your deployed URL here_ &nbsp;·&nbsp; **Admin demo:** _add a short screen recording or reviewer credentials_

<!-- Add 3–4 screenshots: listing page with filters, property detail, admin dashboard, mobile view -->

## Features

**Visitors**
- Server-side search, city / status / price-range filters, sorting and pagination
- Shareable filtered URLs, e.g. `/properties?city=Ranchi&sort=price_asc&page=2`
- Property detail page with price per sq.ft, location map and an enquiry form
- Enquiries are saved to the database (a WhatsApp shortcut is kept for convenience)
- Responsive layout, optimised images, SEO meta tags, `robots.txt` and a friendly 404 page

**Admin (`/admin`)**
- JWT-based login
- Create, edit and delete properties; choose which ones are featured on the home page
- Enquiry inbox with status tracking (new → contacted → closed) and an unread counter

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, vanilla JavaScript (no framework, no build step) |
| Backend | Node.js, Express |
| Database | MySQL 8 (`mysql2` connection pool) — also runs on TiDB Cloud |
| Auth & security | JWT, bcrypt, Helmet (CSP), express-rate-limit |
| Testing & CI | Node's built-in test runner, GitHub Actions |

## Architecture

```mermaid
flowchart LR
    B[Browser<br/>HTML / CSS / JS] -->|fetch JSON| A[Express app]
    A --> M[Security headers · rate limits · JWT guard]
    M --> R[Routes<br/>properties · enquiries · auth]
    R --> V[Validators]
    R -->|parameterised SQL| D[(MySQL<br/>properties · enquiries · admins)]
    A -->|serves| S[Static frontend /public]
```

```
├── public/              # frontend, served by Express
│   ├── index.html · properties.html · property.html · admin.html · 404.html
│   ├── prop.css · app.css
│   └── js/              # common · home · properties · property · admin
├── server/
│   ├── app.js           # builds the Express app (no listen — testable)
│   ├── index.js         # starts the server
│   ├── validators.js    # input validation (pure functions)
│   ├── routes/          # auth · properties · enquiries
│   ├── middleware/      # JWT guard, errors, logger, helpers
│   └── scripts/         # init-db · create-admin
├── database/            # schema.sql · seed.sql · demo.sql (sample data)
├── test/                # unit + API tests
└── .github/workflows/   # CI
```

## API

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/api/properties` | Public | List with `q, city, status, minPrice, maxPrice, featured, sort, page, limit` |
| GET | `/api/properties/cities` | Public | Distinct cities for the filter dropdown |
| GET | `/api/properties/:id` | Public | Single property |
| POST · PUT · DELETE | `/api/properties[/:id]` | Admin | Create / update / delete |
| POST | `/api/enquiries` | Public (rate-limited) | Submit an enquiry |
| GET | `/api/enquiries` | Admin | Paginated inbox, filter by `status` |
| PATCH · DELETE | `/api/enquiries/:id` | Admin | Update status / delete |
| POST | `/api/auth/login` | Public (rate-limited) | Returns a JWT |
| GET | `/api/health` | Public | Liveness + database check |

List responses look like `{ "data": [...], "meta": { "page": 1, "limit": 6, "total": 13, "totalPages": 3 } }`; errors look like `{ "error": "...", "details": [...] }`.

## Design decisions

- **Parameterised SQL everywhere.** The sort order comes from a server-side whitelist, so no user input is ever concatenated into a query. `LIKE` wildcards in search text are escaped.
- **Indexes** on `city`, `status`, `price_inr` and `(is_featured, created_at)` match the filters and sorts the API offers.
- **Passwords** are hashed with bcrypt (cost 12). Login compares against a dummy hash for unknown emails so response time doesn't reveal which emails exist.
- **Rate limiting** on login (10 failures / 15 min) and on the public enquiry form (10 / 15 min), plus a honeypot field to filter bots.
- **Output escaping.** Every value rendered from the API is HTML-escaped in the browser; Helmet's Content-Security-Policy blocks inline scripts; image URLs are limited to local `images/` paths or `https://`.
- **Foreign key `ON DELETE SET NULL`**, so deleting a listing never destroys the lead history.
- **Money as integers.** Prices are stored as whole rupees and formatted as ₹ Lakh / Cr in the UI.
- **Testable structure.** `app.js` exports the app without listening; validation lives in pure functions.
- **Token storage trade-off.** The admin JWT is kept in `sessionStorage` (cleared when the tab closes). A production hardening step would be an `httpOnly` cookie plus CSRF protection.

## Tests

```bash
npm test
```

- **Unit tests** — validators, helpers and the browser-side formatting/escaping code.
- **API tests** — the real Express app over HTTP with a fake database: filters and pagination, login, protected routes, property CRUD, enquiries, honeypot, security headers and 404 handling.

GitHub Actions runs the suite on Node 20 and 22 for every push and pull request.

## Run locally

Requires Node 18+ and MySQL 8.

```bash
git clone https://github.com/kish0n11/lambodraplotsfinal.git && cd lambodraplotsfinal
npm install
cp .env.example .env            # Windows: copy .env.example .env  — then fill in DB_* and JWT_SECRET

npm run db:seed                 # creates the database + tables + the two starter listings
# put ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters) in .env, then:
npm run admin:create            # afterwards, delete ADMIN_PASSWORD from .env

npm run dev                     # http://localhost:3000   (admin: /admin)
```

Generate a secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

For screenshots or demos with more data, `npm run db:demo` adds eight clearly-labelled **sample** listings. Don't load them into a live site.

## Deploy

1. **Database.** Create a MySQL-compatible database such as [TiDB Cloud Starter](https://tidbcloud.com) (free tier available at the time of writing). Put its host, port, user and password in your local `.env` with `DB_SSL=true`, then run `npm run db:seed` and `npm run admin:create` once.
2. **Web service.** On [Render](https://render.com), create a **Web Service** from this repository — build command `npm install`, start command `npm start`.
3. **Environment variables.** Add `NODE_ENV=production`, the `DB_*` values, `DB_SSL=true`, a new random `JWT_SECRET` and `JWT_EXPIRES_IN=8h`. Don't add the `ADMIN_*` variables.
4. Open `/api/health` — it should return `{"status":"ok"}`.

Free web tiers may sleep when idle, so the first request after a quiet period can take a while.

## Roadmap

- Image upload for admins (Cloudinary / S3) instead of image paths
- Email or WhatsApp notification when a new enquiry arrives
- `httpOnly` cookie sessions with CSRF protection
- Full-text search and saved listings
- Dockerfile and `docker-compose` for one-command setup

## Known limitations

- Property images live in `public/images`; the admin references them by path or `https://` URL.
- Map coordinates are entered manually in the admin panel.
