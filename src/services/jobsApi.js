import { calculateDistanceMeters, calculateCommuteTimes } from './jobService.js';
import { evaluateScamScore } from './scamDetector.js';
import {
  KNOWN_LOCATIONS,
  resolveKnownCoordinates,
  isPurelyRemoteLocation,
  inferRegionFromCoords,
  isRemoteJobCompatibleWithRegion
} from './locationResolver.js';
import { DEMO_JOBS } from '../data/demoJobs.js';

const ARBEITNOW_API_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ARBEITNOW_API_URL) ||
  'https://www.arbeitnow.com/api/job-board-api';

const CACHE_KEY = 'job_radar_live_pool_v5';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

let memoryPool = null;
let memorySourceStats = null;
let memoryFetchedAt = 0;
let inflightPromise = null;
const newsCache = new Map();

// Official public, unauthenticated CORS-enabled ATS boards
const GREENHOUSE_BOARDS = [
  { token: 'stripe', company: 'Stripe' },
  { token: 'databricks', company: 'Databricks' },
  { token: 'anthropic', company: 'Anthropic' },
  { token: 'figma', company: 'Figma' },
  { token: 'coinbase', company: 'Coinbase' },
  { token: 'airbnb', company: 'Airbnb' },
  { token: 'gitlab', company: 'GitLab' },
  { token: 'elastic', company: 'Elastic' },
  { token: 'vercel', company: 'Vercel' },
  { token: 'monzo', company: 'Monzo' },
  { token: 'groww', company: 'Groww' },
  { token: 'deliveroo', company: 'Deliveroo' },
  { token: 'adyen', company: 'Adyen' },
  { token: 'datadog', company: 'Datadog' },
  { token: 'reddit', company: 'Reddit' },
  { token: 'mongodb', company: 'MongoDB' },
  { token: 'twilio', company: 'Twilio' },
  { token: 'cloudflare', company: 'Cloudflare' },
  { token: 'asana', company: 'Asana' },
  { token: 'duolingo', company: 'Duolingo' },
  { token: 'doordashusa', company: 'DoorDash' },
  { token: 'instacart', company: 'Instacart' },
  { token: 'dropbox', company: 'Dropbox' },
  { token: 'affirm', company: 'Affirm' },
  { token: 'brex', company: 'Brex' },
  { token: 'scaleai', company: 'Scale AI' }
];

const ASHBY_BOARDS = [
  { token: 'openai', company: 'OpenAI' },
  { token: 'notion', company: 'Notion' },
  { token: 'supabase', company: 'Supabase' },
  { token: 'linear', company: 'Linear' },
  { token: 'ramp', company: 'Ramp' },
  { token: 'perplexity', company: 'Perplexity' },
  { token: 'replit', company: 'Replit' },
  { token: 'cohere', company: 'Cohere' }
];

const LEVER_BOARDS = [
  { token: 'meesho', company: 'Meesho' },
  { token: 'paytm', company: 'Paytm' },
  { token: 'palantir', company: 'Palantir' }
];

const SMARTRECRUITERS_BOARDS = [
  { token: 'BoschGroup', company: 'Bosch' }
];

