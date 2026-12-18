-- ============================================================================
-- JOBRADAR WORLDWIDE AGGREGATION ENGINE — POSTGRESQL + POSTGIS SCHEMA
-- ============================================================================
-- Supports millions of normalized job listings across portals, RSS/XML feeds,
-- and company ATS boards with full source health and audit logging.

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Sources Registry
CREATE TABLE IF NOT EXISTS sources (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- 'portal', 'oss_feed', 'news_feed', 'ats_provider', 'government'
  country_coverage TEXT[] DEFAULT ARRAY['Worldwide'],
  official_website TEXT,
  docs_url TEXT,
  endpoint_url TEXT NOT NULL,
  auth_required BOOLEAN DEFAULT FALSE,
  api_key_required BOOLEAN DEFAULT FALSE,
  rate_limit_per_min INT DEFAULT 30,
  attribution_required BOOLEAN DEFAULT FALSE,
  attribution_text TEXT,
  redistribution_allowed BOOLEAN DEFAULT TRUE,
  redistribution_notes TEXT,
  refresh_interval_minutes INT DEFAULT 60,
  job_categories TEXT[] DEFAULT ARRAY['Engineering', 'Tech'],
  integration_status TEXT NOT NULL DEFAULT 'integrated', -- 'integrated' | 'tested_not_integrated' | 'requires_registration' | 'requires_permission' | 'unavailable_discontinued'
  active BOOLEAN DEFAULT TRUE,
  last_successful_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sources_active ON sources(active);
CREATE INDEX IF NOT EXISTS idx_sources_category ON sources(category);
CREATE INDEX IF NOT EXISTS idx_sources_status ON sources(integration_status);

-- 2. Companies Registry
CREATE TABLE IF NOT EXISTS companies (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  website TEXT,
  logo_url TEXT,
  country TEXT,
  headquarters_city TEXT,
  careers_url TEXT,
  discovered_via TEXT DEFAULT 'manual',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companies_country ON companies(country);
CREATE INDEX IF NOT EXISTS idx_companies_name ON companies(LOWER(name));

-- 3. Discovered & Validated Company ATS Boards
CREATE TABLE IF NOT EXISTS company_boards (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  ats_provider TEXT NOT NULL, -- 'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'personio', 'teamtailor', 'breezy'
  board_token TEXT NOT NULL,
  careers_url TEXT,
  api_endpoint TEXT NOT NULL,
  is_valid BOOLEAN DEFAULT FALSE,
  last_verified_at TIMESTAMPTZ,
  last_vacancy_count INT DEFAULT 0,
  last_error TEXT,
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(ats_provider, board_token)
);

CREATE INDEX IF NOT EXISTS idx_company_boards_provider ON company_boards(ats_provider);
CREATE INDEX IF NOT EXISTS idx_company_boards_active ON company_boards(active, is_valid);

-- 4. Normalized Jobs Table
CREATE TABLE IF NOT EXISTS jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  canonical_hash TEXT UNIQUE NOT NULL,
  external_id TEXT NOT NULL,
  source_id UUID REFERENCES sources(id) ON DELETE SET NULL,
  company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
  board_id UUID REFERENCES company_boards(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  company_website TEXT,
  company_logo TEXT,
  description TEXT,
  country TEXT,
  city TEXT,
  region TEXT,
  address TEXT,
  workplace_type TEXT DEFAULT 'unknown', -- 'remote' | 'hybrid' | 'onsite' | 'unknown'
  employment_type TEXT,
  job_classification TEXT DEFAULT 'full-time', -- 'full-time' | 'part-time' | 'internship' | 'contract' | 'freelance'
  salary_min NUMERIC,
  salary_max NUMERIC,
  salary_range TEXT,
  salary_currency TEXT,
  posted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  original_source TEXT NOT NULL,
  original_url TEXT NOT NULL,
  apply_url TEXT NOT NULL,
  last_collected_at TIMESTAMPTZ DEFAULT NOW(),
  last_verified_at TIMESTAMPTZ DEFAULT NOW(),
  geo_accuracy TEXT DEFAULT 'unknown', -- 'exact_address' | 'city' | 'region' | 'country' | 'remote_only' | 'unknown'
  status TEXT NOT NULL DEFAULT 'active', -- 'active' | 'expired' | 'invalid'
  tags JSONB DEFAULT '[]'::jsonb,
  duplicate_sources JSONB DEFAULT '[]'::jsonb,
  raw_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_source_external ON jobs(original_source, external_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_workplace ON jobs(workplace_type);
CREATE INDEX IF NOT EXISTS idx_jobs_classification ON jobs(job_classification);
CREATE INDEX IF NOT EXISTS idx_jobs_country_city ON jobs(country, city);
CREATE INDEX IF NOT EXISTS idx_jobs_posted_at ON jobs(posted_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_jobs_apply_url ON jobs(apply_url);
CREATE INDEX IF NOT EXISTS idx_jobs_original_url ON jobs(original_url);
CREATE INDEX IF NOT EXISTS idx_jobs_tags_gin ON jobs USING GIN(tags);

-- 5. Job Locations (1:N for multi-city / multi-office vacancies) with PostGIS Geography
CREATE TABLE IF NOT EXISTS job_locations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  country TEXT,
  region TEXT,
  city TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  coordinates GEOGRAPHY(Point, 4326),
  geo_accuracy TEXT DEFAULT 'city',
  is_primary BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(job_id, city, country, latitude, longitude)
);

CREATE INDEX IF NOT EXISTS idx_job_locations_geo ON job_locations USING GIST(coordinates);
CREATE INDEX IF NOT EXISTS idx_job_locations_job_id ON job_locations(job_id);
CREATE INDEX IF NOT EXISTS idx_job_locations_country_city ON job_locations(country, city);

-- 6. Ingestion Runs (Audit & Scheduling Telemetry)
CREATE TABLE IF NOT EXISTS ingestion_runs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  source_id UUID REFERENCES sources(id) ON DELETE SET NULL,
  board_id UUID REFERENCES company_boards(id) ON DELETE SET NULL,
  source_slug TEXT NOT NULL,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'running', -- 'running' | 'success' | 'partial' | 'failed'
  fetched_count INT DEFAULT 0,
  inserted_count INT DEFAULT 0,
  updated_count INT DEFAULT 0,
  deduplicated_count INT DEFAULT 0,
  invalid_count INT DEFAULT 0,
  expired_count INT DEFAULT 0,
  duration_ms INT DEFAULT 0,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_ingestion_runs_source ON ingestion_runs(source_slug, started_at DESC);

-- 7. Source Errors Log
CREATE TABLE IF NOT EXISTS source_errors (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  source_id UUID REFERENCES sources(id) ON DELETE SET NULL,
  run_id UUID REFERENCES ingestion_runs(id) ON DELETE SET NULL,
  source_slug TEXT NOT NULL,
  error_type TEXT NOT NULL, -- 'http_error' | 'timeout' | 'parse_error' | 'rate_limit' | 'validation_error'
  http_status INT,
  message TEXT NOT NULL,
  occurred_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_source_errors_slug ON source_errors(source_slug, occurred_at DESC);
