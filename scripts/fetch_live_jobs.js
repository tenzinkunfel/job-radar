import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LIVE_JOBS_FILE = path.join(__dirname, '..', 'src', 'data', 'live_jobs.json');

// Optional Supabase connection
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

let supabase = null;
if (SUPABASE_URL && SUPABASE_SERVICE_KEY && !SUPABASE_URL.includes('your-project')) {
  supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  console.log("🔗 Connected to Supabase:", SUPABASE_URL);
}

/**
 * Anti-Scam Scoring Rule Engine
 */
export function evaluateScamScore(job) {
  let score = 0;
  const flags = [];
  const text = `${job.title || ''} ${job.description || ''} ${job.company_name || job.company || ''}`.toLowerCase();
  const url = (job.url || job.apply_url || '').toLowerCase();

  // High-risk trigger phrases
  const redFlags = [
    { phrase: 'registration fee', score: 45, label: 'Upfront registration fee demanded' },
    { phrase: 'training deposit', score: 45, label: 'Training security deposit required' },
    { phrase: 'processing charge', score: 40, label: 'Processing fee required' },
    { phrase: 'typing task', score: 35, label: 'High risk data entry typing gig' },
    { phrase: 'telegram only', score: 40, label: 'Anonymous Telegram diversion' },
    { phrase: 'contact on telegram', score: 40, label: 'Telegram diversion' },
    { phrase: 'whatsapp only', score: 35, label: 'Unverified WhatsApp recruitment' },
    { phrase: 'crypto wallet', score: 40, label: 'Crypto wallet payment requirement' },
    { phrase: 'guaranteed income without interview', score: 50, label: 'Unrealistic income guarantee' }
  ];

  for (const flag of redFlags) {
    if (text.includes(flag.phrase)) {
      score += flag.score;
      flags.push(flag.label);
    }
  }

  // Free email domain detection
  const freeEmailProviders = ['@gmail.com', '@yahoo.com', '@hotmail.com', '@outlook.com'];
  for (const provider of freeEmailProviders) {
    if (text.includes(provider)) {
      score += 35;
      flags.push(`Uses free public email (${provider})`);
      break;
    }
  }

  // Legitimate ATS verification
  const trustedAts = ['lever.co', 'greenhouse.io', 'workday.com', 'ashbyhq.com', 'smartrecruiters.com', 'workable.com'];
  let trustedATS = false;
  for (const ats of trustedAts) {
    if (url.includes(ats)) {
      score = Math.max(0, score - 30);
      trustedATS = true;
      flags.push(`Official ATS portal (${ats})`);
      break;
    }
  }

  const finalScore = Math.min(100, Math.max(0, score));
  return {
    score: finalScore,
    isVerified: finalScore < 30,
    trustedATS,
    flags
  };
}

/**
 * OpenStreetMap Nominatim Geocoder (with rate-limiting compliance)
 */
