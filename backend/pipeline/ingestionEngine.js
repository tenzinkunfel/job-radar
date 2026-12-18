import { SOURCE_CATALOGUE } from '../registry/sourceCatalogue.js';
import { storage } from '../db/storage.js';
import { PORTAL_COLLECTORS } from '../collectors/portalCollectors.js';
import { ATS_COLLECTORS } from '../collectors/atsCollectors.js';
import { validateNormalizedJob } from './validator.js';
import { runCompanyDiscovery } from '../discovery/companyDiscovery.js';

/**
 * Sync the code-defined SOURCE_CATALOGUE into the `sources` database table.
 */
export async function syncSourceRegistry() {
  for (const src of SOURCE_CATALOGUE) {
    await storage.upsertSource(src);
  }
  return storage.listSources();
}

/**
 * Run a single collector (portal or ATS board) with validation, deduplication,
 * run tracking, and error logging. Never deletes existing jobs on transient failure.
 */
async function processCollectorBatch({ sourceId = null, boardId = null, sourceSlug, collectorFn }) {
  const startedAt = Date.now();
  const runId = await storage.startIngestionRun({ sourceId, boardId, sourceSlug });
  const stats = {
    status: 'success',
    fetched: 0,
    inserted: 0,
    updated: 0,
    deduplicated: 0,
    invalid: 0,
    expired: 0,
    durationMs: 0,
    notes: null
  };

  try {
    const normalizedItems = await collectorFn();
    stats.fetched = normalizedItems.length;

    for (const item of normalizedItems) {
      const check = validateNormalizedJob(item.job);
      if (!check.valid) {
        stats.invalid++;
        continue;
      }
      if (check.expired) {
        item.job.status = 'expired';
        stats.expired++;
      }

      const res = await storage.upsertNormalizedJob(item.job, item.locations);
      if (res.action === 'inserted') stats.inserted++;
      else if (res.action === 'updated') stats.updated++;
      else if (res.action === 'deduplicated') stats.deduplicated++;
    }

    stats.durationMs = Date.now() - startedAt;
    await storage.finishIngestionRun(runId, stats);
    if (sourceId) {
      await storage.updateSourceSyncStatus(sourceSlug, { success: true });
    }
    return { ok: true, sourceSlug, ...stats, items: normalizedItems };
  } catch (err) {
    stats.status = 'failed';
    stats.durationMs = Date.now() - startedAt;
    stats.notes = err.message;
    await storage.finishIngestionRun(runId, stats);
    await storage.logSourceError({
      sourceId,
      runId,
      sourceSlug,
      errorType: err.code === 'ROBOTS_DISALLOWED' ? 'rate_limit' : (err.httpStatus ? 'http_error' : 'fetch_error'),
      httpStatus: err.httpStatus || null,
      message: err.message
    });
    if (sourceId) {
      await storage.updateSourceSyncStatus(sourceSlug, { success: false, error: err.message });
    }
    return { ok: false, sourceSlug, error: err.message, ...stats, items: [] };
  }
}

/**
 * Full Aggregation Cycle:
 * 1. Sync source registry
 * 2. Run all active, redistribution-permitted portal/OSS/news collectors
 * 3. Run company career-page discovery (including organic ATS URL discovery from step 2)
 * 4. Run all validated company ATS board collectors
 * 5. Mark any newly expired listings
 */
export async function runFullAggregation({ runDiscovery = true, maxBoards = 50 } = {}) {
  await storage.init();
  await syncSourceRegistry();

  const sources = await storage.listSources({ active: true });
  const portalSources = sources.filter(
    s => s.integration_status === 'integrated' && s.category !== 'ats_provider'
  );

  const runSummary = {
    startedAt: new Date().toISOString(),
    portals: [],
    discovery: null,
    boards: [],
    expiredMarked: 0
  };

  const discoveredCandidateUrls = [];

  for (const src of portalSources) {
    if (!src.redistribution_allowed && process.env.ALLOW_RESTRICTED_REDISTRIBUTION !== 'true') {
      continue;
    }
    const collectorFn = PORTAL_COLLECTORS[src.slug];
    if (!collectorFn) continue;

    const result = await processCollectorBatch({
      sourceId: src.id,
      sourceSlug: src.slug,
      collectorFn: () => collectorFn(src)
    });
    console.log(`  [portal] ${src.slug}: ${result.ok ? 'OK' : 'FAIL'} fetched=${result.fetched} inserted=${result.inserted} dedup=${result.deduplicated}`);

    for (const item of result.items) {
      discoveredCandidateUrls.push({
        applyUrl: item.job.apply_url,
        url: item.job.original_url,
        companyName: item.job.company_name,
        country: item.job.country,
        city: item.job.city,
        source: src.slug
      });
    }

    const { items: _omit, ...summary } = result;
    runSummary.portals.push(summary);
  }

  if (runDiscovery) {
    runSummary.discovery = await runCompanyDiscovery(discoveredCandidateUrls);
  }

  const validBoards = (await storage.listActiveValidBoards()).slice(0, maxBoards);
  for (const board of validBoards) {
    const collectorFn = ATS_COLLECTORS[board.ats_provider];
    if (!collectorFn) continue;

    const result = await processCollectorBatch({
      boardId: board.id,
      sourceSlug: `${board.ats_provider}:${board.board_token}`,
      collectorFn: () => collectorFn(board)
    });
    console.log(`  [ats] ${board.ats_provider}:${board.board_token}: ${result.ok ? 'OK' : 'FAIL'} fetched=${result.fetched} inserted=${result.inserted} dedup=${result.deduplicated}`);

    const { items: _omit, ...summary } = result;
    runSummary.boards.push(summary);
  }

  runSummary.expiredMarked = await storage.markExpiredJobs();
  runSummary.finishedAt = new Date().toISOString();
  return runSummary;
}

/**
 * Interval-based automated scheduler honoring each source's `refresh_interval_minutes`.
 */
export function startScheduler({ checkIntervalMs = 60_000 } = {}) {
  let isRunning = false;

  const tick = async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await syncSourceRegistry();
      const sources = await storage.listSources({ active: true });
      const now = Date.now();

      for (const src of sources) {
        if (src.integration_status !== 'integrated' || src.category === 'ats_provider') continue;
        if (!src.redistribution_allowed) continue;

        const lastMs = src.last_successful_at ? new Date(src.last_successful_at).getTime() : 0;
        const intervalMs = (src.refresh_interval_minutes || 60) * 60_000;
        if (now - lastMs >= intervalMs && PORTAL_COLLECTORS[src.slug]) {
          await processCollectorBatch({
            sourceId: src.id,
            sourceSlug: src.slug,
            collectorFn: () => PORTAL_COLLECTORS[src.slug](src)
          });
        }
      }

      await storage.markExpiredJobs();
    } catch (err) {
      console.error('[Scheduler] Tick error:', err.message);
    } finally {
      isRunning = false;
    }
  };

  const timer = setInterval(tick, checkIntervalMs);
  return {
    stop: () => clearInterval(timer),
    runNow: tick
  };
}
