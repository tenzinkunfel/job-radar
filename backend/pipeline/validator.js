/**
 * Job Validation & Expiration Detection
 * Never invents missing fields. Flags invalid application URLs,
 * missing required fields, or expired postings.
 */

export function isValidHttpUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return false;
  try {
    const u = new URL(urlStr.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    if (!u.hostname || !u.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

export function validateNormalizedJob(job) {
  const errors = [];

  if (!job.title || job.title.trim().length < 2) {
    errors.push('missing_or_short_title');
  }
  if (!job.company_name || job.company_name.trim().length < 1) {
    errors.push('missing_company_name');
  }
  if (!isValidHttpUrl(job.apply_url)) {
    errors.push('invalid_apply_url');
  }
  if (!isValidHttpUrl(job.original_url)) {
    errors.push('invalid_original_url');
  }

  // Check expiration
  if (job.expires_at) {
    const expTime = new Date(job.expires_at).getTime();
    if (!Number.isNaN(expTime) && expTime < Date.now()) {
      return { valid: true, expired: true, errors: [] };
    }
  }

  return {
    valid: errors.length === 0,
    expired: false,
    errors
  };
}
