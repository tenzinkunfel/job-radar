/**
 * Anti-Scam Risk Rule Engine
 * Analyzes job title, description, company name, and apply URL.
 * Returns a transparent 0-100 risk score, verification status, and detected flags.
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

  // 3. Legitimate enterprise Applicant Tracking Systems (ATS) & trusted portals (-30)
  const trustedDomains = [
    { domain: 'lever.co', name: 'Lever ATS' },
    { domain: 'greenhouse.io', name: 'Greenhouse ATS' },
    { domain: 'ashbyhq.com', name: 'Ashby ATS' },
    { domain: 'workday.com', name: 'Workday Enterprise' },
    { domain: 'smartrecruiters.com', name: 'SmartRecruiters' },
    { domain: 'breezy.hr', name: 'Breezy HR' },
    { domain: 'workable.com', name: 'Workable ATS' },
    { domain: 'stripe.com/jobs', name: 'Stripe Official Careers' },
    { domain: 'news.ycombinator.com', name: 'Hacker News Official Thread' },
    { domain: 'arbeitnow.com', name: 'Arbeitnow Verified Board' },
    { domain: 'remotive.com', name: 'Remotive Verified Board' },
    { domain: 'jobicy.com', name: 'Jobicy Verified Board' }
  ];

  let trustedATS = false;
  for (const ats of trustedDomains) {
    if (url.includes(ats.domain)) {
      score = Math.max(0, score - 30);
      flags.push(`Verified hiring portal (${ats.name})`);
      trustedATS = true;
      break;
    }
  }

  const finalScore = Math.min(100, Math.max(0, score));
  const isVerified = finalScore < 30;

  return {
    score: finalScore,
    isVerified,
    flags,
    trustedATS
  };
}
