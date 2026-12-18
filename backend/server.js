import http from 'http';
import { storage } from './db/storage.js';
import { syncSourceRegistry, runFullAggregation, startScheduler } from './pipeline/ingestionEngine.js';
import { runCompanyDiscovery } from './discovery/companyDiscovery.js';

const PORT = Number(process.env.BACKEND_PORT || process.env.PORT || 4000);

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.end(JSON.stringify(payload, null, 2));
}

export async function handleApiRequest(req, res) {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const q = url.searchParams;

  try {
    // 1. GET /api/health
    if (req.method === 'GET' && pathname === '/api/health') {
      await storage.init();
      return sendJson(res, 200, {
        status: 'ok',
        service: 'job-radar-aggregation-api',
        storageEngine: storage.mode,
        timestamp: new Date().toISOString()
      });
    }

    // 2. GET /api/sources
    if (req.method === 'GET' && pathname === '/api/sources') {
      const category = q.get('category') || undefined;
      const status = q.get('status') || undefined;
      const activeParam = q.get('active');
      const active = activeParam === null ? undefined : activeParam === 'true';
      const sources = await storage.listSources({ category, status, active });
      return sendJson(res, 200, { total: sources.length, items: sources });
    }

    // 3. GET /api/sources/status
    if (req.method === 'GET' && pathname === '/api/sources/status') {
      const allSources = await storage.listSources();
      const summary = {
        total: allSources.length,
        integrated: allSources.filter(s => s.integration_status === 'integrated').length,
        tested_not_integrated: allSources.filter(s => s.integration_status === 'tested_not_integrated').length,
        requires_registration: allSources.filter(s => s.integration_status === 'requires_registration').length,
        requires_permission: allSources.filter(s => s.integration_status === 'requires_permission').length,
        unavailable_discontinued: allSources.filter(s => s.integration_status === 'unavailable_discontinued').length
      };
      const items = allSources.map(s => ({
        slug: s.slug,
        name: s.name,
        category: s.category,
        integration_status: s.integration_status,
        active: s.active,
        redistribution_allowed: s.redistribution_allowed,
        refresh_interval_minutes: s.refresh_interval_minutes,
        last_successful_at: s.last_successful_at,
        last_error: s.last_error
      }));
      return sendJson(res, 200, { summary, items });
    }

    // 4. GET /api/jobs/map (must come before /api/jobs/:id)
    if (req.method === 'GET' && pathname === '/api/jobs/map') {
      const lat = q.get('lat') !== null ? Number(q.get('lat')) : undefined;
      const lon = q.get('lon') !== null ? Number(q.get('lon')) : undefined;
      const radiusKm = q.get('radius_km') ? Number(q.get('radius_km')) : 50;
      const bbox = q.get('bbox') || undefined;
      const workplaceType = q.get('workplace_type') || undefined;
      const source = q.get('source') || undefined;
      const limit = Math.min(1000, Math.max(1, Number(q.get('limit') || 300)));

      const result = await storage.queryMapJobs({ lat, lon, radiusKm, bbox, workplaceType, source, limit });
      return sendJson(res, 200, result);
    }

    // 5. GET /api/jobs
    if (req.method === 'GET' && pathname === '/api/jobs') {
      const page = Math.max(1, Number(q.get('page') || 1));
      const limit = Math.min(200, Math.max(1, Number(q.get('limit') || 25)));
      const lat = q.get('lat') !== null ? Number(q.get('lat')) : undefined;
      const lon = q.get('lon') !== null ? Number(q.get('lon')) : undefined;
      const radiusKm = q.get('radius_km') ? Number(q.get('radius_km')) : 50;

      const result = await storage.queryJobs({
        q: q.get('q') || undefined,
        country: q.get('country') || undefined,
        city: q.get('city') || undefined,
        workplaceType: q.get('workplace_type') || undefined,
        classification: q.get('classification') || undefined,
        source: q.get('source') || undefined,
        company: q.get('company') || undefined,
        status: q.get('status') || 'active',
        lat,
        lon,
        radiusKm,
        page,
        limit
      });
      return sendJson(res, 200, {
        ...result,
        totalPages: Math.ceil((result.total || 0) / limit)
      });
    }

    // 6. GET /api/jobs/:id
    if (req.method === 'GET' && pathname.startsWith('/api/jobs/')) {
      const id = decodeURIComponent(pathname.slice('/api/jobs/'.length));
      if (!id) return sendJson(res, 400, { error: 'Missing job id' });
      const job = await storage.getJobById(id);
      if (!job) return sendJson(res, 404, { error: 'Job not found' });
      return sendJson(res, 200, job);
    }

    // 7. GET /api/companies
    if (req.method === 'GET' && pathname === '/api/companies') {
      const page = Math.max(1, Number(q.get('page') || 1));
      const limit = Math.min(200, Math.max(1, Number(q.get('limit') || 50)));
      const country = q.get('country') || undefined;
      const atsProvider = q.get('ats_provider') || undefined;
      const result = await storage.listCompanies({ country, atsProvider, page, limit });
      return sendJson(res, 200, result);
    }

    // 8. GET /api/ingestion/status
    if (req.method === 'GET' && pathname === '/api/ingestion/status') {
      const limit = Math.min(100, Math.max(1, Number(q.get('limit') || 30)));
      const data = await storage.getIngestionStatus(limit);
      return sendJson(res, 200, data);
    }

    // 9. GET /api/stats
    if (req.method === 'GET' && pathname === '/api/stats') {
      const stats = await storage.getStats();
      return sendJson(res, 200, stats);
    }

    // Operational triggers
    if (req.method === 'POST' && pathname === '/api/ingestion/run') {
      const summary = await runFullAggregation({ runDiscovery: true });
      return sendJson(res, 200, summary);
    }

    if (req.method === 'POST' && pathname === '/api/discovery/run') {
      const summary = await runCompanyDiscovery();
      return sendJson(res, 200, summary);
    }

    return sendJson(res, 404, { error: 'Not found', path: pathname });
  } catch (err) {
    console.error('[API Error]', pathname, err);
    return sendJson(res, 500, { error: err.message });
  }
}

export async function startBackendServer({ port = PORT, enableScheduler = true } = {}) {
  await storage.init();
  await syncSourceRegistry();

  const server = http.createServer(handleApiRequest);
  await new Promise((resolve) => server.listen(port, resolve));
  console.log(`🚀 JobRadar Aggregation API listening on http://localhost:${port} (engine: ${storage.mode})`);

  let scheduler = null;
  if (enableScheduler) {
    scheduler = startScheduler({ checkIntervalMs: 60_000 });
  }

  return {
    server,
    port,
    close: () => {
      if (scheduler) scheduler.stop();
      return new Promise((resolve) => server.close(resolve));
    }
  };
}

if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startBackendServer().catch((err) => {
    console.error('Failed to start backend server:', err);
    process.exit(1);
  });
}