function decodeHtml(html = '') {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<p>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x2F;/g, '/')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFirstUrl(html = '', fallbackId = '') {
  const hrefMatch = html.match(/href=["'](https?:\/\/[^"']+)["']/i) || html.match(/(https?:\/\/[^\s<>"']+)/i);
  if (hrefMatch && hrefMatch[1]) {
    const clean = hrefMatch[1].replace(/&#x2F;/g, '/').replace(/&amp;/g, '&');
    if (!clean.includes('news.ycombinator.com')) return clean;
  }
  return fallbackId ? `https://news.ycombinator.com/item?id=${fallbackId}` : 'https://news.ycombinator.com';
}

function extractSalaryFromText(text = '') {
  const match = text.match(/([$€£₹]\s?\d{2,3}(?:,\d{3}|\.\d+)?\s?[kKlL]?(?:\s?[-–to]+\s?[$€£₹]?\s?\d{2,3}(?:,\d{3}|\.\d+)?\s?[kKlL]?)?(?:\s?\/?\s?(?:yr|year|pa|mo|hr))?)/i);
  if (match && match[1] && match[1].length >= 4) {
    return match[1].trim();
  }
  return 'Competitive';
}

function inferExperienceLevel(title = '') {
  const t = title.toLowerCase();
  if (t.includes('intern')) return 'Internship';
  if (t.includes('junior') || t.includes('jr.') || t.includes('entry') || t.includes('new grad') || t.includes('associate') || t.includes('graduate')) return 'Entry-level';
  if (t.includes('staff') || t.includes('principal') || t.includes('lead') || t.includes('senior') || t.includes('sr.') || t.includes('director') || t.includes('manager')) return 'Senior';
  return 'Mid-level';
}

function resolveAllKnownLocations(locationStr = '', company = '') {
  if (!locationStr) return [];
  const segments = locationStr.split(/[;|/]/).map(s => s.trim()).filter(Boolean);
  const results = [];
  const seenLabels = new Set();

  for (const seg of segments.length ? segments : [locationStr]) {
    const resolved = resolveKnownCoordinates(seg, company);
    if (resolved && !seenLabels.has(resolved.label)) {
      seenLabels.add(resolved.label);
      results.push(resolved);
    }
  }

  if (results.length === 0) {
    const fallback = resolveKnownCoordinates(locationStr, company);
    if (fallback) results.push(fallback);
  }

  return results;
}

function normalizeJobRecord(raw) {
  const scam = evaluateScamScore({
    title: raw.title,
    description: raw.description,
    company: raw.company,
    apply_url: raw.apply_url
  });

  const locations = resolveAllKnownLocations(raw.location_name, raw.company);
  const isRemote = Boolean(
    raw.is_remote ||
    (raw.location_name && raw.location_name.toLowerCase().includes('remote')) ||
    (raw.job_type && raw.job_type.toLowerCase().includes('remote'))
  );

  return {
    id: raw.id,
    title: raw.title || 'Software Engineer',
    company: raw.company || 'Tech Company',
    location_name: raw.location_name || (isRemote ? 'Remote' : 'Global'),
    resolved_locations: locations,
    latitude: locations[0]?.lat ?? null,
    longitude: locations[0]?.lon ?? null,
    salary_range: raw.salary_range || 'Competitive',
    experience_level: raw.experience_level || inferExperienceLevel(raw.title),
    job_type: raw.job_type || (isRemote ? 'Remote' : 'Full-time'),
    is_remote: isRemote,
    is_purely_remote: locations.length === 0 && isPurelyRemoteLocation(raw.location_name || (isRemote ? 'Remote' : '')),
    apply_url: raw.apply_url,
    description: raw.description || '',
    tags: Array.isArray(raw.tags) ? raw.tags.slice(0, 5) : [],
    scam_risk_score: scam.score,
    is_verified: scam.isVerified,
    verified_badge: scam.isVerified ? (raw.verified_badge || 'Verified Source') : 'Caution / Unverified',
    scam_flags: scam.flags,
    ats_source: raw.ats_source || 'Public Feed',
    source_category: raw.source_category || 'ATS',
    published_at: raw.published_at || null
  };
}

/**
 * 1A. Tech News Source: Hacker News "Ask HN: Who is Hiring?" (latest 2 monthly threads)
 */
async function fetchHackerNewsJobs() {
  const searchRes = await fetch(
    'https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&hitsPerPage=6',
    { signal: AbortSignal.timeout(7000) }
  );
  if (!searchRes.ok) return [];
  const searchData = await searchRes.json();
  const stories = (searchData.hits || [])
    .filter(h => (h.title || '').toLowerCase().includes('who is hiring'))
    .slice(0, 2);

  if (stories.length === 0) return [];

  const threadResults = await Promise.allSettled(
    stories.map(s =>
      fetch(`https://hn.algolia.com/api/v1/items/${s.objectID}`, { signal: AbortSignal.timeout(8000) })
        .then(r => (r.ok ? r.json() : null))
    )
  );

  const jobs = [];
  for (const tRes of threadResults) {
    if (tRes.status !== 'fulfilled' || !tRes.value) continue;
    const children = (tRes.value.children || []).filter(c => c && c.text && !c.deleted).slice(0, 220);

    for (const c of children) {
      const rawHtml = c.text || '';
      const firstBreakSplit = rawHtml.split(/<p>|\\n|<br\s*\/?>/i);
      const headerLine = decodeHtml(firstBreakSplit[0] || '');
      const fullText = decodeHtml(rawHtml);

      if (!headerLine || headerLine.length < 6) continue;

      const parts = headerLine.split('|').map(p => p.trim()).filter(Boolean);
      const company = (parts[0] || c.author || 'YC / HN Startup').slice(0, 60);

      let title = 'Software Engineer';
      let locationStr = '';

      for (let i = 1; i < parts.length; i++) {
        const seg = parts[i];
        const lower = seg.toLowerCase();
        const hasKnownCity = KNOWN_LOCATIONS.some(k => k.keys.some(kw => lower.includes(kw)));
        if (hasKnownCity || lower.includes('remote') || lower.includes('onsite') || lower.includes('hybrid')) {
          locationStr = locationStr ? `${locationStr}; ${seg}` : seg;
        } else if (title === 'Software Engineer' && !seg.startsWith('http') && seg.length < 90) {
          title = seg;
        }
      }

      if (!locationStr) {
        const matchedCities = KNOWN_LOCATIONS.filter(entry =>
          entry.keys.some(kw => fullText.toLowerCase().includes(kw))
        ).slice(0, 2);
        if (matchedCities.length > 0) {
          locationStr = matchedCities.map(m => m.label).join('; ');
        } else if (fullText.toLowerCase().includes('remote')) {
          locationStr = 'Remote';
        } else {
          locationStr = 'San Francisco / Remote';
        }
      }

      const isRemote = fullText.toLowerCase().includes('remote');
      const isOnsiteOrHybrid = fullText.toLowerCase().includes('onsite') || fullText.toLowerCase().includes('on-site') || fullText.toLowerCase().includes('hybrid');
      const jobType = isRemote && isOnsiteOrHybrid ? 'Hybrid' : isRemote ? 'Remote' : 'Full-time';

      const tags = ['React', 'TypeScript', 'Python', 'Go', 'Rust', 'AI', 'LLM', 'Kubernetes', 'Postgres', 'Node.js', 'AWS']
        .filter(tech => fullText.toLowerCase().includes(tech.toLowerCase()))
        .slice(0, 5);

      jobs.push(normalizeJobRecord({
        id: `hn-${c.id}`,
        title,
        company,
        location_name: locationStr,
        salary_range: extractSalaryFromText(fullText),
        job_type: jobType,
        is_remote: isRemote,
        apply_url: extractFirstUrl(rawHtml, c.id),
        description: fullText.slice(0, 400),
        tags: tags.length ? tags : ['Hacker News', 'Startup'],
        ats_source: 'Hacker News',
        source_category: 'News',
        verified_badge: 'HN Who is Hiring',
        published_at: c.created_at
      }));
    }
  }

  return jobs;
}

/**
 * 1B. Tech News Source: Hacker News Official YC Job Stories (Firebase API)
 */
async function fetchHackerNewsJobStories() {
  const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/jobstories.json', {
    signal: AbortSignal.timeout(6000)
  });
  if (!idsRes.ok) return [];
  const ids = (await idsRes.json()).slice(0, 30);

  const items = await Promise.allSettled(
    ids.map(id =>
      fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { signal: AbortSignal.timeout(5000) })
        .then(r => (r.ok ? r.json() : null))
    )
  );

  const jobs = [];
  for (const res of items) {
    if (res.status !== 'fulfilled' || !res.value?.title) continue;
    const item = res.value;
    const rawTitle = item.title;
    // Pattern: "Company (YC S21) Is Hiring ..."
    const hiringMatch = rawTitle.match(/^(.+?)\s+(?:is\s+hiring|are\s+hiring|seeks)\s+(.+)$/i);
    const company = hiringMatch ? hiringMatch[1].replace(/\s*\(YC [^)]+\)/i, '').trim() : rawTitle.split(' ')[0];
    const role = hiringMatch ? hiringMatch[2].trim() : rawTitle;

    const matchedCities = KNOWN_LOCATIONS.filter(entry =>
      entry.keys.some(kw => rawTitle.toLowerCase().includes(kw))
    );
    const isRemote = rawTitle.toLowerCase().includes('remote');
    const locName = matchedCities.length > 0
      ? matchedCities.map(m => m.label).join('; ')
      : isRemote
      ? 'Remote'
      : 'San Francisco, CA';

    jobs.push(normalizeJobRecord({
      id: `hn-job-${item.id}`,
      title: role,
      company,
      location_name: locName,
      salary_range: 'YC Startup',
      job_type: isRemote ? 'Remote' : 'Full-time',
      is_remote: isRemote,
      apply_url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
      description: decodeHtml(item.text || rawTitle).slice(0, 360),
      tags: ['YC Startup', 'Hacker News'],
      ats_source: 'HN Jobs (YC)',
      source_category: 'News',
      verified_badge: 'YC / HN Jobs',
      published_at: item.time ? new Date(item.time * 1000).toISOString() : null
    }));
  }
  return jobs;
}

