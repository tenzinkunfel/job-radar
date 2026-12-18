import { normalizeJob } from '../backend/normalizer/jobNormalizer.js';
import { validateNormalizedJob } from '../backend/pipeline/validator.js';
import { detectAtsFromUrl } from '../backend/discovery/companyDiscovery.js';
import { startBackendServer } from '../backend/server.js';
import { storage } from '../backend/db/storage.js';

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    failed++;
  }
}

async function runTests() {
  console.log('🧪 Running Backend Aggregation Engine & API Verification Tests...\n');

  // 1. Normalizer & Never-Invent-Data Tests
  const norm = normalizeJob({
    externalId: 'ext-1',
    title: 'Backend Engineer (Internship)',
    companyName: 'Acme Corp',
    description: 'Build APIs.',
    locationStrings: ['Berlin, Germany'],
    originalSource: 'arbeitnow',
    originalUrl: 'https://www.arbeitnow.com/jobs/1?utm_source=test',
    applyUrl: 'https://www.arbeitnow.com/jobs/1?utm_medium=social',
    rawPayload: { id: 'ext-1' }
  });
  assert(norm.job.job_classification === 'internship', 'Classifies internship correctly');
  assert(norm.job.salary_min === null && norm.job.salary_range === null, 'Does not invent missing salary');
  assert(norm.job.address === null, 'Does not invent missing street address');
  assert(norm.job.city === 'Berlin' && norm.job.country === 'Germany', 'Extracts city and country');
  assert(norm.job.original_url === 'https://www.arbeitnow.com/jobs/1', 'Canonicalizes tracking parameters from URLs');
  assert(norm.locations.length === 1 && norm.locations[0].latitude > 50, 'Populates job_locations coordinates');

  // 2. Validation & Expiry Tests
  const invalidCheck = validateNormalizedJob({ ...norm.job, apply_url: 'not-a-url' });
  assert(invalidCheck.valid === false && invalidCheck.errors.includes('invalid_apply_url'), 'Rejects invalid apply URL');

  const expiredCheck = validateNormalizedJob({ ...norm.job, expires_at: '2020-01-01T00:00:00Z' });
  assert(expiredCheck.expired === true, 'Detects expired job listing');

  // 3. ATS URL Discovery Tests
  assert(detectAtsFromUrl('https://boards.greenhouse.io/stripe/jobs/123')?.atsProvider === 'greenhouse', 'Detects Greenhouse board token');
  assert(detectAtsFromUrl('https://jobs.lever.co/meesho/abc')?.boardToken === 'meesho', 'Detects Lever board token');
  assert(detectAtsFromUrl('https://jobs.ashbyhq.com/openai/xyz')?.atsProvider === 'ashby', 'Detects Ashby board token');
  assert(detectAtsFromUrl('https://bunq.recruitee.com/o/engineer')?.boardToken === 'bunq', 'Detects Recruitee board token');
  assert(detectAtsFromUrl('https://personio.jobs.personio.de/job/123')?.atsProvider === 'personio', 'Detects Personio board token');
  assert(detectAtsFromUrl('https://career.teamtailor.com/jobs/123')?.atsProvider === 'teamtailor', 'Detects Teamtailor board token');
  assert(detectAtsFromUrl('https://breezy.breezy.hr/p/123')?.atsProvider === 'breezy', 'Detects Breezy HR board token');

  // 4. Deduplication & Persistence Tests
  await storage.init();
  const dupA = await storage.upsertNormalizedJob(norm.job, norm.locations);
  const dupB = await storage.upsertNormalizedJob({ ...norm.job, original_source: 'remotive' }, norm.locations);
  assert(dupA.id === dupB.id && dupB.action === 'deduplicated', 'Cross-source duplicate merges onto same job ID');
  const fetched = await storage.getJobById(dupA.id);
  assert(Array.isArray(fetched?.duplicate_sources) && fetched.duplicate_sources.includes('remotive'), 'Tracks duplicate_sources attribution');

  // 5. All 9 HTTP API Endpoints Verification
  const srv = await startBackendServer({ port: 4099, enableScheduler: false });
  const base = 'http://localhost:4099';
  try {
    const endpoints = [
      '/api/health',
      '/api/sources',
      '/api/sources/status',
      '/api/jobs?limit=5&page=1',
      `/api/jobs/${encodeURIComponent(dupA.id)}`,
      '/api/jobs/map?lat=12.9352&lon=77.6245&radius_km=25&limit=50',
      '/api/companies?limit=10',
      '/api/ingestion/status?limit=10',
      '/api/stats'
    ];
    for (const ep of endpoints) {
      const r = await fetch(`${base}${ep}`);
      const body = await r.json();
      assert(r.status === 200 && body !== null, `GET ${ep} returned 200 JSON`);
    }
  } finally {
    await srv.close();
    if (storage.sqlite && dupA?.id) {
      storage.sqlite.prepare('DELETE FROM jobs WHERE id = ?').run(dupA.id);
    }
  }

  console.log(`\n==========================================`);
  console.log(`Backend Tests: ${passed} passed, ${failed} failed`);
  console.log(`==========================================\n`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
