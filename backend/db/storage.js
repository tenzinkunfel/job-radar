import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';
import { calculateDistanceMeters } from '../../src/services/jobService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const SQLITE_PATH = path.join(DATA_DIR, 'jobradar.sqlite');

function uuid() {
  return crypto.randomUUID();
}

/**
 * Storage Adapter supporting:
 * 1. PostgreSQL + PostGIS (when DATABASE_URL is configured and `pg` is installed)
 * 2. Built-in Node SQLite (`node:sqlite` DatabaseSync) at backend/data/jobradar.sqlite for zero-setup persistence
 */
class JobStorage {
  constructor() {
    this.mode = 'sqlite';
    this.sqlite = null;
    this.pgPool = null;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;

    const databaseUrl = process.env.DATABASE_URL;
    if (databaseUrl && !databaseUrl.includes('your-')) {
      try {
        const pg = await import('pg');
        const Pool = pg.default?.Pool || pg.Pool;
        this.pgPool = new Pool({ connectionString: databaseUrl });
        await this.pgPool.query('SELECT 1');
        const schemaSql = fs.readFileSync(path.join(__dirname, '..', '..', 'database', 'schema.sql'), 'utf8');
        await this.pgPool.query(schemaSql);
        this.mode = 'postgres';
        this.initialized = true;
        return;
      } catch (err) {
        console.warn(`[Storage] PostgreSQL unavailable (${err.message}); falling back to local SQLite.`);
      }
    }

    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    this.sqlite = new DatabaseSync(SQLITE_PATH);
    this.sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.#createSqliteTables();
    this.mode = 'sqlite';
    this.initialized = true;
  }