/**
 * 2. Open-Source / Public Board: Arbeitnow API (pages 1 & 2 = up to 600 live listings)
 */
async function fetchArbeitnowJobs() {
  const pages = await Promise.allSettled([
    fetch(`${ARBEITNOW_API_URL}?page=1`, { signal: AbortSignal.timeout(7000) }).then(r => (r.ok ? r.json() : null)),
    fetch(`${ARBEITNOW_API_URL}?page=2`, { signal: AbortSignal.timeout(7000) }).then(r => (r.ok ? r.json() : null))
  ]);

  const rawItems = [];
  for (const p of pages) {
    if (p.status === 'fulfilled' && Array.isArray(p.value?.data)) {
      rawItems.push(...p.value.data);
    }
  }
  if (rawItems.length === 0) return [];

  return rawItems.map((item, idx) => {
    const cleanDesc = decodeHtml(item.description || '').slice(0, 350);
    const hasExplicitLocation = Boolean(item.location && item.location.trim());
    return normalizeJobRecord({
      id: `arbeitnow-${item.slug || idx}`,
      title: item.title,
      company: item.company_name,
      location_name: hasExplicitLocation ? item.location : (item.remote ? 'Remote' : 'Global / Unspecified'),
      salary_range: extractSalaryFromText(cleanDesc),
      job_type: item.remote ? 'Remote' : 'Full-time',
      is_remote: Boolean(item.remote || !hasExplicitLocation),
      apply_url: item.url,
      description: cleanDesc,
      tags: Array.isArray(item.tags) ? item.tags.slice(0, 5) : [],
      ats_source: 'Arbeitnow',
      source_category: 'Open Source',
      published_at: item.created_at ? new Date(item.created_at * 1000).toISOString() : null
    });
  });
}