async function geocode(location) {
  if (!location || location.trim() === '' || location.toLowerCase() === 'remote') {
    return { lat: 12.9716, lon: 77.5946, displayName: 'Remote Hub' };
  }

  try {
    const encoded = encodeURIComponent(location.trim());
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=1`, {
      headers: {
        'User-Agent': 'JobRadarLiveIngestion/1.0 (contact: support@jobradar.local)'
      }
    });

    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        displayName: data[0].display_name
      };
    }
  } catch (err) {
    console.error(`Geocoding error for "${location}":`, err.message);
  }
  return null;
}

/**
 * Extract / format salary
 */
function extractSalary(job) {
  if (Array.isArray(job.tags)) {
    const salaryTag = job.tags.find(t => typeof t === 'string' && (t.includes('€') || t.includes('$') || t.includes('£') || t.includes('₹') || t.toLowerCase().includes('k')));
    if (salaryTag) return salaryTag;
  }
  return 'Market Standard';
}

/**
 * Main Live Fetch Function
 */
export async function fetchLiveJobs(maxJobs = 15) {
  console.log("📡 Fetching fresh tech jobs from Arbeitnow API...");
  
  let rawJobs = [];
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api');
    if (!res.ok) throw new Error(`Arbeitnow API returned status ${res.status}`);
    const data = await res.json();
    rawJobs = data.data || [];
    console.log(`✅ Received ${rawJobs.length} live listings from Arbeitnow`);
  } catch (err) {
    console.error("❌ Failed to fetch from Arbeitnow:", err.message);
    return [];
  }

  const batch = rawJobs.slice(0, maxJobs);
  const formattedPins = [];

  console.log(`Processing & geocoding ${batch.length} jobs (with 1s Nominatim delay)...`);

  for (let i = 0; i < batch.length; i++) {
    const item = batch[i];
    const loc = item.location || (item.remote ? 'Remote' : 'Berlin');

    console.log(`[${i + 1}/${batch.length}] Geocoding: "${item.title}" at "${item.company_name}" (${loc})...`);
    
    const coords = await geocode(loc);
    if (!coords) {
      console.warn(`  ↳ Skipping (could not resolve coordinates for ${loc})`);
      continue;
    }

    const cleanDesc = item.description ? item.description.replace(/<[^>]*>?/gm, '').slice(0, 450) : '';
    const scamAnalysis = evaluateScamScore(item);
    const salary = extractSalary(item);

    const mapPin = {
      id: `live-${Date.now()}-${i}`,
      title: item.title,
      company: item.company_name,
      location_name: loc,
      latitude: coords.lat,
      longitude: coords.lon,
      lat: coords.lat,
      lon: coords.lon,
      salary_range: salary,
      salary: salary,
      apply_url: item.url,
      url: item.url,
      description: cleanDesc,
      tags: Array.isArray(item.tags) ? item.tags.slice(0, 5) : [],
      job_type: item.remote ? 'Remote' : 'Full-time',
      experience_level: 'All Levels',
      scam_risk_score: scamAnalysis.score,
      is_verified: scamAnalysis.isVerified,
      isVerified: scamAnalysis.isVerified,
      verified_badge: scamAnalysis.isVerified ? 'Verified Listing' : 'Caution / Unverified',
      ats_source: scamAnalysis.trustedATS ? 'Official ATS' : 'Direct Portal',
      scam_flags: scamAnalysis.flags,
      fetched_at: new Date().toISOString()
    };

    formattedPins.push(mapPin);
    console.log(`  ↳ ✅ Formatted: "${mapPin.title}" @ [${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}] (Score: ${mapPin.scam_risk_score}/100)`);

    // Optional: Upsert to Supabase PostGIS if credentials available
    if (supabase) {
      try {
        await supabase.from('jobs').upsert({
          title: mapPin.title,
          company: mapPin.company,
          location_name: mapPin.location_name,
          coordinates: `POINT(${coords.lon} ${coords.lat})`,
          salary_range: mapPin.salary_range,
          experience_level: mapPin.experience_level,
          job_type: mapPin.job_type,
          apply_url: mapPin.apply_url,
          description: mapPin.description,
          tags: mapPin.tags,
          scam_risk_score: mapPin.scam_risk_score,
          is_verified: mapPin.is_verified,
          verified_badge: mapPin.verified_badge
        }, { onConflict: 'apply_url' });
      } catch (e) {
        console.warn('Supabase upsert warning:', e.message);
      }
    }

    // 1-second delay between geocode calls to respect Nominatim limits
    await new Promise(r => setTimeout(r, 1050));
  }

  // Save to src/data/live_jobs.json
  try {
    let existing = [];
    if (fs.existsSync(LIVE_JOBS_FILE)) {
      try {
        existing = JSON.parse(fs.readFileSync(LIVE_JOBS_FILE, 'utf8'));
      } catch (e) {}
    }

    // Merge by unique apply_url
    const mergedMap = new Map();
    [...formattedPins, ...existing].forEach(j => {
      if (j.apply_url && !mergedMap.has(j.apply_url)) {
        mergedMap.set(j.apply_url, j);
      }
    });

    const finalDataset = Array.from(mergedMap.values());
    fs.writeFileSync(LIVE_JOBS_FILE, JSON.stringify(finalDataset, null, 2), 'utf8');
    console.log(`\n💾 Saved ${finalDataset.length} live jobs to ${LIVE_JOBS_FILE}`);
  } catch (err) {
    console.error("Error saving live_jobs.json:", err);
  }

  console.log(`\n🎉 Ingestion Complete: ${formattedPins.length} fresh pins ready for map display!`);
  return formattedPins;
}

// Auto-run if called directly from CLI
if (process.argv[1] && (process.argv[1].endsWith('fetch_live_jobs.js') || process.argv[1].includes('fetch_live_jobs'))) {
  fetchLiveJobs(15).catch(console.error);
}
