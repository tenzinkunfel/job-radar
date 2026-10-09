import { createClient } from '@supabase/supabase-js';

// Load environment variables if available
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

let supabase = null;
if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
  supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  console.log("🔗 Connected to Supabase:", SUPABASE_URL);
} else {
  console.warn("⚠️ No Supabase credentials found in environment (VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY). Running in dry-run/preview mode.");
}

/**
 * Anti-Scam Risk Rule Engine
 * Analyzes job description, company name, url, and email patterns
 * Computes a transparent 0-100 risk score and identifies specific flags
 */
export function evaluateScamScore(job) {
  let score = 0;
  const flags = [];
  const text = `${job.title || ''} ${job.description || ''} ${job.company_name || job.company || ''}`.toLowerCase();
  const url = (job.url || job.apply_url || '').toLowerCase();

  // 1. High-risk financial & deceptive phrases (+35 to +50 each)
  const redFlagRules = [
    { phrase: 'registration fee', score: 45, label: 'Demands upfront registration fee' },
    { phrase: 'training deposit', score: 45, label: 'Requires training security deposit' },
    { phrase: 'processing charge', score: 40, label: 'Asks for processing charge' },
    { phrase: 'security deposit', score: 40, label: 'Requires security deposit' },
    { phrase: 'typing task', score: 35, label: 'Generic high-risk data typing scheme' },
    { phrase: 'telegram only', score: 40, label: 'Redirects to anonymous Telegram channel' },
    { phrase: 'contact on telegram', score: 40, label: 'Telegram contact diversion' },
    { phrase: 'whatsapp only', score: 35, label: 'Unverified WhatsApp recruitment' },
    { phrase: 'crypto wallet', score: 40, label: 'Crypto wallet payment requirement' },
    { phrase: 'guaranteed income without interview', score: 50, label: 'Unrealistic guarantee without interview' },
    { phrase: 'pay to apply', score: 50, label: 'Demands payment to apply' }
  ];

  for (const rule of redFlagRules) {
    if (text.includes(rule.phrase)) {
      score += rule.score;
      flags.push(rule.label);
    }
  }

  // 2. Free / unverified email domain detection (+35)
  const freeEmailProviders = ['@gmail.com', '@yahoo.com', '@hotmail.com', '@outlook.com', '@rediffmail.com'];
  for (const provider of freeEmailProviders) {
    if (text.includes(provider)) {
      score += 35;
      flags.push(`Uses free public email address (${provider}) instead of official domain`);
      break;
    }
  }

  // 3. Legitimate enterprise Applicant Tracking Systems (ATS) reduction (-30)
  const trustedAts = [
    { domain: 'lever.co', name: 'Lever ATS' },
    { domain: 'greenhouse.io', name: 'Greenhouse ATS' },
    { domain: 'workday.com', name: 'Workday Enterprise' },
    { domain: 'ashbyhq.com', name: 'Ashby ATS' },
    { domain: 'smartrecruiters.com', name: 'SmartRecruiters' },
    { domain: 'breezy.hr', name: 'Breezy HR' },
    { domain: 'workable.com', name: 'Workable ATS' }
  ];

  let trustedATSFound = false;
  for (const ats of trustedAts) {
    if (url.includes(ats.domain)) {
      score = Math.max(0, score - 30);
      flags.push(`Verified official hiring portal (${ats.name})`);
      trustedATSFound = true;
      break;
    }
  }

  // Clamp score between 0 and 100
  const finalScore = Math.min(100, Math.max(0, score));
  const isVerified = finalScore < 30;

  return {
    score: finalScore,
    isVerified,
    flags,
    trustedATS: trustedATSFound
  };
}

/**
 * Geocode city/address using OpenStreetMap Nominatim
 * Complies with Nominatim usage policy (custom User-Agent & throttled requests)
 */