/**
 * 3. Public Remote API: Remotive
 */
async function fetchRemotiveJobs() {
  const res = await fetch('https://remotive.com/api/remote-jobs?limit=60', {
    signal: AbortSignal.timeout(7000)
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.jobs || []).map((item) => {
    const loc = item.candidate_required_location
      ? `Remote (${item.candidate_required_location})`
      : 'Remote (Worldwide)';
    return normalizeJobRecord({
      id: `remotive-${item.id}`,
      title: item.title,
      company: item.company_name,
      location_name: loc,
      salary_range: item.salary || 'Competitive',
      job_type: 'Remote',
      is_remote: true,
      apply_url: item.url,
      description: decodeHtml(item.description || '').slice(0, 350),
      tags: Array.isArray(item.tags) && item.tags.length ? item.tags.slice(0, 5) : [item.category || 'Remote'],
      ats_source: 'Remotive',
      source_category: 'Open Source',
      published_at: item.publication_date
    });
  });
}

/**
 * 4. Public Remote API: Jobicy
 */
async function fetchJobicyJobs() {
  const res = await fetch('https://jobicy.com/api/v2/remote-jobs?count=50', {
    signal: AbortSignal.timeout(7000)
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.jobs || []).map((item) => {
    const salary = item.annualSalaryMin && item.annualSalaryMax
      ? `${item.salaryCurrency || '$'}${Math.round(item.annualSalaryMin / 1000)}k - ${Math.round(item.annualSalaryMax / 1000)}k/yr`
      : 'Competitive';
    const loc = item.jobGeo ? `Remote (${item.jobGeo})` : 'Remote (Anywhere)';
    return normalizeJobRecord({
      id: `jobicy-${item.id}`,
      title: item.jobTitle,
      company: item.companyName,
      location_name: loc,
      salary_range: salary,
      job_type: 'Remote',
      is_remote: true,
      apply_url: item.url,
      description: decodeHtml(item.jobExcerpt || item.jobDescription || '').slice(0, 350),
      tags: Array.isArray(item.jobIndustry) ? item.jobIndustry.slice(0, 4) : ['Remote'],
      ats_source: 'Jobicy',
      source_category: 'Open Source',
      published_at: item.pubDate
    });
  });
}

/**
 * 5. Open-Source / Public JSON Board: RemoteOK
 */
async function fetchRemoteOkJobs() {
  const res = await fetch('https://remoteok.com/api', {
    signal: AbortSignal.timeout(7000)
  });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data)) return [];
  return data.slice(1, 80).filter(item => item && item.position && item.company).map((item) => {
    const salary = item.salary_min && item.salary_max
      ? `$${Math.round(item.salary_min / 1000)}k - $${Math.round(item.salary_max / 1000)}k/yr`
      : 'Competitive';
    const loc = item.location ? `Remote (${item.location})` : 'Remote (Worldwide)';
    return normalizeJobRecord({
      id: `remoteok-${item.id}`,
      title: item.position,
      company: item.company,
      location_name: loc,
      salary_range: salary,
      job_type: 'Remote',
      is_remote: true,
      apply_url: item.apply_url || item.url,
      description: decodeHtml(item.description || '').slice(0, 350),
      tags: Array.isArray(item.tags) ? item.tags.slice(0, 5) : ['Remote'],
      ats_source: 'RemoteOK',
      source_category: 'Open Source',
      published_at: item.date
    });
  });
}

