import { fetchWithResilience } from '../pipeline/httpClient.js';
import { storage } from '../db/storage.js';

/**
 * Known ATS URL patterns used to identify ATS provider + board token from
 * career pages or job posting URLs without inventing identifiers.
 */
const ATS_PATTERNS = [
  {
    provider: 'greenhouse',
    regex: /https?:\/\/(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io\/([a-zA-Z0-9_-]+)/i,
    apiBuilder: (token) => `https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`
  },
  {
    provider: 'lever',
    regex: /https?:\/\/jobs\.(?:eu\.)?lever\.co\/([a-zA-Z0-9_-]+)/i,
    apiBuilder: (token) => `https://api.lever.co/v0/postings/${token}?mode=json`
  },
  {
    provider: 'ashby',
    regex: /https?:\/\/jobs\.ashbyhq\.com\/([a-zA-Z0-9._-]+)/i,
    apiBuilder: (token) => `https://api.ashbyhq.com/posting-api/job-board/${token}?includeCompensation=true`
  },
  {
    provider: 'smartrecruiters',
    regex: /https?:\/\/jobs\.smartrecruiters\.com\/([a-zA-Z0-9_-]+)/i,
    apiBuilder: (token) => `https://api.smartrecruiters.com/v1/companies/${token}/postings`
  },
  {
    provider: 'recruitee',
    regex: /https?:\/\/([a-zA-Z0-9-]+)\.recruitee\.com/i,
    apiBuilder: (token) => `https://${token}.recruitee.com/api/offers/`
  },
  {
    provider: 'personio',
    regex: /https?:\/\/([a-zA-Z0-9-]+)\.jobs\.personio\.(?:de|com)/i,
    apiBuilder: (token) => `https://${token}.jobs.personio.de/xml`
  },
  {
    provider: 'teamtailor',
    regex: /https?:\/\/([a-zA-Z0-9-]+)\.teamtailor\.com/i,
    apiBuilder: (token) => `https://${token}.teamtailor.com/jobs.rss`
  },
  {
    provider: 'breezy',
    regex: /https?:\/\/([a-zA-Z0-9-]+)\.breezy\.hr/i,
    apiBuilder: (token) => `https://${token}.breezy.hr/json`
  }
];

/**
 * Worldwide seed directory of companies with their official career page URLs
 * across North America, Europe, India, APAC, and LATAM.
 * Note: Board identifiers are NOT assumed — every board is extracted/verified live.
 */
export const GLOBAL_COMPANY_SEEDS = [
  // USA
  { slug: 'stripe', name: 'Stripe', website: 'https://stripe.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/stripe' },
  { slug: 'databricks', name: 'Databricks', website: 'https://databricks.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/databricks' },
  { slug: 'anthropic', name: 'Anthropic', website: 'https://anthropic.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/anthropic' },
  { slug: 'openai', name: 'OpenAI', website: 'https://openai.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://jobs.ashbyhq.com/openai' },
  { slug: 'figma', name: 'Figma', website: 'https://figma.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/figma' },
  { slug: 'coinbase', name: 'Coinbase', website: 'https://coinbase.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/coinbase' },
  { slug: 'airbnb', name: 'Airbnb', website: 'https://airbnb.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/airbnb' },
  { slug: 'vercel', name: 'Vercel', website: 'https://vercel.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/vercel' },
  { slug: 'supabase', name: 'Supabase', website: 'https://supabase.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://jobs.ashbyhq.com/supabase' },
  { slug: 'linear', name: 'Linear', website: 'https://linear.app', country: 'United States', city: 'San Francisco', careersUrl: 'https://jobs.ashbyhq.com/linear' },
  { slug: 'notion', name: 'Notion', website: 'https://notion.so', country: 'United States', city: 'San Francisco', careersUrl: 'https://jobs.ashbyhq.com/notion' },
  { slug: 'ramp', name: 'Ramp', website: 'https://ramp.com', country: 'United States', city: 'New York', careersUrl: 'https://jobs.ashbyhq.com/ramp' },
  { slug: 'mongodb', name: 'MongoDB', website: 'https://mongodb.com', country: 'United States', city: 'New York', careersUrl: 'https://boards.greenhouse.io/mongodb' },
  { slug: 'datadog', name: 'Datadog', website: 'https://datadoghq.com', country: 'United States', city: 'New York', careersUrl: 'https://boards.greenhouse.io/datadog' },
  { slug: 'cloudflare', name: 'Cloudflare', website: 'https://cloudflare.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/cloudflare' },
  { slug: 'gitlab', name: 'GitLab', website: 'https://gitlab.com', country: 'United States', city: 'Remote', careersUrl: 'https://boards.greenhouse.io/gitlab' },
  { slug: 'elastic', name: 'Elastic', website: 'https://elastic.co', country: 'United States', city: 'Mountain View', careersUrl: 'https://boards.greenhouse.io/elastic' },
  { slug: 'twilio', name: 'Twilio', website: 'https://twilio.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/twilio' },
  { slug: 'doordash', name: 'DoorDash', website: 'https://doordash.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/doordashusa' },
  { slug: 'brex', name: 'Brex', website: 'https://brex.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/brex' },
  { slug: 'scaleai', name: 'Scale AI', website: 'https://scale.com', country: 'United States', city: 'San Francisco', careersUrl: 'https://boards.greenhouse.io/scaleai' },
  { slug: 'palantir', name: 'Palantir', website: 'https://palantir.com', country: 'United States', city: 'Denver', careersUrl: 'https://jobs.lever.co/palantir' },

  // India
  { slug: 'meesho', name: 'Meesho', website: 'https://meesho.com', country: 'India', city: 'Bengaluru', careersUrl: 'https://jobs.lever.co/meesho' },
  { slug: 'groww', name: 'Groww', website: 'https://groww.in', country: 'India', city: 'Bengaluru', careersUrl: 'https://boards.greenhouse.io/groww' },
  { slug: 'paytm', name: 'Paytm', website: 'https://paytm.com', country: 'India', city: 'Noida', careersUrl: 'https://jobs.lever.co/paytm' },

  // UK & Europe
  { slug: 'monzo', name: 'Monzo', website: 'https://monzo.com', country: 'United Kingdom', city: 'London', careersUrl: 'https://boards.greenhouse.io/monzo' },
  { slug: 'deliveroo', name: 'Deliveroo', website: 'https://deliveroo.co.uk', country: 'United Kingdom', city: 'London', careersUrl: 'https://boards.greenhouse.io/deliveroo' },
  { slug: 'adyen', name: 'Adyen', website: 'https://adyen.com', country: 'Netherlands', city: 'Amsterdam', careersUrl: 'https://boards.greenhouse.io/adyen' },
  { slug: 'bunq', name: 'bunq', website: 'https://bunq.com', country: 'Netherlands', city: 'Amsterdam', careersUrl: 'https://bunq.recruitee.com' },
  { slug: 'bosch', name: 'Bosch', website: 'https://bosch.com', country: 'Germany', city: 'Stuttgart', careersUrl: 'https://jobs.smartrecruiters.com/BoschGroup' },
  { slug: 'personio', name: 'Personio', website: 'https://personio.com', country: 'Germany', city: 'Munich', careersUrl: 'https://personio.jobs.personio.de' },
  { slug: 'teamtailor', name: 'Teamtailor', website: 'https://teamtailor.com', country: 'Sweden', city: 'Stockholm', careersUrl: 'https://career.teamtailor.com' },

  // Canada
  { slug: 'cohere', name: 'Cohere', website: 'https://cohere.com', country: 'Canada', city: 'Toronto', careersUrl: 'https://jobs.ashbyhq.com/cohere' }
];

const NON_BOARD_TOKENS = new Set(['embed', 'v1', 'v0', 'api', 'jobs', 'careers', 'apply', 'search', 'posting-api']);

export function detectAtsFromUrl(urlStr = '') {
  for (const pattern of ATS_PATTERNS) {
    const match = String(urlStr).match(pattern.regex);
    if (match && match[1]) {
      const token = match[1].trim();
      if (!NON_BOARD_TOKENS.has(token.toLowerCase()) && token.length >= 2) {
        return {
          atsProvider: pattern.provider,
          boardToken: token,
          apiEndpoint: pattern.apiBuilder(token)
        };
      }
    }
  }
  return null;
}

/**
 * Fetch a company's public career page HTML (respecting robots.txt)
 * and extract embedded ATS links/tokens without guessing.
 */
export async function discoverAtsFromCareerPage(careersUrl) {
  const direct = detectAtsFromUrl(careersUrl);
  if (direct) return direct;

  try {
    const res = await fetchWithResilience(careersUrl, {
      timeoutMs: 7000,
      retries: 1,
      rateLimitPerMin: 20,
      respectRobots: true
    });
    const html = await res.text();
    for (const pattern of ATS_PATTERNS) {
      const match = html.match(pattern.regex);
      if (match && match[1]) {
        const token = match[1].trim();
        if (!NON_BOARD_TOKENS.has(token.toLowerCase()) && token.length >= 2) {
          return {
            atsProvider: pattern.provider,
            boardToken: token,
            apiEndpoint: pattern.apiBuilder(token)
          };
        }
      }
    }
  } catch {
    // Respect robots/network restrictions silently
  }
  return null;
}

/**
 * Live-verify that an extracted ATS endpoint actually responds with HTTP 200
 * and return the real published vacancy count.
 */
export async function verifyBoardEndpoint({ atsProvider, apiEndpoint }) {
  try {
    const res = await fetchWithResilience(apiEndpoint, {
      timeoutMs: 7000,
      retries: 1,
      rateLimitPerMin: 180
    });
    const text = await res.text();

    let count = 0;
    if (atsProvider === 'personio') {
      count = (text.match(/<position>/gi) || []).length;
    } else if (atsProvider === 'teamtailor') {
      count = (text.match(/<item>/gi) || []).length;
    } else {
      const json = JSON.parse(text);
      if (atsProvider === 'greenhouse') count = Array.isArray(json.jobs) ? json.jobs.length : 0;
      else if (atsProvider === 'lever') count = Array.isArray(json) ? json.length : 0;
      else if (atsProvider === 'ashby') count = Array.isArray(json.jobs) ? json.jobs.length : 0;
      else if (atsProvider === 'smartrecruiters') count = Array.isArray(json.content) ? json.content.length : 0;
      else if (atsProvider === 'recruitee') count = Array.isArray(json.offers) ? json.offers.length : 0;
      else if (atsProvider === 'breezy') count = Array.isArray(json) ? json.length : 0;
    }

    return { isValid: true, vacancyCount: count, error: null };
  } catch (err) {
    return { isValid: false, vacancyCount: 0, error: err.message };
  }
}

/**
 * Run company career page discovery & board verification across seed companies
 * plus any newly discovered ATS URLs extracted from ingested jobs.
 */
export async function runCompanyDiscovery(extraUrls = []) {
  const results = {
    checked: 0,
    validBoards: 0,
    invalidBoards: 0,
    newlyDiscoveredFromJobs: 0
  };

  for (const seed of GLOBAL_COMPANY_SEEDS) {
    results.checked++;
    const companyRecord = await storage.upsertCompany({
      slug: seed.slug,
      name: seed.name,
      website: seed.website,
      country: seed.country,
      headquartersCity: seed.city,
      careersUrl: seed.careersUrl,
      discoveredVia: 'global_registry'
    });

    const detected = await discoverAtsFromCareerPage(seed.careersUrl);
    if (!detected) continue;

    const verification = await verifyBoardEndpoint(detected);
    await storage.upsertCompanyBoard({
      companyId: companyRecord.id,
      atsProvider: detected.atsProvider,
      boardToken: detected.boardToken,
      careersUrl: seed.careersUrl,
      apiEndpoint: detected.apiEndpoint,
      isValid: verification.isValid,
      lastVerifiedAt: new Date().toISOString(),
      lastVacancyCount: verification.vacancyCount,
      lastError: verification.error,
      active: verification.isValid
    });

    if (verification.isValid) results.validBoards++;
    else results.invalidBoards++;
  }

  // Also discover new company boards organically from URLs seen in portal/HN feeds
  const seenTokens = new Set(GLOBAL_COMPANY_SEEDS.map(s => s.slug.toLowerCase()));
  for (const item of extraUrls.slice(0, 40)) {
    const detected = detectAtsFromUrl(item.applyUrl || item.url);
    if (!detected) continue;
    const slug = `${detected.atsProvider}-${detected.boardToken.toLowerCase()}`;
    if (seenTokens.has(detected.boardToken.toLowerCase())) continue;
    seenTokens.add(detected.boardToken.toLowerCase());

    const verification = await verifyBoardEndpoint(detected);
    if (!verification.isValid) continue;

    const companyRecord = await storage.upsertCompany({
      slug,
      name: item.companyName || detected.boardToken,
      website: null,
      country: item.country || null,
      headquartersCity: item.city || null,
      careersUrl: item.applyUrl || item.url,
      discoveredVia: `job_url:${item.source || 'portal'}`
    });

    await storage.upsertCompanyBoard({
      companyId: companyRecord.id,
      atsProvider: detected.atsProvider,
      boardToken: detected.boardToken,
      careersUrl: item.applyUrl || item.url,
      apiEndpoint: detected.apiEndpoint,
      isValid: true,
      lastVerifiedAt: new Date().toISOString(),
      lastVacancyCount: verification.vacancyCount,
      lastError: null,
      active: true
    });

    results.newlyDiscoveredFromJobs++;
    results.validBoards++;
  }

  return results;
}
