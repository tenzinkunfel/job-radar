import crypto from 'crypto';
import { KNOWN_LOCATIONS, resolveKnownCoordinates } from '../../src/services/locationResolver.js';

export function decodeHtmlText(html = '') {
  if (!html) return '';
  return String(html)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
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

export function canonicalizeUrl(urlStr = '') {
  if (!urlStr) return '';
  try {
    const u = new URL(urlStr.trim());
    const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'gh_src'];
    trackingParams.forEach(p => u.searchParams.delete(p));
    return u.toString().replace(/\/$/, '');
  } catch {
    return String(urlStr).trim();
  }
}

export function classifyJobType(title = '', rawType = '', description = '') {
  const combined = `${title} ${rawType} ${description}`.toLowerCase();
  if (/\b(intern|internship|werkstudent|praktikum|trainee|apprentice)\b/.test(combined)) return 'internship';
  if (/\b(part[- ]?time|teilzeit|mini[- ]?job|20\s?h\/week|hours\/week)\b/.test(combined)) return 'part-time';
  if (/\b(freelance|freelancer|contractor|independent consultant)\b/.test(combined)) return 'freelance';
  if (/\b(contract|fixed[- ]?term|temporary|b2b)\b/.test(combined)) return 'contract';
  return 'full-time';
}

export function inferWorkplaceType({ isRemote, isHybrid, isOnsite, locationStr = '', title = '', rawWorkplace = '' }) {
  const combined = `${rawWorkplace} ${locationStr} ${title}`.toLowerCase();
  if (isHybrid || combined.includes('hybrid')) return 'hybrid';
  if (isRemote || combined.includes('remote') || combined.includes('anywhere') || combined.includes('worldwide')) {
    if (isOnsite || combined.includes('onsite') || combined.includes('on-site')) return 'hybrid';
    return 'remote';
  }
  if (isOnsite || combined.includes('onsite') || combined.includes('on-site') || combined.includes('in-office')) return 'onsite';
  return locationStr ? 'onsite' : 'unknown';
}

export function parseSalaryInfo({ min = null, max = null, currency = null, rangeText = null }) {
  let salaryMin = typeof min === 'number' && !Number.isNaN(min) && min > 0 ? min : null;
  let salaryMax = typeof max === 'number' && !Number.isNaN(max) && max > 0 ? max : null;
  let salaryCurrency = currency || null;
  let salaryRange = rangeText && String(rangeText).trim() ? String(rangeText).trim() : null;

  if (salaryRange && (!salaryCurrency || (!salaryMin && !salaryMax))) {
    if (salaryRange.includes('$') || /\bUSD\b/i.test(salaryRange)) salaryCurrency = salaryCurrency || 'USD';
    else if (salaryRange.includes('€') || /\bEUR\b/i.test(salaryRange)) salaryCurrency = salaryCurrency || 'EUR';
    else if (salaryRange.includes('£') || /\bGBP\b/i.test(salaryRange)) salaryCurrency = salaryCurrency || 'GBP';
    else if (salaryRange.includes('₹') || /\bINR\b/i.test(salaryRange)) salaryCurrency = salaryCurrency || 'INR';
  }

  if (!salaryRange && (salaryMin || salaryMax)) {
    const sym = salaryCurrency || '';
    salaryRange = salaryMin && salaryMax
      ? `${sym}${salaryMin} - ${sym}${salaryMax}`
      : `${sym}${salaryMin || salaryMax}`;
  }

  return {
    salary_min: salaryMin,
    salary_max: salaryMax,
    salary_range: salaryRange,
    salary_currency: salaryCurrency
  };
}

const US_STATES = new Set(['CA', 'NY', 'WA', 'TX', 'IL', 'MA', 'CO', 'GA', 'FL', 'AZ', 'NC', 'PA', 'DC', 'OR', 'VA', 'NJ']);
const INDIA_STATES = new Set(['UP', 'AP', 'MP', 'TELANGANA', 'MAHARASHTRA', 'KARNATAKA', 'HARYANA', 'TAMIL NADU', 'WEST BENGAL', 'GUJARAT', 'RAJASTHAN', 'KERALA', 'ODISHA', 'JHARKHAND']);