/**
 * 6. Open-Source Community Feeds (Python.org Jobs RSS + WeWorkRemotely RSS + Himalayas)
 * Uses Vite middleware `/api/oss-jobs` in browser, or fetches directly when running in Node.
 */
async function fetchCommunityOssBridge() {
  const jobs = [];
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/oss-jobs', { signal: AbortSignal.timeout(7000) });
      if (res.ok) {
        const { pythonJobs = [], wwrJobs = [], himalayasJobs = [] } = await res.json();
        for (const item of pythonJobs) {
          const [rolePart, companyPart] = item.title.split(',').map(s => s.trim());
          jobs.push(normalizeJobRecord({
            id: `py-${item.link}`,
            title: rolePart || item.title,
            company: companyPart || 'Python OSS Employer',
            location_name: 'Remote / Global',
            salary_range: 'Competitive',
            job_type: 'Full-time',
            is_remote: true,
            apply_url: item.link,
            description: item.description,
            tags: ['Python', 'Open Source'],
            ats_source: 'Python.org Jobs',
            source_category: 'Open Source',
            published_at: item.pubDate
          }));
        }
        for (const item of wwrJobs) {
          const [companyPart, ...rest] = item.title.split(':');
          jobs.push(normalizeJobRecord({
            id: `wwr-${item.link}`,
            title: rest.length ? rest.join(':').trim() : item.title,
            company: rest.length ? companyPart.trim() : 'WeWorkRemotely',
            location_name: 'Remote (Worldwide)',
            salary_range: 'Competitive',
            job_type: 'Remote',
            is_remote: true,
            apply_url: item.link,
            description: item.description,
            tags: ['Remote', 'Open Board'],
            ats_source: 'WeWorkRemotely',
            source_category: 'Open Source',
            published_at: item.pubDate
          }));
        }
        for (const item of himalayasJobs) {
          const loc = Array.isArray(item.locationRestrictions) && item.locationRestrictions.length
            ? `Remote (${item.locationRestrictions.join(', ')})`
            : 'Remote (Worldwide)';
          const salary = item.minSalary && item.maxSalary
            ? `${item.currency || '$'}${Math.round(item.minSalary / 1000)}k - ${Math.round(item.maxSalary / 1000)}k`
            : 'Competitive';
          jobs.push(normalizeJobRecord({
            id: `him-${item.guid || item.applicationLink}`,
            title: item.title,
            company: item.companyName,
            location_name: loc,
            salary_range: salary,
            job_type: 'Remote',
            is_remote: true,
            apply_url: item.applicationLink || item.guid,
            description: decodeHtml(item.excerpt || item.description || '').slice(0, 350),
            tags: Array.isArray(item.categories) ? item.categories.slice(0, 4) : ['Remote'],
            ats_source: 'Himalayas',
            source_category: 'Open Source'
          }));
        }
      }
    } catch {
      // Static build without Vite middleware: silently skip bridge
    }
  }
  return jobs;
}

