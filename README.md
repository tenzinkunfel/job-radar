# 🚀 JobRadar — "Uber for Jobs" (Zero-Cost, Self-Sustaining Web App)

JobRadar is a production-grade, mobile-first web application that allows candidates to discover genuine, verified local and remote jobs within a live interactive radar map.

---

## 🌟 Key Architecture & Stack

| Layer | Technology / Service | Cost | Function |
|---|---|---|---|
| **Frontend Framework** | React 18 + Vite + Tailwind CSS | ₹0 | Ultra-fast client, glassmorphism UI, Apple Maps style bottom drawer |
| **Interactive Map** | Leaflet + React-Leaflet + CartoDB Positron | ₹0 | Clean, high-contrast gray/white map tiles with custom salary pills & pulsing user beacon |
| **Database & Spatial Engine** | Supabase (PostgreSQL + PostGIS) | ₹0 Free Tier | Sub-5ms spatial radius queries with `ST_DWithin` and `get_jobs_nearby` RPC |
| **Data Ingestion & Geocoding** | Node.js + Arbeitnow API + OSM Nominatim | ₹0 | Automated public job fetching with geocoding and rate limiting (1 req/sec) |
| **Anti-Scam Rule Engine** | Antigravity 0-100 Scam Risk Scoring | ₹0 | Scans for registration fees, telegram/whatsapp diversion, free email domains & verifies ATS links |
| **Automation & Hosting** | GitHub Actions + Vercel / Cloudflare Pages | ₹0 | Weekly Monday cron ingestion schedule & instant CI/CD deployment |

---

## ⚡ Quick Start

### 1. Install & Run Locally
```bash
# Navigate to project directory
cd "c:\Users\Public\Documents\job radar"

# Run development server
npm run dev
```
Open **`http://localhost:5173`** in your browser.

### 2. Run Verification Tests
```bash
node tests/verify_pipeline.js
```

### 3. Run Job Ingestion Pipeline
```bash
npm run ingest
# or: node scripts/ingest_jobs.js
```

---

## 🗄️ Supabase PostGIS Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** -> **New Query**.
3. Copy and run the contents of [`supabase/schema.sql`](file:///c:/Users/Public/Documents/job%20radar/supabase/schema.sql).
4. Add your project credentials to `.env`:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

---

## 🛡️ Anti-Scam Rule Engine Scoring

The scoring engine in [`scripts/ingest_jobs.js`](file:///c:/Users/Public/Documents/job%20radar/scripts/ingest_jobs.js) computes a transparent 0-100 risk score:
- **Red Flag Trigger Phrases** (+35 to +50): Upfront registration fee, training deposit, processing charge, crypto wallet, telegram/whatsapp recruitment diversions.
- **Free Email Providers** (+35): `@gmail.com`, `@yahoo.com`, `@hotmail.com` used for recruitment.
- **Trusted Enterprise ATS Verification** (-30): Lever, Greenhouse, Workday, Ashby, SmartRecruiters.
- **Safety Status**:
  - `0 - 19`: **Verified Safe Employer** (Green badge)
  - `20 - 49`: **Caution / Moderate Risk** (Amber badge)
  - `50 - 100`: **Critical Scam Alert** (Red badge + Quarantine)

---

## 🤖 Scheduled GitHub Actions Automation

The workflow in [`.github/workflows/ingest-jobs.yml`](file:///c:/Users/Public/Documents/job%20radar/.github/workflows/ingest-jobs.yml) automatically triggers every Monday at 06:00 UTC to ingest new jobs, geocode them, screen them with the scam engine, and upsert them to Supabase without any server costs.
