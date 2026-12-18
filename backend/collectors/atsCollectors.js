import { fetchWithResilience } from '../pipeline/httpClient.js';
import { normalizeJob, decodeHtmlText } from '../normalizer/jobNormalizer.js';

function parsePersonioXml(xml = '', board) {
  const positions = [];
  const matches = xml.matchAll(/<position>([\s\S]*?)<\/position>/gi);
  for (const m of matches) {
    const block = m[1];
    const get = (tag) => decodeHtmlText((block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')) || [])[1] || '');
    const id = get('id');
    const name = get('name');
    if (!id || !name) continue;
    const subcompany = get('subcompany') || board.company_name;
    const office = get('office');
    const schedule = get('schedule');
    const empType = get('employmentType');
    const createdAt = get('createdAt');
    const desc = decodeHtmlText((block.match(/<jobDescriptions>([\s\S]*?)<\/jobDescriptions>/i) || [])[1] || '');
    const jobUrl = `${board.careers_url.replace(/\/$/, '')}/job/${id}`;

    positions.push(normalizeJob({
      externalId: id,
      title: name,
      companyName: subcompany,
      companyWebsite: board.company_website || null,
      description: desc || null,
      locationStrings: office ? [office] : [],
      explicitCity: office || null,
      isRemote: office.toLowerCase().includes('remote'),
      employmentType: [empType, schedule].filter(Boolean).join(' · ') || null,
      postedAt: createdAt || null,
      originalSource: `ats_personio`,
      originalUrl: jobUrl,
      applyUrl: jobUrl,
      companyId: board.company_id,
      boardId: board.id,
      rawPayload: { id, name, subcompany, office, schedule, empType, createdAt }
    }));
  }
  return positions;
}

function parseTeamtailorRss(xml = '', board) {
  const items = [];
  const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1];
    const get = (tag) => decodeHtmlText((block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')) || [])[1] || '');
    const title = get('title');
    const link = get('link');
    const desc = get('description');
    const pubDate = get('pubDate');
    const locCity = get('tt:city') || get('tt:name');
    const locCountry = get('tt:country');
    if (!title || !link) continue;

    items.push(normalizeJob({
      externalId: link,
      title,
      companyName: board.company_name,
      companyWebsite: board.company_website || null,
      description: desc,
      locationStrings: [locCity, locCountry].filter(Boolean),
      explicitCity: locCity || null,
      explicitCountry: locCountry || null,
      isRemote: `${title} ${desc}`.toLowerCase().includes('remote'),
      postedAt: pubDate || null,
      originalSource: 'ats_teamtailor',
      originalUrl: link,
      applyUrl: link,
      companyId: board.company_id,
      boardId: board.id,
      rawPayload: { title, link, pubDate, locCity, locCountry }
    }));
  }
  return items;
}

export const ATS_COLLECTORS = {
  async greenhouse(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 180 });
    const json = await res.json();
    const list = Array.isArray(json.jobs) ? json.jobs : [];
    return list.map(item =>
      normalizeJob({
        externalId: item.id,
        title: item.title,
        companyName: board.company_name,
        companyWebsite: board.company_website || null,
        companyLogo: board.company_logo || null,
        description: item.content || null,
        locationStrings: item.location?.name ? [item.location.name] : [],
        isRemote: (item.location?.name || '').toLowerCase().includes('remote'),
        postedAt: item.updated_at || null,
        originalSource: 'ats_greenhouse',
        originalUrl: item.absolute_url,
        applyUrl: item.absolute_url,
        tags: Array.isArray(item.departments) ? item.departments.map(d => d.name).filter(Boolean) : [],
        companyId: board.company_id,
        boardId: board.id,
        rawPayload: item
      })
    );
  },

  async lever(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 180 });
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list.map(item => {
      const locs = item.categories?.allLocations?.length
        ? item.categories.allLocations
        : item.categories?.location ? [item.categories.location] : [];
      return normalizeJob({
        externalId: item.id,
        title: item.text,
        companyName: board.company_name,
        companyWebsite: board.company_website || null,
        companyLogo: board.company_logo || null,
        description: item.descriptionPlain || item.description || null,
        locationStrings: locs,
        isRemote: item.workplaceType === 'remote',
        isHybrid: item.workplaceType === 'hybrid',
        isOnsite: item.workplaceType === 'onsite',
        rawWorkplace: item.workplaceType || '',
        employmentType: item.categories?.commitment || null,
        postedAt: item.createdAt || null,
        originalSource: 'ats_lever',
        originalUrl: item.hostedUrl,
        applyUrl: item.applyUrl || item.hostedUrl,
        tags: [item.categories?.department, item.categories?.team].filter(Boolean),
        companyId: board.company_id,
        boardId: board.id,
        rawPayload: item
      });
    });
  },

  async ashby(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 180 });
    const json = await res.json();
    const list = Array.isArray(json.jobs) ? json.jobs : [];
    return list.map(item => {
      const locs = [
        item.location,
        ...(Array.isArray(item.secondaryLocations) ? item.secondaryLocations.map(s => s.location) : [])
      ].filter(Boolean);
      const addr = item.address?.postalAddress || {};
      return normalizeJob({
        externalId: item.id,
        title: item.title,
        companyName: board.company_name,
        companyWebsite: board.company_website || null,
        companyLogo: board.company_logo || null,
        description: item.descriptionPlain || item.descriptionHtml || null,
        locationStrings: locs,
        explicitCity: addr.addressLocality || null,
        explicitRegion: addr.addressRegion || null,
        explicitCountry: addr.addressCountry || null,
        isRemote: Boolean(item.isRemote),
        rawWorkplace: item.workplaceType || '',
        employmentType: item.employmentType || null,
        salaryRange: item.compensation?.compensationTierSummary || null,
        postedAt: item.publishedAt || null,
        originalSource: 'ats_ashby',
        originalUrl: item.jobUrl || item.applyUrl,
        applyUrl: item.applyUrl || item.jobUrl,
        tags: [item.department, item.team].filter(Boolean),
        companyId: board.company_id,
        boardId: board.id,
        rawPayload: item
      });
    });
  },

  async smartrecruiters(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 30 });
    const json = await res.json();
    const list = Array.isArray(json.content) ? json.content : [];
    return list.map(item => {
      const locStr = [item.location?.city, item.location?.region, item.location?.country].filter(Boolean).join(', ');
      const jobUrl = `https://jobs.smartrecruiters.com/${board.board_token}/${item.id}`;
      return normalizeJob({
        externalId: item.id,
        title: item.name,
        companyName: board.company_name,
        companyWebsite: board.company_website || null,
        locationStrings: locStr ? [locStr] : [],
        explicitCity: item.location?.city || null,
        explicitRegion: item.location?.region || null,
        explicitCountry: item.location?.country || null,
        explicitAddress: item.location?.address || null,
        isRemote: Boolean(item.location?.remote),
        employmentType: item.typeOfEmployment?.label || null,
        postedAt: item.releasedDate || null,
        originalSource: 'ats_smartrecruiters',
        originalUrl: jobUrl,
        applyUrl: jobUrl,
        tags: [item.department?.label, item.experienceLevel?.label].filter(Boolean),
        companyId: board.company_id,
        boardId: board.id,
        rawPayload: item
      });
    });
  },

  async recruitee(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 30 });
    const json = await res.json();
    const list = Array.isArray(json.offers) ? json.offers : [];
    return list.map(item =>
      normalizeJob({
        externalId: item.id,
        title: item.title,
        companyName: item.company_name || board.company_name,
        companyWebsite: board.company_website || null,
        description: `${item.description || ''} ${item.requirements || ''}`.trim() || null,
        locationStrings: item.location ? [item.location] : [],
        explicitCity: item.city || null,
        explicitRegion: item.state_name || null,
        explicitCountry: item.country || null,
        isRemote: Boolean(item.remote),
        isHybrid: Boolean(item.hybrid),
        isOnsite: Boolean(item.on_site),
        employmentType: item.employment_type_code || null,
        salaryMin: item.salary?.min || null,
        salaryMax: item.salary?.max || null,
        salaryCurrency: item.salary?.currency || null,
        postedAt: item.published_at || item.created_at || null,
        expiresAt: item.close_at || null,
        originalSource: 'ats_recruitee',
        originalUrl: item.careers_url,
        applyUrl: item.careers_apply_url || item.careers_url,
        tags: item.tags || [],
        companyId: board.company_id,
        boardId: board.id,
        rawPayload: item
      })
    );
  },

  async personio(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 20 });
    const xml = await res.text();
    return parsePersonioXml(xml, board);
  },

  async teamtailor(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 20 });
    const xml = await res.text();
    return parseTeamtailorRss(xml, board);
  },

  async breezy(board) {
    const res = await fetchWithResilience(board.api_endpoint, { rateLimitPerMin: 20 });
    const list = await res.json();
    if (!Array.isArray(list)) return [];
    return list.map(item =>
      normalizeJob({
        externalId: item.id || item.friendly_id,
        title: item.name,
        companyName: item.company?.name || board.company_name,
        locationStrings: item.location?.name ? [item.location.name] : [],
        explicitCity: item.location?.city || null,
        explicitRegion: item.location?.state?.name || null,
        explicitCountry: item.location?.country?.name || null,
        isRemote: Boolean(item.location?.is_remote),
        employmentType: item.type?.name || null,
        salaryRange: item.salary || null,
        postedAt: item.published_date || null,
        originalSource: 'ats_breezy',
        originalUrl: item.url,
        applyUrl: item.url,
        tags: [item.department].filter(Boolean),
        companyId: board.company_id,
        boardId: board.id,
        rawPayload: item
      })
    );
  }
};