/**
 * 7. Official Company ATS: Greenhouse
 */
async function fetchGreenhouseBoard({ token, company }) {
  const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`, {
    signal: AbortSignal.timeout(6500)
  });
  if (!res.ok) return [];
  const data = await res.json();
  const list = Array.isArray(data.jobs) ? data.jobs : [];
  return list.slice(0, 120).map((item) => {
    const locName = item.location?.name || 'Global';
    const isRemote = locName.toLowerCase().includes('remote');
    return normalizeJobRecord({
      id: `gh-${token}-${item.id}`,
      title: item.title,
      company,
      location_name: locName,
      salary_range: 'Official Career Portal',
      job_type: isRemote ? 'Remote' : 'Full-time',
      is_remote: isRemote,
      apply_url: item.absolute_url,
      description: `${item.title} at ${company} (${locName}). Official Greenhouse ATS posting.`,
      tags: [company, 'Greenhouse', isRemote ? 'Remote' : 'On-site'],
      ats_source: 'Greenhouse ATS',
      source_category: 'Official ATS',
      verified_badge: 'Official ATS',
      published_at: item.updated_at
    });
  });
}

/**
 * 8. Official Company ATS: Ashby
 */
async function fetchAshbyBoard({ token, company }) {
  const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${token}?includeCompensation=true`, {
    signal: AbortSignal.timeout(6500)
  });
  if (!res.ok) return [];
  const data = await res.json();
  const list = Array.isArray(data.jobs) ? data.jobs : [];
  return list.slice(0, 100).map((item) => {
    const locParts = [
      item.location,
      ...(Array.isArray(item.secondaryLocations) ? item.secondaryLocations.map(s => s.location) : [])
    ].filter(Boolean);
    const locName = locParts.length ? [...new Set(locParts)].join('; ') : (item.isRemote ? 'Remote' : 'Global');
    const salary = item.compensation?.compensationTierSummary || 'Official Career Portal';
    const jobType = item.workplaceType || (item.isRemote ? 'Remote' : 'Full-time');

    return normalizeJobRecord({
      id: `ashby-${token}-${item.id}`,
      title: item.title,
      company,
      location_name: locName,
      salary_range: salary,
      job_type: jobType,
      is_remote: Boolean(item.isRemote),
      apply_url: item.jobUrl || item.applyUrl,
      description: (item.descriptionPlain || `${item.title} at ${company} (${locName}).`).slice(0, 350),
      tags: [item.department, item.team, 'Ashby'].filter(Boolean).slice(0, 5),
      ats_source: 'Ashby ATS',
      source_category: 'Official ATS',
      verified_badge: 'Official ATS',
      published_at: item.publishedAt
    });
  });
}

/**
 * 9. Official Company ATS: Lever
 */
async function fetchLeverBoard({ token, company }) {
  const res = await fetch(`https://api.lever.co/v0/postings/${token}?mode=json`, {
    signal: AbortSignal.timeout(6500)
  });
  if (!res.ok) return [];
  const list = await res.json();
  if (!Array.isArray(list)) return [];
  return list.slice(0, 100).map((item) => {
    const allLocs = item.categories?.allLocations?.length
      ? item.categories.allLocations.join('; ')
      : item.categories?.location || 'Global';
    const isRemote = item.workplaceType === 'remote' || allLocs.toLowerCase().includes('remote');
    const jobType = item.workplaceType === 'hybrid'
      ? 'Hybrid'
      : isRemote
      ? 'Remote'
      : item.categories?.commitment || 'Full-time';

    return normalizeJobRecord({
      id: `lever-${token}-${item.id}`,
      title: item.text,
      company,
      location_name: allLocs,
      salary_range: extractSalaryFromText(item.descriptionPlain || '') || 'Official Career Portal',
      job_type: jobType,
      is_remote: isRemote,
      apply_url: item.hostedUrl || item.applyUrl,
      description: (item.descriptionPlain || `${item.text} at ${company}`).slice(0, 350),
      tags: [item.categories?.department, item.categories?.team, 'Lever'].filter(Boolean).slice(0, 5),
      ats_source: 'Lever ATS',
      source_category: 'Official ATS',
      verified_badge: 'Official ATS',
      published_at: item.createdAt ? new Date(item.createdAt).toISOString() : null
    });
  });
}

