import { fetchWithResilience } from '../pipeline/httpClient.js';
import { normalizeJob, decodeHtmlText } from '../normalizer/jobNormalizer.js';
import { KNOWN_LOCATIONS } from '../../src/services/locationResolver.js';

function parseRssItems(xml = '') {
  const items = [];
  const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1];
    const getTag = (tag) => decodeHtmlText((block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')) || [])[1] || '');
    const title = getTag('title');
    const link = getTag('link') || getTag('guid');
    const description = getTag('description') || getTag('content:encoded');
    const pubDate = getTag('pubDate') || getTag('dc:date');
    const category = getTag('category');
    if (title && link) {
      items.push({ title, link, description, pubDate, category, rawXml: block.slice(0, 1500) });
    }
  }
  return items;
}

function extractFirstExternalUrl(html = '', fallbackId = '') {
  const hrefMatch = html.match(/href=["'](https?:\/\/[^"']+)["']/i) || html.match(/(https?:\/\/[^\s<>"']+)/i);
  if (hrefMatch && hrefMatch[1]) {
    const clean = hrefMatch[1].replace(/&#x2F;/g, '/').replace(/&amp;/g, '&');
    if (!clean.includes('news.ycombinator.com')) return clean;
  }
  return fallbackId ? `https://news.ycombinator.com/item?id=${fallbackId}` : null;
}

function extractSalaryRange(text = '') {
  const match = text.match(/([$€£₹]\s?\d{2,3}(?:,\d{3}|\.\d+)?\s?[kKlL]?(?:\s?[-–to]+\s?[$€£₹]?\s?\d{2,3}(?:,\d{3}|\.\d+)?\s?[kKlL]?)?(?:\s?\/?\s?(?:yr|year|pa|mo|hr))?)/i);
  return match && match[1] && match[1].length >= 4 ? match[1].trim() : null;
}

export const PORTAL_COLLECTORS = {
  // 1. Arbeitnow (paginated)
  async arbeitnow(source) {
    const items = [];
    for (let page = 1; page <= 2; page++) {
      const res = await fetchWithResilience(`${source.endpoint_url}?page=${page}`, {
        rateLimitPerMin: source.rate_limit_per_min
      });
      const json = await res.json();
      const rows = Array.isArray(json.data) ? json.data : [];
      if (rows.length === 0) break;

      for (const item of rows) {
        const hasLoc = Boolean(item.location && item.location.trim());
        items.push(normalizeJob({
          externalId: item.slug || item.url,
          title: item.title,
          companyName: item.company_name,
          description: item.description,
          locationStrings: hasLoc ? [item.location] : [],
          isRemote: Boolean(item.remote),
          employmentType: Array.isArray(item.job_types) ? item.job_types.join(', ') : null,
          salaryRange: extractSalaryRange(decodeHtmlText(item.description || '')),
          postedAt: item.created_at,
          originalSource: source.slug,
          originalUrl: item.url,
          applyUrl: item.url,
          tags: item.tags || [],
          sourceId: source.id,
          rawPayload: item
        }));
      }
    }
    return items;
  },

  // 2. Himalayas (paginated via offset/limit)
  async himalayas(source) {
    const items = [];
    for (const offset of [0, 20, 40]) {
      const res = await fetchWithResilience(`${source.endpoint_url}?limit=20&offset=${offset}`, {
        rateLimitPerMin: source.rate_limit_per_min
      });
      const json = await res.json();
      const rows = Array.isArray(json.jobs) ? json.jobs : [];
      if (rows.length === 0) break;

      for (const item of rows) {
        const countries = Array.isArray(item.locationRestrictions) ? item.locationRestrictions : [];
        items.push(normalizeJob({
          externalId: item.guid || item.applicationLink,
          title: item.title,
          companyName: item.companyName,
          companyLogo: item.companyLogo || null,
          description: item.description || item.excerpt,
          locationStrings: countries,
          explicitCountry: countries.length === 1 ? countries[0] : null,
          isRemote: true,
          employmentType: item.employmentType || null,
          salaryMin: item.minSalary || null,
          salaryMax: item.maxSalary || null,
          salaryCurrency: item.currency || null,
          postedAt: item.pubDate || null,
          expiresAt: item.expiryDate || null,
          originalSource: source.slug,
          originalUrl: item.guid || item.applicationLink,
          applyUrl: item.applicationLink || item.guid,
          tags: item.categories || [],
          sourceId: source.id,
          rawPayload: item
        }));
      }
    }
    return items;
  },

  // 3. RemoteOK
  async remoteok(source) {
    const res = await fetchWithResilience(source.endpoint_url, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const json = await res.json();
    const rows = Array.isArray(json) ? json.slice(1) : [];
    return rows.filter(r => r && r.position && r.company).map(item =>
      normalizeJob({
        externalId: item.id || item.slug,
        title: item.position,
        companyName: item.company,
        companyLogo: item.company_logo || item.logo || null,
        description: item.description,
        locationStrings: item.location ? [item.location] : [],
        isRemote: true,
        salaryMin: item.salary_min > 0 ? item.salary_min : null,
        salaryMax: item.salary_max > 0 ? item.salary_max : null,
        salaryCurrency: item.salary_min > 0 ? 'USD' : null,
        postedAt: item.date || item.epoch,
        originalSource: source.slug,
        originalUrl: item.url,
        applyUrl: item.apply_url || item.url,
        tags: item.tags || [],
        sourceId: source.id,
        rawPayload: item
      })
    );
  },

  // 4. Jobicy v2
  async jobicy(source) {
    const res = await fetchWithResilience(`${source.endpoint_url}?count=50`, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const json = await res.json();
    const rows = Array.isArray(json.jobs) ? json.jobs : [];
    return rows.map(item =>
      normalizeJob({
        externalId: item.id || item.url,
        title: item.jobTitle,
        companyName: item.companyName,
        companyLogo: item.companyLogo || null,
        description: item.jobDescription || item.jobExcerpt,
        locationStrings: item.jobGeo ? [item.jobGeo] : [],
        isRemote: true,
        employmentType: Array.isArray(item.jobType) ? item.jobType.join(', ') : null,
        salaryMin: item.annualSalaryMin ? Number(item.annualSalaryMin) : null,
        salaryMax: item.annualSalaryMax ? Number(item.annualSalaryMax) : null,
        salaryCurrency: item.salaryCurrency || null,
        postedAt: item.pubDate || null,
        originalSource: source.slug,
        originalUrl: item.url,
        applyUrl: item.url,
        tags: item.jobIndustry || [],
        sourceId: source.id,
        rawPayload: item
      })
    );
  },

  // 5. Remotive
  async remotive(source) {
    const res = await fetchWithResilience(source.endpoint_url, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const json = await res.json();
    const rows = Array.isArray(json.jobs) ? json.jobs : [];
    return rows.map(item =>
      normalizeJob({
        externalId: item.id,
        title: item.title,
        companyName: item.company_name,
        companyLogo: item.company_logo || null,
        description: item.description,
        locationStrings: item.candidate_required_location ? [item.candidate_required_location] : [],
        isRemote: true,
        employmentType: item.job_type || null,
        salaryRange: item.salary || null,
        postedAt: item.publication_date || null,
        originalSource: source.slug,
        originalUrl: item.url,
        applyUrl: item.url,
        tags: item.tags || [item.category].filter(Boolean),
        sourceId: source.id,
        rawPayload: item
      })
    );
  },

  // 6. We Work Remotely RSS
  async weworkremotely(source) {
    const res = await fetchWithResilience(source.endpoint_url, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const xml = await res.text();
    return parseRssItems(xml).map(item => {
      const colonIdx = item.title.indexOf(':');
      const company = colonIdx > 0 ? item.title.slice(0, colonIdx).trim() : 'We Work Remotely Employer';
      const role = colonIdx > 0 ? item.title.slice(colonIdx + 1).trim() : item.title;
      return normalizeJob({
        externalId: item.link,
        title: role,
        companyName: company,
        description: item.description,
        isRemote: true,
        postedAt: item.pubDate || null,
        originalSource: source.slug,
        originalUrl: item.link,
        applyUrl: item.link,
        tags: item.category ? [item.category] : [],
        sourceId: source.id,
        rawPayload: item
      });
    });
  },

  // 7. Working Nomads
  async workingnomads(source) {
    const res = await fetchWithResilience(source.endpoint_url, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map(item =>
      normalizeJob({
        externalId: item.url,
        title: item.title,
        companyName: item.company_name,
        description: item.description,
        locationStrings: item.location ? [item.location] : [],
        isRemote: true,
        postedAt: item.pub_date || null,
        originalSource: source.slug,
        originalUrl: item.url,
        applyUrl: item.url,
        tags: typeof item.tags === 'string' ? item.tags.split(',').map(s => s.trim()).filter(Boolean) : [],
        sourceId: source.id,
        rawPayload: item
      })
    );
  },

  // 8. Landing.jobs
  async landingjobs(source) {
    const res = await fetchWithResilience(source.endpoint_url, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map(item => {
      const locs = Array.isArray(item.locations)
        ? item.locations.map(l => [l.city, l.country_code].filter(Boolean).join(', ')).filter(Boolean)
        : [];
      return normalizeJob({
        externalId: item.id,
        title: item.title,
        companyName: item.company_name || `Landing.jobs Employer #${item.id}`,
        description: `${item.role_description || ''} ${item.main_requirements || ''}`.trim(),
        locationStrings: locs,
        isRemote: Boolean(item.remote),
        employmentType: item.type || null,
        salaryMin: item.gross_salary_low || null,
        salaryMax: item.gross_salary_high || null,
        salaryCurrency: item.currency_code || null,
        postedAt: item.published_at || item.created_at || null,
        expiresAt: item.expires_at || null,
        originalSource: source.slug,
        originalUrl: item.url,
        applyUrl: item.url,
        tags: item.tags || [],
        sourceId: source.id,
        rawPayload: item
      });
    });
  },

  // 9. Hacker News Who is Hiring (latest 2 monthly threads)
  async hackernews_whoishiring(source) {
    const sRes = await fetchWithResilience(`${source.endpoint_url}&hitsPerPage=6`, {
      rateLimitPerMin: source.rate_limit_per_min
    });
    const sData = await sRes.json();
    const stories = (sData.hits || []).filter(h => (h.title || '').toLowerCase().includes('who is hiring')).slice(0, 2);

    const jobs = [];
    for (const story of stories) {
      const itemRes = await fetchWithResilience(`https://hn.algolia.com/api/v1/items/${story.objectID}`, {
        rateLimitPerMin: source.rate_limit_per_min
      });
      const storyData = await itemRes.json();
      const children = (storyData.children || []).filter(c => c && c.text && !c.deleted).slice(0, 220);

      for (const c of children) {
        const rawHtml = c.text || '';
        const headerLine = decodeHtmlText(rawHtml.split(/<p>|\\n|<br\s*\/?>/i)[0] || '');
        const fullText = decodeHtmlText(rawHtml);
        if (!headerLine || headerLine.length < 5) continue;

        const parts = headerLine.split('|').map(p => p.trim()).filter(Boolean);
        const company = (parts[0] || c.author || '').slice(0, 80);
        if (!company) continue;

        let title = 'Software Engineer';
        const locStrings = [];
        for (let i = 1; i < parts.length; i++) {
          const seg = parts[i];
          const lower = seg.toLowerCase();
          const hasCity = KNOWN_LOCATIONS.some(k => k.keys.some(kw => lower.includes(kw)));
          if (hasCity || lower.includes('remote') || lower.includes('onsite') || lower.includes('hybrid')) {
            locStrings.push(seg);
          } else if (title === 'Software Engineer' && !seg.startsWith('http') && seg.length < 90) {
            title = seg;
          }
        }

        const hnUrl = `https://news.ycombinator.com/item?id=${c.id}`;
        const extUrl = extractFirstExternalUrl(rawHtml, c.id) || hnUrl;

        jobs.push(normalizeJob({
          externalId: c.id,
          title,
          companyName: company,
          description: fullText,
          locationStrings: locStrings,
          isRemote: fullText.toLowerCase().includes('remote'),
          isHybrid: fullText.toLowerCase().includes('hybrid'),
          isOnsite: fullText.toLowerCase().includes('onsite') || fullText.toLowerCase().includes('on-site'),
          salaryRange: extractSalaryRange(fullText),
          postedAt: c.created_at,
          originalSource: source.slug,
          originalUrl: hnUrl,
          applyUrl: extUrl,
          sourceId: source.id,
          rawPayload: { id: c.id, author: c.author, created_at: c.created_at, text: fullText }
        }));
      }
    }
    return jobs;
  },

  // 10. Hacker News Official YC Job Stories
  async hackernews_jobstories(source) {
    const idsRes = await fetchWithResilience(source.endpoint_url, {
      rateLimitPerMin: 180
    });
    const ids = (await idsRes.json()).slice(0, 30);
    const jobs = [];

    const settled = await Promise.allSettled(
      ids.map(id =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, { signal: AbortSignal.timeout(5000) })
          .then(r => (r.ok ? r.json() : null))
      )
    );

    for (const res of settled) {
      if (res.status !== 'fulfilled' || !res.value?.title) continue;
      const item = res.value;
      const m = item.title.match(/^(.+?)\s+(?:is\s+hiring|are\s+hiring|seeks)\s+(.+)$/i);
      const company = m ? m[1].replace(/\s*\(YC [^)]+\)/i, '').trim() : item.title.split(' ')[0];
      const role = m ? m[2].trim() : item.title;
      const matchedLocs = KNOWN_LOCATIONS.filter(e => e.keys.some(k => item.title.toLowerCase().includes(k))).map(e => e.label);
      const hnUrl = `https://news.ycombinator.com/item?id=${item.id}`;

      jobs.push(normalizeJob({
        externalId: item.id,
        title: role,
        companyName: company,
        description: item.text || item.title,
        locationStrings: matchedLocs,
        isRemote: item.title.toLowerCase().includes('remote'),
        postedAt: item.time,
        originalSource: source.slug,
        originalUrl: hnUrl,
        applyUrl: item.url || hnUrl,
        tags: ['YC Startup', 'Hacker News'],
        sourceId: source.id,
        rawPayload: item
      }));
    }
    return jobs;
  },

  // 11. Python.org Jobs RSS
  async python_org(source) {
    const res = await fetchWithResilience(source.endpoint_url, { rateLimitPerMin: source.rate_limit_per_min });
    const xml = await res.text();
    return parseRssItems(xml).map(item => {
      const [role, company] = item.title.split(',').map(s => s.trim());
      return normalizeJob({
        externalId: item.link,
        title: role || item.title,
        companyName: company || 'Python Software Foundation Listing',
        description: item.description,
        isRemote: item.description.toLowerCase().includes('remote'),
        postedAt: item.pubDate || null,
        originalSource: source.slug,
        originalUrl: item.link,
        applyUrl: item.link,
        tags: ['Python'],
        sourceId: source.id,
        rawPayload: item
      });
    });
  },

  // 12. GolangProjects RSS
  async golangprojects(source) {
    const res = await fetchWithResilience(source.endpoint_url, { rateLimitPerMin: source.rate_limit_per_min });
    const xml = await res.text();
    return parseRssItems(xml).map(item => {
      const atSplit = item.title.split(' at ');
      const role = atSplit[0]?.trim() || item.title;
      const company = atSplit[1]?.split('(')[0]?.trim() || 'GolangProjects Employer';
      return normalizeJob({
        externalId: item.link,
        title: role,
        companyName: company,
        description: item.description,
        isRemote: `${item.title} ${item.description}`.toLowerCase().includes('remote'),
        postedAt: item.pubDate || null,
        originalSource: source.slug,
        originalUrl: item.link,
        applyUrl: item.link,
        tags: ['Golang'],
        sourceId: source.id,
        rawPayload: item
      });
    });
  },

  // 13. WordPress Jobs RSS
  async wordpress_jobs(source) {
    const res = await fetchWithResilience(source.endpoint_url, { rateLimitPerMin: source.rate_limit_per_min });
    const xml = await res.text();
    return parseRssItems(xml).map(item =>
      normalizeJob({
        externalId: item.link,
        title: item.title,
        companyName: 'WordPress Jobs Employer',
        description: item.description,
        isRemote: `${item.title} ${item.description}`.toLowerCase().includes('remote'),
        postedAt: item.pubDate || null,
        originalSource: source.slug,
        originalUrl: item.link,
        applyUrl: item.link,
        tags: ['WordPress', item.category].filter(Boolean),
        sourceId: source.id,
        rawPayload: item
      })
    );
  }
};