function normalizeCountryAndRegion(rawCountry, rawRegion) {
  if (!rawCountry) return { country: null, region: rawRegion || null };
  const c = rawCountry.trim();
  const upper = c.toUpperCase();
  if (upper === 'USA' || upper === 'US' || upper === 'U.S.' || upper === 'UNITED STATES OF AMERICA') {
    return { country: 'United States', region: rawRegion || null };
  }
  if (upper === 'UK' || upper === 'U.K.') {
    return { country: 'United Kingdom', region: rawRegion || null };
  }
  if (US_STATES.has(upper)) {
    return { country: 'United States', region: rawRegion || c };
  }
  if (INDIA_STATES.has(upper)) {
    return { country: 'India', region: rawRegion || c };
  }
  return { country: c, region: rawRegion || null };
}

export function resolveJobLocations({
  locationStrings = [],
  explicitCity = null,
  explicitRegion = null,
  explicitCountry = null,
  explicitAddress = null,
  workplaceType = 'unknown',
  companyName = ''
}) {
  const candidates = locationStrings.filter(Boolean);
  const locations = [];
  const seen = new Set();

  for (const raw of candidates) {
    const segments = String(raw).split(/[;|/]/).map(s => s.trim()).filter(Boolean);
    for (const seg of segments) {
      const resolved = resolveKnownCoordinates(seg, companyName);
      if (resolved) {
        const parts = resolved.label.split(',').map(p => p.trim());
        const city = explicitCity || parts[0] || null;
        const rawCountry = explicitCountry || (parts.length > 1 ? parts[parts.length - 1] : null);
        const normGeo = normalizeCountryAndRegion(rawCountry, explicitRegion);
        const country = normGeo.country;
        const region = normGeo.region;
        const key = `${city || ''}|${country || ''}|${resolved.lat.toFixed(3)}|${resolved.lon.toFixed(3)}`;
        if (!seen.has(key)) {
          seen.add(key);
          locations.push({
            country,
            region,
            city,
            address: explicitAddress || null,
            latitude: resolved.lat,
            longitude: resolved.lon,
            geo_accuracy: explicitAddress ? 'exact_address' : 'city'
          });
        }
      }
    }
  }

  // Fallback: check KNOWN_LOCATIONS substring across explicit city/country
  if (locations.length === 0 && (explicitCity || explicitCountry)) {
    const resolved = resolveKnownCoordinates(`${explicitCity || ''} ${explicitCountry || ''}`, companyName);
    if (resolved) {
      locations.push({
        country: explicitCountry || resolved.label.split(',').pop()?.trim() || null,
        region: explicitRegion || null,
        city: explicitCity || resolved.label.split(',')[0]?.trim() || null,
        address: explicitAddress || null,
        latitude: resolved.lat,
        longitude: resolved.lon,
        geo_accuracy: explicitAddress ? 'exact_address' : 'city'
      });
    }
  }

  const primary = locations[0] || null;
  let geoAccuracy = 'unknown';
  if (primary?.address) geoAccuracy = 'exact_address';
  else if (primary?.city && primary?.latitude) geoAccuracy = 'city';
  else if (explicitRegion) geoAccuracy = 'region';
  else if (explicitCountry) geoAccuracy = 'country';
  else if (workplaceType === 'remote') geoAccuracy = 'remote_only';

  const fallbackNorm = normalizeCountryAndRegion(explicitCountry, explicitRegion);
  return {
    country: primary?.country || fallbackNorm.country || null,
    city: primary?.city || explicitCity || null,
    region: primary?.region || fallbackNorm.region || null,
    address: primary?.address || explicitAddress || null,
    geo_accuracy: geoAccuracy,
    locations
  };
}

/**
 * Compute conservative deduplication hash using company + title + city + country
 * so distinct roles or distinct cities are never falsely merged.
 */
export function computeCanonicalHash({ companyName, title, city, country, originalUrl, applyUrl }) {
  const norm = (s = '') => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const c = norm(companyName);
  const t = norm(title);
  const ci = norm(city || 'remote');
  const co = norm(country || 'global');
  const base = c && t ? `${c}|${t}|${ci}|${co}` : canonicalizeUrl(applyUrl || originalUrl);
  return crypto.createHash('sha256').update(base).digest('hex');
}