/**
 * 10. Official Company ATS: SmartRecruiters
 */
async function fetchSmartRecruitersBoard({ token, company }) {
  const res = await fetch(`https://api.smartrecruiters.com/v1/companies/${token}/postings?limit=100`, {
    signal: AbortSignal.timeout(6500)
  });
  if (!res.ok) return [];
  const data = await res.json();
  const list = Array.isArray(data.content) ? data.content : [];
  return list.map((item) => {
    const locName = [item.location?.city, item.location?.region, item.location?.country]
      .filter(Boolean)
      .join(', ') || 'Global';
    const isRemote = Boolean(item.location?.remote);
    return normalizeJobRecord({
      id: `sr-${token}-${item.id}`,
      title: item.name,
      company,
      location_name: locName,
      salary_range: 'Official Career Portal',
      job_type: isRemote ? 'Remote' : 'Full-time',
      is_remote: isRemote,
      apply_url: `https://jobs.smartrecruiters.com/${token}/${item.id}`,
      description: `${item.name} at ${company} (${locName}). Official SmartRecruiters ATS posting.`,
      tags: [item.department?.label, item.experienceLevel?.label, 'SmartRecruiters'].filter(Boolean).slice(0, 5),
      ats_source: 'SmartRecruiters ATS',
      source_category: 'Official ATS',
      verified_badge: 'Official ATS',
      published_at: item.releasedDate
    });
  });
}

/**
 * Fetch live local hiring & tech job news articles for the active landmark's city.
 */
export async function fetchHiringNewsForCity(landmarkName = 'Bengaluru') {
  const city = (landmarkName || 'Bengaluru').split(',').slice(-1)[0].trim() || landmarkName.split(',')[0].trim();
  const key = city.toLowerCase();
  if (newsCache.has(key)) return newsCache.get(key);

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch(`/api/news-hiring?city=${encodeURIComponent(city)}`, {
        signal: AbortSignal.timeout(6000)
      });
      if (res.ok) {
        const data = await res.json();
        const articles = Array.isArray(data.articles) ? data.articles : [];
        newsCache.set(key, articles);
        return articles;
      }
    } catch {
      // Fallback empty if static build without middleware
    }
  }
  return [];
}

/**
 * Fetch and cache the live global real-job pool across News, Open Source, and Official ATS feeds.
 */
