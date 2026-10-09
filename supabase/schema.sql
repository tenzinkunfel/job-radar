-- ============================================================================
-- JOBRADAR PRODUCTION POSTGRESQL + POSTGIS SPATIAL SCHEMA
-- ============================================================================
-- Run this in your Supabase SQL Editor (Database -> SQL Editor -> New Query)

-- 1. Enable geospatial extensions (PostGIS)
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Create Jobs Table with Geography Point
CREATE TABLE IF NOT EXISTS jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location_name TEXT NOT NULL,
  coordinates GEOGRAPHY(Point, 4326) NOT NULL,
  salary_range TEXT DEFAULT 'Competitive',
  experience_level TEXT DEFAULT 'Entry-level',
  job_type TEXT DEFAULT 'Full-time',
  apply_url TEXT NOT NULL,
  description TEXT,
  tags TEXT[] DEFAULT '{}',
  scam_risk_score INT DEFAULT 0,
  is_verified BOOLEAN DEFAULT TRUE,
  verified_badge TEXT DEFAULT 'Verified Employer',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create Spatial GIST Index for ultra-fast radius searches (<5ms)
CREATE INDEX IF NOT EXISTS idx_jobs_geo ON jobs USING GIST(coordinates);
CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_scam_score ON jobs(scam_risk_score);

-- 4. Fast Spatial Query Function (Called directly by your UI via Supabase RPC)
CREATE OR REPLACE FUNCTION get_jobs_nearby(
  user_lat FLOAT,
  user_lon FLOAT,
  radius_meters FLOAT DEFAULT 25000
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  company TEXT,
  location_name TEXT,
  latitude FLOAT,
  longitude FLOAT,
  salary_range TEXT,
  experience_level TEXT,
  job_type TEXT,
  distance_meters FLOAT,
  scam_risk_score INT,
  is_verified BOOLEAN,
  verified_badge TEXT,
  apply_url TEXT,
  description TEXT,
  tags TEXT[],
  created_at TIMESTAMP WITH TIME ZONE
) LANGUAGE SQL STABLE AS $$
  SELECT 
    id,
    title,
    company,
    location_name,
    ST_Y(coordinates::geometry) AS latitude,
    ST_X(coordinates::geometry) AS longitude,
    salary_range,
    experience_level,
    job_type,
    ROUND(ST_Distance(coordinates, ST_SetSRID(ST_MakePoint(user_lon, user_lat), 4326)::geography)::numeric, 1)::FLOAT AS distance_meters,
    scam_risk_score,
    is_verified,
    verified_badge,
    apply_url,
    description,
    tags,
    created_at
  FROM jobs
  WHERE ST_DWithin(coordinates, ST_SetSRID(ST_MakePoint(user_lon, user_lat), 4326)::geography, radius_meters)
  ORDER BY distance_meters ASC;
$$;

-- 5. Scam Reports Table
CREATE TABLE IF NOT EXISTS scam_reports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  reporter_email TEXT,
  reported_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scam_reports_job ON scam_reports(job_id);

-- 6. Enable Row-Level Security (RLS)
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE scam_reports ENABLE ROW LEVEL SECURITY;

-- Allow public read access to jobs
CREATE POLICY "Allow public read access to jobs" 
  ON jobs FOR SELECT 
  USING (true);

-- Allow public insertion to scam reports
CREATE POLICY "Allow public inserts to scam reports" 
  ON scam_reports FOR INSERT 
  WITH CHECK (true);