/**
 * Convert any source item into the standard normalized internal job record.
 * Never invents missing salary, address, company, or application URL.
 */
export function normalizeJob({
  externalId,
  title,
  companyName,
  companyWebsite = null,
  companyLogo = null,
  description = null,
  locationStrings = [],
  explicitCity = null,
  explicitRegion = null,
  explicitCountry = null,
  explicitAddress = null,
  isRemote = false,
  isHybrid = false,
  isOnsite = false,
  rawWorkplace = '',
  employmentType = null,
  salaryMin = null,
  salaryMax = null,
  salaryCurrency = null,
  salaryRange = null,
  postedAt = null,
  expiresAt = null,
  originalSource,
  originalUrl,
  applyUrl = null,
  tags = [],
  sourceId = null,
  companyId = null,
  boardId = null,
  rawPayload
}) {
  const now = new Date().toISOString();
  const cleanTitle = decodeHtmlText(title || '');
  const cleanCompany = decodeHtmlText(companyName || '');
  const cleanDesc = decodeHtmlText(description || '') || null;
  const cleanOriginalUrl = canonicalizeUrl(originalUrl || '');
  const cleanApplyUrl = canonicalizeUrl(applyUrl || originalUrl || '');

  const workplaceType = inferWorkplaceType({
    isRemote,
    isHybrid,
    isOnsite,
    locationStr: locationStrings.join('; '),
    title: cleanTitle,
    rawWorkplace
  });

  const jobClassification = classifyJobType(cleanTitle, employmentType || '', cleanDesc || '');
  const salary = parseSalaryInfo({
    min: salaryMin,
    max: salaryMax,
    currency: salaryCurrency,
    rangeText: salaryRange
  });

  const geo = resolveJobLocations({
    locationStrings,
    explicitCity,
    explicitRegion,
    explicitCountry,
    explicitAddress,
    workplaceType,
    companyName: cleanCompany
  });

  const canonicalHash = computeCanonicalHash({
    companyName: cleanCompany,
    title: cleanTitle,
    city: geo.city,
    country: geo.country,
    originalUrl: cleanOriginalUrl,
    applyUrl: cleanApplyUrl
  });

  const isoPostedAt = postedAt ? safeIsoDate(postedAt) : null;
  const isoExpiresAt = expiresAt ? safeIsoDate(expiresAt) : null;
  const isExpired = Boolean(isoExpiresAt && new Date(isoExpiresAt).getTime() < Date.now());

  return {
    job: {
      canonical_hash: canonicalHash,
      external_id: String(externalId || canonicalHash.slice(0, 16)),
      source_id: sourceId,
      company_id: companyId,
      board_id: boardId,
      title: cleanTitle,
      company_name: cleanCompany,
      company_website: companyWebsite || null,
      company_logo: companyLogo || null,
      description: cleanDesc,
      country: geo.country,
      city: geo.city,
      region: geo.region,
      address: geo.address,
      workplace_type: workplaceType,
      employment_type: employmentType || null,
      job_classification: jobClassification,
      salary_min: salary.salary_min,
      salary_max: salary.salary_max,
      salary_range: salary.salary_range,
      salary_currency: salary.salary_currency,
      posted_at: isoPostedAt,
      expires_at: isoExpiresAt,
      original_source: originalSource,
      original_url: cleanOriginalUrl,
      apply_url: cleanApplyUrl,
      last_collected_at: now,
      last_verified_at: now,
      geo_accuracy: geo.geo_accuracy,
      status: isExpired ? 'expired' : 'active',
      tags: Array.isArray(tags) ? tags.slice(0, 10) : [],
      raw_payload: rawPayload ?? {}
    },
    locations: geo.locations
  };
}

function safeIsoDate(val) {
  try {
    if (typeof val === 'number') {
      const ms = val < 1e12 ? val * 1000 : val;
      return new Date(ms).toISOString();
    }
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  } catch {
    return null;
  }
}