export async function getLiveJobPool(forceRefresh = false) {
  const now = Date.now();

  if (!forceRefresh && memoryPool && now - memoryFetchedAt < CACHE_TTL_MS) {
    return { pool: memoryPool, sourceStats: memorySourceStats, fromCache: true };
  }

  if (!forceRefresh && typeof sessionStorage !== 'undefined') {
    try {
      const cachedRaw = sessionStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed?.pool?.length && now - parsed.fetchedAt < CACHE_TTL_MS) {
          memoryPool = parsed.pool;
          memorySourceStats = parsed.sourceStats;
          memoryFetchedAt = parsed.fetchedAt;
          return { pool: memoryPool, sourceStats: memorySourceStats, fromCache: true };
        }
      }
    } catch {
      // Ignore storage parse issues
    }
  }

  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    const tasks = [
      { label: 'Hacker News', fn: fetchHackerNewsJobs },
      { label: 'HN Jobs', fn: fetchHackerNewsJobStories },
      { label: 'Arbeitnow', fn: fetchArbeitnowJobs },
      { label: 'Remotive', fn: fetchRemotiveJobs },
      { label: 'Jobicy', fn: fetchJobicyJobs },
      { label: 'RemoteOK', fn: fetchRemoteOkJobs },
      { label: 'OSS Bridge', fn: fetchCommunityOssBridge },
      ...GREENHOUSE_BOARDS.map(b => ({ label: `Greenhouse:${b.company}`, fn: () => fetchGreenhouseBoard(b) })),
      ...ASHBY_BOARDS.map(b => ({ label: `Ashby:${b.company}`, fn: () => fetchAshbyBoard(b) })),
      ...LEVER_BOARDS.map(b => ({ label: `Lever:${b.company}`, fn: () => fetchLeverBoard(b) })),
      ...SMARTRECRUITERS_BOARDS.map(b => ({ label: `SmartRecruiters:${b.company}`, fn: () => fetchSmartRecruitersBoard(b) }))
    ];

    const settled = await Promise.allSettled(tasks.map(t => t.fn()));
    const dedupMap = new Map();
    const stats = {
      hackerNews: 0,
      openBoards: 0,
      officialAts: 0,
      activeFeeds: 0
    };

    settled.forEach((res, idx) => {
      if (res.status !== 'fulfilled' || !Array.isArray(res.value) || res.value.length === 0) return;
      stats.activeFeeds++;
      const label = tasks[idx].label;
      if (label === 'Hacker News' || label === 'HN Jobs') stats.hackerNews += res.value.length;
      else if (['Arbeitnow', 'Remotive', 'Jobicy', 'RemoteOK', 'OSS Bridge'].includes(label)) stats.openBoards += res.value.length;
      else stats.officialAts += res.value.length;

      for (const job of res.value) {
        const key = job.apply_url || job.id;
        if (!dedupMap.has(key)) {
          dedupMap.set(key, job);
        }
      }
    });

    let pool = Array.from(dedupMap.values());

    if (pool.length === 0 && Array.isArray(DEMO_JOBS) && DEMO_JOBS.length > 0) {
      pool = DEMO_JOBS.map(j => normalizeJobRecord({ ...j, ats_source: j.ats_source || 'Cached Snapshot' }));
    }

    memoryPool = pool;
    memorySourceStats = stats;
    memoryFetchedAt = Date.now();

    if (typeof sessionStorage !== 'undefined') {
      try {
        const compactPool = pool.map(j => ({
          ...j,
          description: (j.description || '').slice(0, 180)
        }));
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({
          pool: compactPool,
          sourceStats: stats,
          fetchedAt: memoryFetchedAt
        }));
      } catch {
        // Ignore quota errors
      }
    }

    inflightPromise = null;
    return { pool, sourceStats: stats, fromCache: false };
  })();

  return inflightPromise;
}

/**
 * Filter the real live job pool around the selected landmark (lat, lon) and radiusKm.
 */
export async function fetchLiveNearbyJobs({
  lat,
  lon,
  radiusKm = 25,
  includeRemote = true,
  forceRefresh = false
}) {
  const radiusMeters = radiusKm * 1000;
  const targetRegion = inferRegionFromCoords(lat, lon);
  const { pool, sourceStats, fromCache } = await getLiveJobPool(forceRefresh);

  const nearbyPhysical = [];
  const remoteJobs = [];

  for (const job of pool) {
    const locs = Array.isArray(job.resolved_locations) && job.resolved_locations.length > 0
      ? job.resolved_locations
      : (job.latitude && job.longitude ? [{ lat: job.latitude, lon: job.longitude, label: job.location_name }] : []);

    if (locs.length > 0) {
      let bestDist = Infinity;
      let bestLoc = null;
      for (const loc of locs) {
        const d = calculateDistanceMeters(lat, lon, loc.lat, loc.lon);
        if (d < bestDist) {
          bestDist = d;
          bestLoc = loc;
        }
      }

      if (bestLoc && bestDist <= radiusMeters) {
        nearbyPhysical.push({
          ...job,
          latitude: bestLoc.lat,
          longitude: bestLoc.lon,
          lat: bestLoc.lat,
          lon: bestLoc.lon,
          matched_hub_label: bestLoc.label,
          distance_meters: bestDist,
          commute: calculateCommuteTimes(bestDist),
          is_map_pinned: true
        });
        continue;
      }
    }

    if (
      includeRemote &&
      (job.is_remote || job.is_purely_remote) &&
      isRemoteJobCompatibleWithRegion(job.location_name, targetRegion)
    ) {
      remoteJobs.push({
        ...job,
        latitude: null,
        longitude: null,
        distance_meters: Number.MAX_SAFE_INTEGER,
        commute: null,
        is_map_pinned: false
      });
    }
  }

  nearbyPhysical.sort((a, b) => a.distance_meters - b.distance_meters);

  return {
    localJobs: nearbyPhysical,
    remoteJobs,
    jobs: [...nearbyPhysical, ...remoteJobs],
    physicalCount: nearbyPhysical.length,
    remoteCount: remoteJobs.length,
    targetRegion,
    totalPoolCount: pool.length,
    sourceStats,
    fromCache
  };
}
