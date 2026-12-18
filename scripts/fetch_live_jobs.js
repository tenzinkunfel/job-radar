import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import { evaluateScamScore } from '../src/services/scamDetector.js';
import { getLiveJobPool } from '../src/services/jobsApi.js';

export { evaluateScamScore };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LIVE_JOBS_FILE = path.join(__dirname, '..', 'src', 'data', 'live_jobs.json');

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

let supabase = null;
if (SUPABASE_URL && SUPABASE_SERVICE_KEY && !SUPABASE_URL.includes('your-project')) {
  supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  console.log('🔗 Connected to Supabase:', SUPABASE_URL);
}

/**
 * Fetch live real jobs across Hacker News, Arbeitnow, Remotive, Jobicy,
 * Greenhouse, Ashby, and Lever, and save a compact real snapshot to src/data/live_jobs.json.
 */
export async function fetchLiveJobs(maxSnapshot = 250) {
  console.log('📡 Fetching real jobs from News, Open-Source, and Official ATS feeds...');
  const { pool, sourceStats } = await getLiveJobPool(true);

  console.log(`✅ Fetched ${pool.length} unique real jobs (${sourceStats.activeFeeds} active feeds):`);
  console.log(`   • Hacker News (Who is Hiring): ${sourceStats.hackerNews}`);
  console.log(`   • Open Boards (Arbeitnow/Remotive/Jobicy): ${sourceStats.openBoards}`);
  console.log(`   • Official Company ATS (Greenhouse/Ashby/Lever): ${sourceStats.officialAts}`);

  // Keep a well-distributed snapshot (prioritizing geocoded physical roles + HN + remote)
  const physical = pool.filter(j => j.latitude && j.longitude);
  const remote = pool.filter(j => !j.latitude && j.is_remote);
  const snapshot = [
    ...physical.slice(0, Math.round(maxSnapshot * 0.75)),
    ...remote.slice(0, Math.round(maxSnapshot * 0.25))
  ];

  fs.writeFileSync(LIVE_JOBS_FILE, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`💾 Saved ${snapshot.length} real jobs to ${LIVE_JOBS_FILE}`);

  if (supabase) {
    let upserted = 0;
    for (const job of physical.slice(0, 50)) {
      try {
        await supabase.from('jobs').upsert({
          title: job.title,
          company: job.company,
          location_name: job.location_name,
          coordinates: `POINT(${job.longitude} ${job.latitude})`,
          salary_range: job.salary_range,
          experience_level: job.experience_level,
          job_type: job.job_type,
          apply_url: job.apply_url,
          description: job.description,
          tags: job.tags,
          scam_risk_score: job.scam_risk_score,
          is_verified: job.is_verified,
          verified_badge: job.verified_badge
        }, { onConflict: 'apply_url' });
        upserted++;
      } catch (e) {
        console.warn('Supabase upsert warning:', e.message);
      }
    }
    console.log(`☁️ Upserted ${upserted} jobs to Supabase PostGIS.`);
  }

  return snapshot;
}

if (process.argv[1] && (process.argv[1].endsWith('fetch_live_jobs.js') || process.argv[1].includes('fetch_live_jobs'))) {
  fetchLiveJobs().catch(console.error);
}
