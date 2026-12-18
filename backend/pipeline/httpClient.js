/**
 * Resilient HTTP Client with:
 * - Per-domain rate limiting
 * - Exponential backoff retry on 429 / 5xx / transient errors
 * - Configurable request timeout
 * - robots.txt compliance cache
 */

const domainLastRequestAt = new Map();
const robotsCache = new Map();

const DEFAULT_USER_AGENT = 'JobRadarAggregator/2.0 (+https://github.com/jobradar; respectful-bot)';

export async function waitForDomainSlot(urlStr, rateLimitPerMin = 30) {
  let host = 'default';
  try {
    host = new URL(urlStr).hostname;
  } catch {
    return;
  }
  const minIntervalMs = Math.max(50, Math.ceil(60000 / Math.max(1, rateLimitPerMin)));
  const last = domainLastRequestAt.get(host) || 0;
  const elapsed = Date.now() - last;
  if (elapsed < minIntervalMs) {
    await new Promise(r => setTimeout(r, minIntervalMs - elapsed));
  }
  domainLastRequestAt.set(host, Date.now());
}

export async function isAllowedByRobots(urlStr, userAgent = 'JobRadarAggregator') {
  try {
    const u = new URL(urlStr);
    const origin = u.origin;
    if (!robotsCache.has(origin)) {
      try {
        const res = await fetch(`${origin}/robots.txt`, {
          headers: { 'User-Agent': DEFAULT_USER_AGENT },
          signal: AbortSignal.timeout(3500)
        });
        if (!res.ok) {
          robotsCache.set(origin, []);
        } else {
          const text = await res.text();
          const disallowPaths = parseRobotsDisallows(text, userAgent);
          robotsCache.set(origin, disallowPaths);
        }
      } catch {
        robotsCache.set(origin, []);
      }
    }

    const rules = robotsCache.get(origin) || [];
    const reqPath = u.pathname + u.search;
    return !rules.some(rule => rule === '/' || (rule && reqPath.startsWith(rule)));
  } catch {
    return true;
  }
}

function parseRobotsDisallows(robotsTxt = '', botName = 'JobRadarAggregator') {
  const lines = robotsTxt.split(/\r?\n/);
  let currentGroupMatches = false;
  const disallows = [];

  for (const rawLine of lines) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;
    const [keyRaw, ...valParts] = line.split(':');
    const key = (keyRaw || '').trim().toLowerCase();
    const val = valParts.join(':').trim();

    if (key === 'user-agent') {
      const ua = val.toLowerCase();
      currentGroupMatches = ua === '*' || ua.includes(botName.toLowerCase());
    } else if (key === 'disallow' && currentGroupMatches && val) {
      disallows.push(val);
    }
  }
  return disallows;
}

export async function fetchWithResilience(url, options = {}) {
  const {
    timeoutMs = 9000,
    retries = 2,
    rateLimitPerMin = 30,
    respectRobots = false,
    headers = {},
    method = 'GET',
    body = undefined
  } = options;

  if (respectRobots) {
    const allowed = await isAllowedByRobots(url);
    if (!allowed) {
      const err = new Error(`Blocked by robots.txt policy for ${url}`);
      err.code = 'ROBOTS_DISALLOWED';
      throw err;
    }
  }

  let lastError = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    await waitForDomainSlot(url, rateLimitPerMin);

    try {
      const res = await fetch(url, {
        method,
        body,
        headers: {
          'User-Agent': DEFAULT_USER_AGENT,
          'Accept': 'application/json, application/rss+xml, application/xml, text/xml, text/html;q=0.8',
          ...headers
        },
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (res.status === 429 || (res.status >= 500 && res.status <= 599)) {
        lastError = new Error(`HTTP ${res.status} from ${url}`);
        lastError.httpStatus = res.status;
        if (attempt < retries) {
          const retryAfter = Number(res.headers.get('retry-after')) || 0;
          const delayMs = retryAfter > 0 ? retryAfter * 1000 : 800 * Math.pow(2, attempt);
          await new Promise(r => setTimeout(r, Math.min(delayMs, 8000)));
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} from ${url}`);
        err.httpStatus = res.status;
        throw err;
      }

      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries && !err.httpStatus) {
        await new Promise(r => setTimeout(r, 600 * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}
