# Adding New Job Sources & ATS Connectors

This guide explains how to register and integrate new legitimate, free job APIs, RSS/XML feeds, and ATS connectors without modifying the core pipeline or frontend.

## 1. Register the Source in `backend/registry/sourceCatalogue.js`

Add an entry to `SOURCE_CATALOGUE` with complete metadata, rate limits, attribution rules, and redistribution status:

```js
{
  slug: 'my_new_portal',
  name: 'My New Job Portal',
  category: 'portal', // 'portal' | 'oss_feed' | 'news_feed' | 'ats_provider' | 'government'
  countryCoverage: ['Canada', 'Worldwide'],
  officialWebsite: 'https://example.org',
  docsUrl: 'https://example.org/api-docs',
  endpointUrl: 'https://example.org/api/jobs.json',
  authRequired: false,
  apiKeyRequired: false,
  rateLimitPerMin: 15,
  attributionRequired: true,
  attributionText: 'Source: Example.org',
  redistributionAllowed: true,
  redistributionNotes: 'Public JSON API; retain attribution links.',
  refreshIntervalMinutes: 180,
  jobCategories: ['Engineering', 'Part-time'],
  integrationStatus: 'integrated', // or 'requires_registration' | 'requires_permission' | 'tested_not_integrated' | 'unavailable_discontinued'
  active: true
}
```

> **Important:** If `redistributionAllowed` is `false`, the ingestion engine automatically skips collecting/publishing jobs from that source unless explicit permission is granted.

## 2. Add a Portal or RSS Collector (`backend/collectors/portalCollectors.js`)

Export an async function under `PORTAL_COLLECTORS[slug]` that uses `fetchWithResilience` and maps each raw item through `normalizeJob()`:

```js
async my_new_portal(source) {
  const res = await fetchWithResilience(source.endpoint_url, {
    rateLimitPerMin: source.rate_limit_per_min
  });
  const json = await res.json();
  return (json.jobs || []).map(item =>
    normalizeJob({
      externalId: item.id,
      title: item.title,
      companyName: item.company,
      description: item.description,
      locationStrings: item.location ? [item.location] : [],
      isRemote: Boolean(item.remote),
      salaryMin: item.salary_min || null,
      salaryMax: item.salary_max || null,
      salaryCurrency: item.currency || null,
      postedAt: item.published_at || null,
      expiresAt: item.expires_at || null,
      originalSource: source.slug,
      originalUrl: item.url,
      applyUrl: item.apply_url || item.url,
      sourceId: source.id,
      rawPayload: item
    })
  );
}
```

**Normalization rules:**
- Never invent missing salary, address, company name, or application URL (`null` when unavailable).
- Always pass the raw API object as `rawPayload`.

## 3. Add a New ATS Provider Connector

1. Add the URL detection regex & API builder to `ATS_PATTERNS` in `backend/discovery/companyDiscovery.js`.
2. Add the matching parser in `ATS_COLLECTORS[provider]` in `backend/collectors/atsCollectors.js`.
3. Register the provider in `SOURCE_CATALOGUE` with `category: 'ats_provider'`.

## 4. Database Mode (PostgreSQL + PostGIS vs. Local SQLite)

- **Production (PostgreSQL + PostGIS):** Set `DATABASE_URL=postgres://user:pass@host:5432/dbname` and install `pg` (`npm install pg`). The storage layer automatically executes `database/schema.sql` and uses `GEOGRAPHY(Point, 4326)` + `ST_DWithin`.
- **Zero-config Local Mode:** When `DATABASE_URL` is unset, `backend/db/storage.js` persists all 7 tables to `backend/data/jobradar.sqlite` using Node's built-in `node:sqlite`.

## 5. Run Ingestion & Verify via Backend API

```bash
npm run backend:ingest
npm run backend
```

Inspect live health and data:
- `GET http://localhost:4000/api/sources/status`
- `GET http://localhost:4000/api/stats`
- `GET http://localhost:4000/api/jobs?limit=10`