async function geocode(locationName) {
  if (!locationName || locationName.trim() === '' || locationName.toLowerCase() === 'remote') {
    // Default fallback for remote tech positions
    return { lat: 12.9716, lon: 77.5946, display: 'Bengaluru (Remote Hub)' };
  }

  try {
    const query = encodeURIComponent(locationName.trim());
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${query}&limit=1`, {
      headers: {
        'User-Agent': 'JobRadarApp-Ingestion/1.0 (contact: support@jobradar.local)'
      }
    });

    if (!res.ok) {
      console.warn(`Geocoding HTTP status ${res.status} for "${locationName}"`);
      return null;
    }

    const data = await res.json();
    if (data && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lon: parseFloat(data[0].lon),
        display: data[0].display_name
      };
    }
  } catch (err) {
    console.error(`Geocoding error for "${locationName}":`, err.message);
  }
  return null;
}

/**
 * Format salary string or normalize
 */
function normalizeSalary(tags = []) {
  if (!Array.isArray(tags)) return 'Market Standard';
  const salaryTag = tags.find(t => typeof t === 'string' && (t.includes('$') || t.includes('€') || t.includes('£') || t.includes('₹') || t.toLowerCase().includes('k')));
  return salaryTag || 'Competitive / Market';
}

/**
 * Main automated job ingestion pipeline
 */
export async function runIngestion() {
  console.log("🚀 Starting JobRadar automated ingestion engine...");
  console.log("📡 Fetching real-time open listings from Arbeitnow API...");

  let rawJobs = [];
  try {
    const response = await fetch('https://www.arbeitnow.com/api/job-board-api');
    if (!response.ok) throw new Error(`Arbeitnow API returned status ${response.status}`);
    const result = await response.json();
    rawJobs = result.data || [];
    console.log(`✅ Received ${rawJobs.length} live listings from API`);
  } catch (error) {
    console.error("❌ Failed to fetch from Arbeitnow API:", error.message);
    return;
  }

  const jobsToProcess = rawJobs.slice(0, 15);
  console.log(`Processing batch of ${jobsToProcess.length} jobs with Nominatim geocoding & anti-scam engine...\n`);

  let ingestedCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < jobsToProcess.length; i++) {
    const job = jobsToProcess[i];
    const locName = job.location || (job.remote ? 'Remote' : 'Bengaluru');
    
    console.log(`[${i + 1}/${jobsToProcess.length}] Geocoding: "${job.title}" at "${job.company_name}" (${locName})...`);
    
    const coords = await geocode(locName);
    if (!coords) {
      console.warn(`  ↳ ⚠️ Could not geocode location "${locName}". Skipping.`);
      skippedCount++;
      continue;
    }

    const scamAnalysis = evaluateScamScore(job);
    const salary = normalizeSalary(job.tags);
    const pointString = `POINT(${coords.lon} ${coords.lat})`;

    const jobRecord = {
      title: job.title,
      company: job.company_name,
      location_name: locName,
      coordinates: pointString,
      salary_range: salary,
      experience_level: job.job_types?.includes('entry') ? 'Entry-level' : 'All Levels',
      job_type: job.remote ? 'Remote' : 'Full-time',
      apply_url: job.url,
      description: job.description ? job.description.replace(/<[^>]*>?/gm, '').slice(0, 500) : '',
      tags: Array.isArray(job.tags) ? job.tags.slice(0, 5) : [],
      scam_risk_score: scamAnalysis.score,
      is_verified: scamAnalysis.isVerified,
      verified_badge: scamAnalysis.isVerified ? 'Verified Source' : 'Caution / Unverified'
    };

    if (supabase) {
      const { error } = await supabase.from('jobs').upsert(jobRecord, {
        onConflict: 'apply_url'
      });

      if (error) {
        console.error(`  ↳ ❌ Supabase upsert error: ${error.message}`);
      } else {
        console.log(`  ↳ ✅ Ingested: "${jobRecord.title}" (Risk Score: ${jobRecord.scam_risk_score}/100)`);
        ingestedCount++;
      }
    } else {
      console.log(`  ↳ [Preview Mode] Ingested "${jobRecord.title}" @ (${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}) - Risk: ${jobRecord.scam_risk_score}/100`);
      ingestedCount++;
    }

    // Respect OpenStreetMap Nominatim 1 request per second rate limit
    await new Promise(resolve => setTimeout(resolve, 1100));
  }

  console.log("\n==========================================");
  console.log(`🎉 Ingestion Complete!`);
  console.log(`   Ingested: ${ingestedCount}`);
  console.log(`   Skipped:  ${skippedCount}`);
  console.log("==========================================\n");
}

// Auto-run if executed directly via CLI
if (process.argv[1] && (process.argv[1].endsWith('ingest_jobs.js') || process.argv[1].includes('ingest_jobs'))) {
  runIngestion().catch(console.error);
}