  #createSqliteTables() {
    this.sqlite.exec(`
      CREATE TABLE IF NOT EXISTS sources (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        country_coverage TEXT DEFAULT '["Worldwide"]',
        official_website TEXT,
        docs_url TEXT,
        endpoint_url TEXT NOT NULL,
        auth_required INTEGER DEFAULT 0,
        api_key_required INTEGER DEFAULT 0,
        rate_limit_per_min INT DEFAULT 30,
        attribution_required INTEGER DEFAULT 0,
        attribution_text TEXT,
        redistribution_allowed INTEGER DEFAULT 1,
        redistribution_notes TEXT,
        refresh_interval_minutes INT DEFAULT 60,
        job_categories TEXT DEFAULT '["Engineering","Tech"]',
        integration_status TEXT NOT NULL DEFAULT 'integrated',
        active INTEGER DEFAULT 1,
        last_successful_at TEXT,
        last_error TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        website TEXT,
        logo_url TEXT,
        country TEXT,
        headquarters_city TEXT,
        careers_url TEXT,
        discovered_via TEXT DEFAULT 'manual',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS company_boards (
        id TEXT PRIMARY KEY,
        company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
        ats_provider TEXT NOT NULL,
        board_token TEXT NOT NULL,
        careers_url TEXT,
        api_endpoint TEXT NOT NULL,
        is_valid INTEGER DEFAULT 0,
        last_verified_at TEXT,
        last_vacancy_count INT DEFAULT 0,
        last_error TEXT,
        active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(ats_provider, board_token)
      );

      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        canonical_hash TEXT UNIQUE NOT NULL,
        external_id TEXT NOT NULL,
        source_id TEXT REFERENCES sources(id) ON DELETE SET NULL,
        company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
        board_id TEXT REFERENCES company_boards(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        company_name TEXT NOT NULL,
        company_website TEXT,
        company_logo TEXT,
        description TEXT,
        country TEXT,
        city TEXT,
        region TEXT,
        address TEXT,
        workplace_type TEXT DEFAULT 'unknown',
        employment_type TEXT,
        job_classification TEXT DEFAULT 'full-time',
        salary_min REAL,
        salary_max REAL,
        salary_range TEXT,
        salary_currency TEXT,
        posted_at TEXT,
        expires_at TEXT,
        original_source TEXT NOT NULL,
        original_url TEXT NOT NULL,
        apply_url TEXT NOT NULL,
        last_collected_at TEXT,
        last_verified_at TEXT,
        geo_accuracy TEXT DEFAULT 'unknown',
        status TEXT NOT NULL DEFAULT 'active',
        tags TEXT DEFAULT '[]',
        duplicate_sources TEXT DEFAULT '[]',
        raw_payload TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_jobs_source_external ON jobs(original_source, external_id);
      CREATE INDEX IF NOT EXISTS idx_jobs_apply_url ON jobs(apply_url);
      CREATE INDEX IF NOT EXISTS idx_jobs_original_url ON jobs(original_url);
      CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
      CREATE INDEX IF NOT EXISTS idx_jobs_country_city ON jobs(country, city);
      CREATE INDEX IF NOT EXISTS idx_jobs_workplace ON jobs(workplace_type);
      CREATE INDEX IF NOT EXISTS idx_jobs_classification ON jobs(job_classification);

      CREATE TABLE IF NOT EXISTS job_locations (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        country TEXT,
        region TEXT,
        city TEXT,
        address TEXT,
        latitude REAL,
        longitude REAL,
        geo_accuracy TEXT DEFAULT 'city',
        is_primary INTEGER DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(job_id, city, country, latitude, longitude)
      );

      CREATE INDEX IF NOT EXISTS idx_job_locations_job_id ON job_locations(job_id);
      CREATE INDEX IF NOT EXISTS idx_job_locations_lat_lon ON job_locations(latitude, longitude);

      CREATE TABLE IF NOT EXISTS ingestion_runs (
        id TEXT PRIMARY KEY,
        source_id TEXT REFERENCES sources(id) ON DELETE SET NULL,
        board_id TEXT REFERENCES company_boards(id) ON DELETE SET NULL,
        source_slug TEXT NOT NULL,
        started_at TEXT,
        finished_at TEXT,
        status TEXT NOT NULL,
        fetched_count INT DEFAULT 0,
        inserted_count INT DEFAULT 0,
        updated_count INT DEFAULT 0,
        deduplicated_count INT DEFAULT 0,
        invalid_count INT DEFAULT 0,
        expired_count INT DEFAULT 0,
        duration_ms INT DEFAULT 0,
        notes TEXT
      );

      CREATE TABLE IF NOT EXISTS source_errors (
        id TEXT PRIMARY KEY,
        source_id TEXT REFERENCES sources(id) ON DELETE SET NULL,
        run_id TEXT REFERENCES ingestion_runs(id) ON DELETE SET NULL,
        source_slug TEXT NOT NULL,
        error_type TEXT NOT NULL,
        http_status INT,
        message TEXT NOT NULL,
        occurred_at TEXT
      );
    `);
  }

  // -------------------- SOURCES --------------------
  async upsertSource(source) {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      const q = `
        INSERT INTO sources (
          slug, name, category, country_coverage, official_website, docs_url, endpoint_url,
          auth_required, api_key_required, rate_limit_per_min, attribution_required, attribution_text,
          redistribution_allowed, redistribution_notes, refresh_interval_minutes, job_categories,
          integration_status, active, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          category = EXCLUDED.category,
          country_coverage = EXCLUDED.country_coverage,
          official_website = EXCLUDED.official_website,
          docs_url = EXCLUDED.docs_url,
          endpoint_url = EXCLUDED.endpoint_url,
          auth_required = EXCLUDED.auth_required,
          api_key_required = EXCLUDED.api_key_required,
          rate_limit_per_min = EXCLUDED.rate_limit_per_min,
          attribution_required = EXCLUDED.attribution_required,
          attribution_text = EXCLUDED.attribution_text,
          redistribution_allowed = EXCLUDED.redistribution_allowed,
          redistribution_notes = EXCLUDED.redistribution_notes,
          refresh_interval_minutes = EXCLUDED.refresh_interval_minutes,
          job_categories = EXCLUDED.job_categories,
          integration_status = EXCLUDED.integration_status,
          active = EXCLUDED.active,
          updated_at = EXCLUDED.updated_at
        RETURNING *;
      `;
      const res = await this.pgPool.query(q, [
        source.slug, source.name, source.category, source.countryCoverage || ['Worldwide'],
        source.officialWebsite || null, source.docsUrl || null, source.endpointUrl,
        Boolean(source.authRequired), Boolean(source.apiKeyRequired), source.rateLimitPerMin ?? 30,
        Boolean(source.attributionRequired), source.attributionText || null,
        source.redistributionAllowed !== false, source.redistributionNotes || null,
        source.refreshIntervalMinutes ?? 60, source.jobCategories || ['Tech'],
        source.integrationStatus || 'integrated', source.active !== false, now
      ]);
      return res.rows[0];
    }

    const existing = this.sqlite.prepare('SELECT id FROM sources WHERE slug = ?').get(source.slug);
    const id = existing?.id || uuid();
    this.sqlite.prepare(`
      INSERT INTO sources (
        id, slug, name, category, country_coverage, official_website, docs_url, endpoint_url,
        auth_required, api_key_required, rate_limit_per_min, attribution_required, attribution_text,
        redistribution_allowed, redistribution_notes, refresh_interval_minutes, job_categories,
        integration_status, active, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(slug) DO UPDATE SET
        name=excluded.name,
        category=excluded.category,
        country_coverage=excluded.country_coverage,
        official_website=excluded.official_website,
        docs_url=excluded.docs_url,
        endpoint_url=excluded.endpoint_url,
        auth_required=excluded.auth_required,
        api_key_required=excluded.api_key_required,
        rate_limit_per_min=excluded.rate_limit_per_min,
        attribution_required=excluded.attribution_required,
        attribution_text=excluded.attribution_text,
        redistribution_allowed=excluded.redistribution_allowed,
        redistribution_notes=excluded.redistribution_notes,
        refresh_interval_minutes=excluded.refresh_interval_minutes,
        job_categories=excluded.job_categories,
        integration_status=excluded.integration_status,
        active=excluded.active,
        updated_at=excluded.updated_at
    `).run(
      id, source.slug, source.name, source.category, JSON.stringify(source.countryCoverage || ['Worldwide']),
      source.officialWebsite || null, source.docsUrl || null, source.endpointUrl,
      source.authRequired ? 1 : 0, source.apiKeyRequired ? 1 : 0, source.rateLimitPerMin ?? 30,
      source.attributionRequired ? 1 : 0, source.attributionText || null,
      source.redistributionAllowed !== false ? 1 : 0, source.redistributionNotes || null,
      source.refreshIntervalMinutes ?? 60, JSON.stringify(source.jobCategories || ['Tech']),
      source.integrationStatus || 'integrated', source.active !== false ? 1 : 0, now
    );
    return this.getSourceBySlug(source.slug);
  }

  async getSourceBySlug(slug) {
    await this.init();
    if (this.mode === 'postgres') {
      const r = await this.pgPool.query('SELECT * FROM sources WHERE slug = $1', [slug]);
      return r.rows[0] || null;
    }
    const row = this.sqlite.prepare('SELECT * FROM sources WHERE slug = ?').get(slug);
    return row ? this.#hydrateSource(row) : null;
  }

  async listSources({ category, status, active } = {}) {
    await this.init();
    if (this.mode === 'postgres') {
      const conds = [];
      const params = [];
      if (category) { params.push(category); conds.push(`category = $${params.length}`); }
      if (status) { params.push(status); conds.push(`integration_status = $${params.length}`); }
      if (active !== undefined) { params.push(active); conds.push(`active = $${params.length}`); }
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const r = await this.pgPool.query(`SELECT * FROM sources ${where} ORDER BY integration_status, name`, params);
      return r.rows;
    }

    const conds = [];
    const params = [];
    if (category) { conds.push('category = ?'); params.push(category); }
    if (status) { conds.push('integration_status = ?'); params.push(status); }
    if (active !== undefined) { conds.push('active = ?'); params.push(active ? 1 : 0); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const rows = this.sqlite.prepare(`SELECT * FROM sources ${where} ORDER BY integration_status, name`).all(...params);
    return rows.map(r => this.#hydrateSource(r));
  }

  async updateSourceSyncStatus(slug, { success, error = null }) {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      if (success) {
        await this.pgPool.query(
          'UPDATE sources SET last_successful_at = $1, last_error = NULL, updated_at = $1 WHERE slug = $2',
          [now, slug]
        );
      } else {
        await this.pgPool.query(
          'UPDATE sources SET last_error = $1, updated_at = $2 WHERE slug = $3',
          [error, now, slug]
        );
      }
      return;
    }
    if (success) {
      this.sqlite.prepare('UPDATE sources SET last_successful_at = ?, last_error = NULL, updated_at = ? WHERE slug = ?')
        .run(now, now, slug);
    } else {
      this.sqlite.prepare('UPDATE sources SET last_error = ?, updated_at = ? WHERE slug = ?')
        .run(error, now, slug);
    }
  }

  #hydrateSource(row) {
    return {
      ...row,
      country_coverage: JSON.parse(row.country_coverage || '[]'),
      job_categories: JSON.parse(row.job_categories || '[]'),
      auth_required: Boolean(row.auth_required),
      api_key_required: Boolean(row.api_key_required),
      attribution_required: Boolean(row.attribution_required),
      redistribution_allowed: Boolean(row.redistribution_allowed),
      active: Boolean(row.active)
    };
  }

  // -------------------- COMPANIES & BOARDS --------------------
  async upsertCompany(company) {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      const r = await this.pgPool.query(`
        INSERT INTO companies (slug, name, website, logo_url, country, headquarters_city, careers_url, discovered_via, updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          website = COALESCE(EXCLUDED.website, companies.website),
          logo_url = COALESCE(EXCLUDED.logo_url, companies.logo_url),
          country = COALESCE(EXCLUDED.country, companies.country),
          headquarters_city = COALESCE(EXCLUDED.headquarters_city, companies.headquarters_city),
          careers_url = COALESCE(EXCLUDED.careers_url, companies.careers_url),
          updated_at = EXCLUDED.updated_at
        RETURNING *;
      `, [
        company.slug, company.name, company.website || null, company.logoUrl || null,
        company.country || null, company.headquartersCity || null, company.careersUrl || null,
        company.discoveredVia || 'registry', now
      ]);
      return r.rows[0];
    }

    const existing = this.sqlite.prepare('SELECT id FROM companies WHERE slug = ?').get(company.slug);
    const id = existing?.id || uuid();
    this.sqlite.prepare(`
      INSERT INTO companies (id, slug, name, website, logo_url, country, headquarters_city, careers_url, discovered_via, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(slug) DO UPDATE SET
        name=excluded.name,
        website=COALESCE(excluded.website, companies.website),
        logo_url=COALESCE(excluded.logo_url, companies.logo_url),
        country=COALESCE(excluded.country, companies.country),
        headquarters_city=COALESCE(excluded.headquarters_city, companies.headquarters_city),
        careers_url=COALESCE(excluded.careers_url, companies.careers_url),
        updated_at=excluded.updated_at
    `).run(
      id, company.slug, company.name, company.website || null, company.logoUrl || null,
      company.country || null, company.headquartersCity || null, company.careersUrl || null,
      company.discoveredVia || 'registry', now
    );
    return this.sqlite.prepare('SELECT * FROM companies WHERE slug = ?').get(company.slug);
  }

  async upsertCompanyBoard(board) {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      const r = await this.pgPool.query(`
        INSERT INTO company_boards (
          company_id, ats_provider, board_token, careers_url, api_endpoint,
          is_valid, last_verified_at, last_vacancy_count, last_error, active
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (ats_provider, board_token) DO UPDATE SET
          company_id = COALESCE(EXCLUDED.company_id, company_boards.company_id),
          careers_url = COALESCE(EXCLUDED.careers_url, company_boards.careers_url),
          api_endpoint = EXCLUDED.api_endpoint,
          is_valid = EXCLUDED.is_valid,
          last_verified_at = EXCLUDED.last_verified_at,
          last_vacancy_count = EXCLUDED.last_vacancy_count,
          last_error = EXCLUDED.last_error,
          active = EXCLUDED.active
        RETURNING *;
      `, [
        board.companyId, board.atsProvider, board.boardToken, board.careersUrl || null,
        board.apiEndpoint, Boolean(board.isValid), board.lastVerifiedAt || now,
        board.lastVacancyCount ?? 0, board.lastError || null, board.active !== false
      ]);
      return r.rows[0];
    }

    const existing = this.sqlite.prepare('SELECT id FROM company_boards WHERE ats_provider = ? AND board_token = ?')
      .get(board.atsProvider, board.boardToken);
    const id = existing?.id || uuid();
    this.sqlite.prepare(`
      INSERT INTO company_boards (
        id, company_id, ats_provider, board_token, careers_url, api_endpoint,
        is_valid, last_verified_at, last_vacancy_count, last_error, active
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(ats_provider, board_token) DO UPDATE SET
        company_id=COALESCE(excluded.company_id, company_boards.company_id),
        careers_url=COALESCE(excluded.careers_url, company_boards.careers_url),
        api_endpoint=excluded.api_endpoint,
        is_valid=excluded.is_valid,
        last_verified_at=excluded.last_verified_at,
        last_vacancy_count=excluded.last_vacancy_count,
        last_error=excluded.last_error,
        active=excluded.active
    `).run(
      id, board.companyId, board.atsProvider, board.boardToken, board.careersUrl || null,
      board.apiEndpoint, board.isValid ? 1 : 0, board.lastVerifiedAt || now,
      board.lastVacancyCount ?? 0, board.lastError || null, board.active !== false ? 1 : 0
    );
    return this.sqlite.prepare('SELECT * FROM company_boards WHERE ats_provider = ? AND board_token = ?')
      .get(board.atsProvider, board.boardToken);
  }

  async listCompanies({ country, atsProvider, page = 1, limit = 50 } = {}) {
    await this.init();
    const offset = (page - 1) * limit;
    if (this.mode === 'postgres') {
      const conds = [];
      const params = [];
      if (country) { params.push(`%${country}%`); conds.push(`c.country ILIKE $${params.length}`); }
      if (atsProvider) { params.push(atsProvider); conds.push(`cb.ats_provider = $${params.length}`); }
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const q = `
        SELECT c.*, cb.ats_provider, cb.board_token, cb.api_endpoint, cb.is_valid, cb.last_vacancy_count, cb.last_verified_at
        FROM companies c
        LEFT JOIN company_boards cb ON cb.company_id = c.id
        ${where}
        ORDER BY cb.last_vacancy_count DESC NULLS LAST, c.name ASC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
      `;
      const rows = (await this.pgPool.query(q, [...params, limit, offset])).rows;
      return { items: rows, page, limit };
    }

    const conds = [];
    const params = [];
    if (country) { conds.push('LOWER(c.country) LIKE ?'); params.push(`%${country.toLowerCase()}%`); }
    if (atsProvider) { conds.push('cb.ats_provider = ?'); params.push(atsProvider); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const rows = this.sqlite.prepare(`
      SELECT c.*, cb.ats_provider, cb.board_token, cb.api_endpoint, cb.is_valid, cb.last_vacancy_count, cb.last_verified_at
      FROM companies c
      LEFT JOIN company_boards cb ON cb.company_id = c.id
      ${where}
      ORDER BY COALESCE(cb.last_vacancy_count, 0) DESC, c.name ASC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);
    return { items: rows.map(r => ({ ...r, is_valid: Boolean(r.is_valid) })), page, limit };
  }

  async listActiveValidBoards() {
    await this.init();
    if (this.mode === 'postgres') {
      const r = await this.pgPool.query(`
        SELECT cb.*, c.name AS company_name, c.website AS company_website, c.logo_url AS company_logo, c.country AS company_country
        FROM company_boards cb
        JOIN companies c ON c.id = cb.company_id
        WHERE cb.active = TRUE AND cb.is_valid = TRUE
      `);
      return r.rows;
    }
    return this.sqlite.prepare(`
      SELECT cb.*, c.name AS company_name, c.website AS company_website, c.logo_url AS company_logo, c.country AS company_country
      FROM company_boards cb
      JOIN companies c ON c.id = cb.company_id
      WHERE cb.active = 1 AND cb.is_valid = 1
    `).all();
  }

  // -------------------- JOBS & LOCATIONS --------------------
  async findDuplicateJob({ originalSource, externalId, applyUrl, originalUrl, canonicalHash }) {
    await this.init();
    if (this.mode === 'postgres') {
      const r = await this.pgPool.query(
        `SELECT * FROM jobs WHERE canonical_hash = $1 OR (original_source = $2 AND external_id = $3) OR apply_url = $4 OR original_url = $5 LIMIT 1`,
        [canonicalHash, originalSource, externalId, applyUrl, originalUrl]
      );
      return r.rows[0] || null;
    }
    const row = this.sqlite.prepare(
      `SELECT * FROM jobs WHERE canonical_hash = ? OR (original_source = ? AND external_id = ?) OR apply_url = ? OR original_url = ? LIMIT 1`
    ).get(canonicalHash, originalSource, externalId, applyUrl, originalUrl);
    return row ? this.#hydrateJob(row) : null;
  }

  async upsertNormalizedJob(job, locations = []) {
    await this.init();
    const now = new Date().toISOString();
    const existing = await this.findDuplicateJob({
      originalSource: job.original_source,
      externalId: job.external_id,
      applyUrl: job.apply_url,
      originalUrl: job.original_url,
      canonicalHash: job.canonical_hash
    });

    if (existing) {
      const existingSources = Array.isArray(existing.duplicate_sources) ? existing.duplicate_sources : [];
      const mergedSources = existingSources.includes(job.original_source)
        ? existingSources
        : [...existingSources, job.original_source];
      const isSameSource = existing.original_source === job.original_source;

      if (this.mode === 'postgres') {
        await this.pgPool.query(`
          UPDATE jobs SET
            title = $1,
            description = COALESCE(NULLIF($2, ''), description),
            salary_min = COALESCE($3, salary_min),
            salary_max = COALESCE($4, salary_max),
            salary_range = COALESCE($5, salary_range),
            salary_currency = COALESCE($6, salary_currency),
            expires_at = COALESCE($7, expires_at),
            status = $8,
            last_verified_at = $9,
            duplicate_sources = $10::jsonb,
            raw_payload = $11::jsonb,
            updated_at = $9
          WHERE id = $12
        `, [
          job.title, job.description, job.salary_min, job.salary_max, job.salary_range,
          job.salary_currency, job.expires_at, job.status, now,
          JSON.stringify(mergedSources), JSON.stringify(job.raw_payload), existing.id
        ]);
      } else {
        this.sqlite.prepare(`
          UPDATE jobs SET
            title=?,
            description=COALESCE(NULLIF(?, ''), description),
            salary_min=COALESCE(?, salary_min),
            salary_max=COALESCE(?, salary_max),
            salary_range=COALESCE(?, salary_range),
            salary_currency=COALESCE(?, salary_currency),
            expires_at=COALESCE(?, expires_at),
            status=?,
            last_verified_at=?,
            duplicate_sources=?,
            raw_payload=?,
            updated_at=?
          WHERE id=?
        `).run(
          job.title, job.description || '', job.salary_min ?? null, job.salary_max ?? null,
          job.salary_range || null, job.salary_currency || null, job.expires_at || null,
          job.status, now, JSON.stringify(mergedSources), JSON.stringify(job.raw_payload),
          now, existing.id
        );
      }

      await this.#upsertJobLocations(existing.id, locations);
      return { action: isSameSource ? 'updated' : 'deduplicated', id: existing.id };
    }

    const jobId = uuid();
    const dupSources = [job.original_source];

    if (this.mode === 'postgres') {
      await this.pgPool.query(`
        INSERT INTO jobs (
          id, canonical_hash, external_id, source_id, company_id, board_id,
          title, company_name, company_website, company_logo, description,
          country, city, region, address, workplace_type, employment_type, job_classification,
          salary_min, salary_max, salary_range, salary_currency, posted_at, expires_at,
          original_source, original_url, apply_url, last_collected_at, last_verified_at,
          geo_accuracy, status, tags, duplicate_sources, raw_payload
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
          $19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32::jsonb,$33::jsonb,$34::jsonb
        )
      `, [
        jobId, job.canonical_hash, job.external_id, job.source_id || null, job.company_id || null, job.board_id || null,
        job.title, job.company_name, job.company_website || null, job.company_logo || null, job.description || null,
        job.country || null, job.city || null, job.region || null, job.address || null,
        job.workplace_type || 'unknown', job.employment_type || null, job.job_classification || 'full-time',
        job.salary_min ?? null, job.salary_max ?? null, job.salary_range || null, job.salary_currency || null,
        job.posted_at || null, job.expires_at || null, job.original_source, job.original_url, job.apply_url,
        job.last_collected_at || now, job.last_verified_at || now, job.geo_accuracy || 'unknown',
        job.status || 'active', JSON.stringify(job.tags || []), JSON.stringify(dupSources),
        JSON.stringify(job.raw_payload)
      ]);
    } else {
      this.sqlite.prepare(`
        INSERT INTO jobs (
          id, canonical_hash, external_id, source_id, company_id, board_id,
          title, company_name, company_website, company_logo, description,
          country, city, region, address, workplace_type, employment_type, job_classification,
          salary_min, salary_max, salary_range, salary_currency, posted_at, expires_at,
          original_source, original_url, apply_url, last_collected_at, last_verified_at,
          geo_accuracy, status, tags, duplicate_sources, raw_payload
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        jobId, job.canonical_hash, job.external_id, job.source_id || null, job.company_id || null, job.board_id || null,
        job.title, job.company_name, job.company_website || null, job.company_logo || null, job.description || null,
        job.country || null, job.city || null, job.region || null, job.address || null,
        job.workplace_type || 'unknown', job.employment_type || null, job.job_classification || 'full-time',
        job.salary_min ?? null, job.salary_max ?? null, job.salary_range || null, job.salary_currency || null,
        job.posted_at || null, job.expires_at || null, job.original_source, job.original_url, job.apply_url,
        job.last_collected_at || now, job.last_verified_at || now, job.geo_accuracy || 'unknown',
        job.status || 'active', JSON.stringify(job.tags || []), JSON.stringify(dupSources),
        JSON.stringify(job.raw_payload)
      );
    }

    await this.#upsertJobLocations(jobId, locations);
    return { action: 'inserted', id: jobId };
  }

  async #upsertJobLocations(jobId, locations = []) {
    for (let i = 0; i < locations.length; i++) {
      const loc = locations[i];
      if (!loc) continue;
      if (this.mode === 'postgres') {
        await this.pgPool.query(`
          INSERT INTO job_locations (
            job_id, country, region, city, address, latitude, longitude, coordinates, geo_accuracy, is_primary
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,
            CASE WHEN $6 IS NOT NULL AND $7 IS NOT NULL THEN ST_SetSRID(ST_MakePoint($7, $6), 4326)::geography ELSE NULL END,
            $8,$9
          )
          ON CONFLICT (job_id, city, country, latitude, longitude) DO NOTHING
        `, [
          jobId, loc.country || null, loc.region || null, loc.city || null, loc.address || null,
          loc.latitude ?? null, loc.longitude ?? null, loc.geo_accuracy || 'city', i === 0
        ]);
      } else {
        this.sqlite.prepare(`
          INSERT OR IGNORE INTO job_locations (
            id, job_id, country, region, city, address, latitude, longitude, geo_accuracy, is_primary
          ) VALUES (?,?,?,?,?,?,?,?,?,?)
        `).run(
          uuid(), jobId, loc.country || '', loc.region || null, loc.city || '', loc.address || null,
          loc.latitude ?? null, loc.longitude ?? null, loc.geo_accuracy || 'city', i === 0 ? 1 : 0
        );
      }
    }
  }

  async queryJobs({
    q, country, city, workplaceType, classification, source, company, status = 'active',
    lat, lon, radiusKm = 50, page = 1, limit = 50
  } = {}) {
    await this.init();
    const offset = (page - 1) * limit;

    if (this.mode === 'postgres') {
      const conds = ['j.status = $1'];
      const params = [status];
      if (q) { params.push(`%${q}%`); conds.push(`(j.title ILIKE $${params.length} OR j.company_name ILIKE $${params.length} OR j.description ILIKE $${params.length})`); }
      if (country) { params.push(`%${country}%`); conds.push(`j.country ILIKE $${params.length}`); }
      if (city) { params.push(`%${city}%`); conds.push(`j.city ILIKE $${params.length}`); }
      if (workplaceType) { params.push(workplaceType); conds.push(`j.workplace_type = $${params.length}`); }
      if (classification) { params.push(classification); conds.push(`j.job_classification = $${params.length}`); }
      if (source) { params.push(source); conds.push(`j.original_source = $${params.length}`); }
      if (company) { params.push(`%${company}%`); conds.push(`j.company_name ILIKE $${params.length}`); }

      let geoJoin = 'LEFT JOIN job_locations jl ON jl.job_id = j.id AND jl.is_primary = TRUE';
      let distSelect = 'NULL::float AS distance_meters';
      let orderBy = 'j.posted_at DESC NULLS LAST, j.created_at DESC';

      if (lat !== undefined && lon !== undefined) {
        const latIdx = params.push(Number(lat));
        const lonIdx = params.push(Number(lon));
        const radIdx = params.push(Number(radiusKm) * 1000);
        geoJoin = 'JOIN job_locations jl ON jl.job_id = j.id';
        conds.push(`jl.coordinates IS NOT NULL AND ST_DWithin(jl.coordinates, ST_SetSRID(ST_MakePoint($${lonIdx}, $${latIdx}), 4326)::geography, $${radIdx})`);
        distSelect = `ROUND(ST_Distance(jl.coordinates, ST_SetSRID(ST_MakePoint($${lonIdx}, $${latIdx}), 4326)::geography)::numeric, 1)::float AS distance_meters`;
        orderBy = 'distance_meters ASC';
      }

      const where = `WHERE ${conds.join(' AND ')}`;
      const countRes = await this.pgPool.query(`SELECT COUNT(DISTINCT j.id) AS total FROM jobs j ${geoJoin} ${where}`, params);
      const total = Number(countRes.rows[0]?.total || 0);

      const rowsRes = await this.pgPool.query(`
        SELECT DISTINCT ON (j.id) j.*, jl.latitude, jl.longitude, ${distSelect}
        FROM jobs j
        ${geoJoin}
        ${where}
        ORDER BY j.id, ${orderBy}
      `, params);

      const sorted = rowsRes.rows.slice(offset, offset + limit);
      return { items: sorted, total, page, limit };
    }

    const conds = ['j.status = ?'];
    const params = [status];
    if (q) {
      const like = `%${q.toLowerCase()}%`;
      conds.push('(LOWER(j.title) LIKE ? OR LOWER(j.company_name) LIKE ? OR LOWER(COALESCE(j.description, \'\')) LIKE ?)');
      params.push(like, like, like);
    }
    if (country) { conds.push('LOWER(COALESCE(j.country, \'\')) LIKE ?'); params.push(`%${country.toLowerCase()}%`); }
    if (city) { conds.push('LOWER(COALESCE(j.city, \'\')) LIKE ?'); params.push(`%${city.toLowerCase()}%`); }
    if (workplaceType) { conds.push('j.workplace_type = ?'); params.push(workplaceType); }
    if (classification) { conds.push('j.job_classification = ?'); params.push(classification); }
    if (source) { conds.push('j.original_source = ?'); params.push(source); }
    if (company) { conds.push('LOWER(j.company_name) LIKE ?'); params.push(`%${company.toLowerCase()}%`); }

    const where = `WHERE ${conds.join(' AND ')}`;

    if (lat !== undefined && lon !== undefined) {
      const targetLat = Number(lat);
      const targetLon = Number(lon);
      const maxMeters = Number(radiusKm) * 1000;
      const rows = this.sqlite.prepare(`
        SELECT j.*, jl.latitude, jl.longitude
        FROM jobs j
        JOIN job_locations jl ON jl.job_id = j.id
        ${where} AND jl.latitude IS NOT NULL AND jl.longitude IS NOT NULL
      `).all(...params);

      const bestByJob = new Map();
      for (const row of rows) {
        const d = calculateDistanceMeters(targetLat, targetLon, row.latitude, row.longitude);
        if (d <= maxMeters) {
          const prev = bestByJob.get(row.id);
          if (!prev || d < prev.distance_meters) {
            bestByJob.set(row.id, { ...this.#hydrateJob(row), distance_meters: d });
          }
        }
      }
      const allMatched = Array.from(bestByJob.values()).sort((a, b) => a.distance_meters - b.distance_meters);
      return { items: allMatched.slice(offset, offset + limit), total: allMatched.length, page, limit };
    }

    const total = this.sqlite.prepare(`SELECT COUNT(*) AS total FROM jobs j ${where}`).get(...params)?.total || 0;
    const rows = this.sqlite.prepare(`
      SELECT j.*, jl.latitude, jl.longitude
      FROM jobs j
      LEFT JOIN job_locations jl ON jl.job_id = j.id AND jl.is_primary = 1
      ${where}
      ORDER BY COALESCE(j.posted_at, j.created_at) DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    return { items: rows.map(r => this.#hydrateJob(r)), total, page, limit };
  }

  async getJobById(id) {
    await this.init();
    if (this.mode === 'postgres') {
      const j = (await this.pgPool.query('SELECT * FROM jobs WHERE id = $1', [id])).rows[0];
      if (!j) return null;
      const locs = (await this.pgPool.query('SELECT * FROM job_locations WHERE job_id = $1', [id])).rows;
      return { ...j, locations: locs };
    }
    const row = this.sqlite.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
    if (!row) return null;
    const locs = this.sqlite.prepare('SELECT * FROM job_locations WHERE job_id = ?').all(id);
    return { ...this.#hydrateJob(row), locations: locs };
  }

  async queryMapJobs({ lat, lon, radiusKm = 50, bbox, workplaceType, source, limit = 500 } = {}) {
    await this.init();
    if (lat !== undefined && lon !== undefined) {
      return this.queryJobs({ lat, lon, radiusKm, workplaceType, source, page: 1, limit });
    }

    if (this.mode === 'postgres') {
      const conds = [`j.status = 'active'`, 'jl.latitude IS NOT NULL', 'jl.longitude IS NOT NULL'];
      const params = [];
      if (bbox) {
        const [minLon, minLat, maxLon, maxLat] = bbox.split(',').map(Number);
        params.push(minLon, minLat, maxLon, maxLat);
        conds.push(`jl.longitude BETWEEN $1 AND $3 AND jl.latitude BETWEEN $2 AND $4`);
      }
      if (workplaceType) { params.push(workplaceType); conds.push(`j.workplace_type = $${params.length}`); }
      if (source) { params.push(source); conds.push(`j.original_source = $${params.length}`); }
      params.push(limit);
      const rows = (await this.pgPool.query(`
        SELECT j.id, j.title, j.company_name, j.country, j.city, j.workplace_type, j.salary_range,
               j.original_source, j.apply_url, jl.latitude, jl.longitude, jl.geo_accuracy
        FROM jobs j
        JOIN job_locations jl ON jl.job_id = j.id
        WHERE ${conds.join(' AND ')}
        LIMIT $${params.length}
      `, params)).rows;
      return { items: rows, total: rows.length };
    }

    const conds = [`j.status = 'active'`, 'jl.latitude IS NOT NULL', 'jl.longitude IS NOT NULL'];
    const params = [];
    if (bbox) {
      const [minLon, minLat, maxLon, maxLat] = bbox.split(',').map(Number);
      conds.push('jl.longitude BETWEEN ? AND ? AND jl.latitude BETWEEN ? AND ?');
      params.push(minLon, maxLon, minLat, maxLat);
    }
    if (workplaceType) { conds.push('j.workplace_type = ?'); params.push(workplaceType); }
    if (source) { conds.push('j.original_source = ?'); params.push(source); }
    params.push(limit);

    const rows = this.sqlite.prepare(`
      SELECT j.id, j.title, j.company_name, j.country, j.city, j.workplace_type, j.salary_range,
             j.original_source, j.apply_url, jl.latitude, jl.longitude, jl.geo_accuracy
      FROM jobs j
      JOIN job_locations jl ON jl.job_id = j.id
      WHERE ${conds.join(' AND ')}
      LIMIT ?
    `).all(...params);
    return { items: rows, total: rows.length };
  }

  async markExpiredJobs() {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      const r = await this.pgPool.query(
        `UPDATE jobs SET status = 'expired', updated_at = $1 WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < $1`,
        [now]
      );
      return r.rowCount || 0;
    }
    const r = this.sqlite.prepare(
      `UPDATE jobs SET status = 'expired', updated_at = ? WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < ?`
    ).run(now, now);
    return r.changes || 0;
  }

  #hydrateJob(row) {
    return {
      ...row,
      tags: typeof row.tags === 'string' ? JSON.parse(row.tags || '[]') : (row.tags || []),
      duplicate_sources: typeof row.duplicate_sources === 'string' ? JSON.parse(row.duplicate_sources || '[]') : (row.duplicate_sources || []),
      raw_payload: typeof row.raw_payload === 'string' ? JSON.parse(row.raw_payload || '{}') : (row.raw_payload || {})
    };
  }

  // -------------------- RUNS & ERRORS --------------------
  async startIngestionRun({ sourceId = null, boardId = null, sourceSlug }) {
    await this.init();
    const id = uuid();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      await this.pgPool.query(
        `INSERT INTO ingestion_runs (id, source_id, board_id, source_slug, started_at, status) VALUES ($1,$2,$3,$4,$5,'running')`,
        [id, sourceId, boardId, sourceSlug, now]
      );
    } else {
      this.sqlite.prepare(
        `INSERT INTO ingestion_runs (id, source_id, board_id, source_slug, started_at, status) VALUES (?,?,?,?,?,'running')`
      ).run(id, sourceId, boardId, sourceSlug, now);
    }
    return id;
  }

  async finishIngestionRun(runId, stats) {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      await this.pgPool.query(`
        UPDATE ingestion_runs SET
          finished_at=$1, status=$2, fetched_count=$3, inserted_count=$4, updated_count=$5,
          deduplicated_count=$6, invalid_count=$7, expired_count=$8, duration_ms=$9, notes=$10
        WHERE id=$11
      `, [
        now, stats.status, stats.fetched || 0, stats.inserted || 0, stats.updated || 0,
        stats.deduplicated || 0, stats.invalid || 0, stats.expired || 0, stats.durationMs || 0,
        stats.notes || null, runId
      ]);
      return;
    }
    this.sqlite.prepare(`
      UPDATE ingestion_runs SET
        finished_at=?, status=?, fetched_count=?, inserted_count=?, updated_count=?,
        deduplicated_count=?, invalid_count=?, expired_count=?, duration_ms=?, notes=?
      WHERE id=?
    `).run(
      now, stats.status, stats.fetched || 0, stats.inserted || 0, stats.updated || 0,
      stats.deduplicated || 0, stats.invalid || 0, stats.expired || 0, stats.durationMs || 0,
      stats.notes || null, runId
    );
  }

  async logSourceError({ sourceId = null, runId = null, sourceSlug, errorType, httpStatus = null, message }) {
    await this.init();
    const now = new Date().toISOString();
    if (this.mode === 'postgres') {
      await this.pgPool.query(
        `INSERT INTO source_errors (source_id, run_id, source_slug, error_type, http_status, message, occurred_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [sourceId, runId, sourceSlug, errorType, httpStatus, message, now]
      );
      return;
    }
    this.sqlite.prepare(
      `INSERT INTO source_errors (id, source_id, run_id, source_slug, error_type, http_status, message, occurred_at) VALUES (?,?,?,?,?,?,?,?)`
    ).run(uuid(), sourceId, runId, sourceSlug, errorType, httpStatus, message, now);
  }

  async getIngestionStatus(limit = 30) {
    await this.init();
    if (this.mode === 'postgres') {
      const runs = (await this.pgPool.query(`SELECT * FROM ingestion_runs ORDER BY started_at DESC LIMIT $1`, [limit])).rows;
      const errors = (await this.pgPool.query(`SELECT * FROM source_errors ORDER BY occurred_at DESC LIMIT $1`, [limit])).rows;
      return { runs, errors };
    }
    const runs = this.sqlite.prepare(`SELECT * FROM ingestion_runs ORDER BY started_at DESC LIMIT ?`).all(limit);
    const errors = this.sqlite.prepare(`SELECT * FROM source_errors ORDER BY occurred_at DESC LIMIT ?`).all(limit);
    return { runs, errors };
  }

  async getStats() {
    await this.init();
    if (this.mode === 'postgres') {
      const totalJobs = Number((await this.pgPool.query(`SELECT COUNT(*) FROM jobs WHERE status = 'active'`)).rows[0].count);
      const totalLocations = Number((await this.pgPool.query(`SELECT COUNT(*) FROM job_locations WHERE latitude IS NOT NULL`)).rows[0].count);
      const totalCompanies = Number((await this.pgPool.query(`SELECT COUNT(*) FROM companies`)).rows[0].count);
      const validBoards = Number((await this.pgPool.query(`SELECT COUNT(*) FROM company_boards WHERE is_valid = TRUE`)).rows[0].count);
      const bySource = (await this.pgPool.query(`SELECT original_source AS source, COUNT(*)::int AS count FROM jobs WHERE status='active' GROUP BY original_source ORDER BY count DESC`)).rows;
      const byCountry = (await this.pgPool.query(`SELECT COALESCE(country, 'Remote / Unspecified') AS country, COUNT(*)::int AS count FROM jobs WHERE status='active' GROUP BY country ORDER BY count DESC LIMIT 20`)).rows;
      const byWorkplace = (await this.pgPool.query(`SELECT workplace_type, COUNT(*)::int AS count FROM jobs WHERE status='active' GROUP BY workplace_type`)).rows;
      const byClassification = (await this.pgPool.query(`SELECT job_classification, COUNT(*)::int AS count FROM jobs WHERE status='active' GROUP BY job_classification`)).rows;
      return { storageEngine: 'postgres-postgis', totalJobs, totalLocations, totalCompanies, validBoards, bySource, byCountry, byWorkplace, byClassification };
    }

    const totalJobs = this.sqlite.prepare(`SELECT COUNT(*) AS c FROM jobs WHERE status = 'active'`).get().c;
    const totalLocations = this.sqlite.prepare(`SELECT COUNT(*) AS c FROM job_locations WHERE latitude IS NOT NULL`).get().c;
    const totalCompanies = this.sqlite.prepare(`SELECT COUNT(*) AS c FROM companies`).get().c;
    const validBoards = this.sqlite.prepare(`SELECT COUNT(*) AS c FROM company_boards WHERE is_valid = 1`).get().c;
    const bySource = this.sqlite.prepare(`SELECT original_source AS source, COUNT(*) AS count FROM jobs WHERE status='active' GROUP BY original_source ORDER BY count DESC`).all();
    const byCountry = this.sqlite.prepare(`SELECT COALESCE(NULLIF(country,''), 'Remote / Unspecified') AS country, COUNT(*) AS count FROM jobs WHERE status='active' GROUP BY country ORDER BY count DESC LIMIT 20`).all();
    const byWorkplace = this.sqlite.prepare(`SELECT workplace_type, COUNT(*) AS count FROM jobs WHERE status='active' GROUP BY workplace_type`).all();
    const byClassification = this.sqlite.prepare(`SELECT job_classification, COUNT(*) AS count FROM jobs WHERE status='active' GROUP BY job_classification`).all();
    return {
      storageEngine: 'sqlite-local',
      sqlitePath: SQLITE_PATH,
      totalJobs,
      totalLocations,
      totalCompanies,
      validBoards,
      bySource,
      byCountry,
      byWorkplace,
      byClassification
    };
  }
}

export const storage = new JobStorage();