-- 7. Seed Initial Sample Verified Jobs for Demo Hubs
INSERT INTO jobs (title, company, location_name, coordinates, salary_range, experience_level, job_type, apply_url, description, tags, scam_risk_score, is_verified, verified_badge)
VALUES
  -- Bengaluru tech hub
  ('Junior Frontend Engineer', 'Razorpay', 'Koramangala, Bengaluru', ST_SetSRID(ST_MakePoint(77.6245, 12.9352), 4326)::geography, '₹12L - ₹18L/yr', 'Entry-level', 'Full-time', 'https://razorpay.com/jobs', 'Join the core checkout experience team building resilient React interfaces.', ARRAY['React', 'TypeScript', 'Tailwind'], 0, TRUE, 'Top Tier Fintech'),
  ('Associate AI Engineer', 'Swiggy', 'Indiranagar, Bengaluru', ST_SetSRID(ST_MakePoint(77.6411, 12.9719), 4326)::geography, '₹14L - ₹22L/yr', 'Entry-level', 'Hybrid', 'https://swiggy.com/careers', 'Build real-time dispatch routing and ML feature stores for hyper-local delivery.', ARRAY['Python', 'PyTorch', 'FastAPI'], 0, TRUE, 'Verified Enterprise'),
  ('Product Designer (UI/UX)', 'Cred', 'HAL 2nd Stage, Bengaluru', ST_SetSRID(ST_MakePoint(77.6387, 12.9665), 4326)::geography, '₹10L - ₹16L/yr', 'Entry-level', 'On-site', 'https://cred.club/careers', 'Craft delightful micro-interactions and dark-mode mobile flows.', ARRAY['Figma', 'Prototyping', 'Design Systems'], 5, TRUE, 'Verified Employer'),
  ('Junior Backend Developer', 'Zepto Tech Hub', 'HSR Layout, Bengaluru', ST_SetSRID(ST_MakePoint(77.6389, 12.9121), 4326)::geography, '₹11L - ₹15L/yr', 'Entry-level', 'Full-time', 'https://zepto.com/careers', 'Scale Golang microservices handling millions of quick-commerce orders.', ARRAY['Go', 'PostgreSQL', 'Redis'], 0, TRUE, 'Fast Growing Startup'),
  ('Data Analyst Intern', 'Flipkart HQ', 'Bellandur, Bengaluru', ST_SetSRID(ST_MakePoint(77.6744, 12.9279), 4326)::geography, '₹40k - ₹60k/mo', 'Internship', 'Hybrid', 'https://flipkart.com/careers', 'Analyze catalog search metrics and customer journey funnels.', ARRAY['SQL', 'Python', 'PowerBI'], 0, TRUE, 'Fortune 500 Sub'),
  
  -- San Francisco tech hub
  ('Frontend Software Engineer', 'Stripe', 'South of Market, San Francisco', ST_SetSRID(ST_MakePoint(-122.3980, 37.7765), 4326)::geography, '$130k - $160k/yr', 'Entry-level', 'Hybrid', 'https://stripe.com/jobs', 'Build next-generation dashboard payments infrastructure.', ARRAY['React', 'TypeScript', 'GraphQL'], 0, TRUE, 'Verified Leader'),
  ('Full Stack Engineer', 'Supabase Labs', 'Mission District, San Francisco', ST_SetSRID(ST_MakePoint(-122.4194, 37.7648), 4326)::geography, '$120k - $150k/yr', 'Entry-level', 'Remote-friendly', 'https://supabase.com/careers', 'Contribute to open source Postgres tools, real-time engines and Studio.', ARRAY['Next.js', 'Postgres', 'Rust'], 0, TRUE, 'Open Source Core'),
  ('Junior iOS Developer', 'Uber Technologies', 'Mission Bay, San Francisco', ST_SetSRID(ST_MakePoint(-122.3892, 37.7682), 4326)::geography, '$135k - $165k/yr', 'Entry-level', 'On-site', 'https://uber.com/careers', 'Develop rider and earner map-first experiences on iOS.', ARRAY['Swift', 'SwiftUI', 'MapKit'], 0, TRUE, 'Verified Enterprise'),
  
  -- London tech hub
  ('Graduate Software Developer', 'Monzo Bank', 'Finsbury Square, London', ST_SetSRID(ST_MakePoint(-0.0881, 51.5207), 4326)::geography, '£45k - £55k/yr', 'Graduate', 'Hybrid', 'https://monzo.com/careers', 'Develop banking microservices and high-throughput ledger pipelines.', ARRAY['Go', 'Kubernetes', 'AWS'], 0, TRUE, 'Verified Fintech'),
  ('Junior React Engineer', 'Deliveroo Tech', 'The River Building, London', ST_SetSRID(ST_MakePoint(-0.0898, 51.5101), 4326)::geography, '£40k - £50k/yr', 'Entry-level', 'On-site', 'https://deliveroo.co.uk/careers', 'Design ultra-responsive consumer ordering web applications.', ARRAY['React', 'TypeScript', 'CSS3'], 0, TRUE, 'Verified Enterprise')
ON CONFLICT DO NOTHING;
