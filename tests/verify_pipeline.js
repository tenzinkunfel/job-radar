import { evaluateScamScore } from '../scripts/ingest_jobs.js';
import { calculateDistanceMeters, calculateCommuteTimes } from '../src/services/jobService.js';

console.log('🧪 Running JobRadar Verification Unit Tests...\n');

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

// Test 1: Anti-Scam Rule Engine - Legitimate Job with Greenhouse ATS
const legitimateJob = {
  title: 'Frontend Software Engineer',
  description: 'Join our distributed engineering team. Competitive pay and healthcare.',
  company_name: 'Stripe Inc',
  url: 'https://boards.greenhouse.io/stripe/jobs/12345'
};
const legitScore = evaluateScamScore(legitimateJob);
assert(legitScore.score === 0, 'Legitimate job with ATS link receives score 0');
assert(legitScore.isVerified === true, 'Legitimate job is marked verified');
assert(legitScore.trustedATS === true, 'Greenhouse ATS recognized correctly');

// Test 2: Anti-Scam Rule Engine - High Risk Scam Job (Registration fee + Telegram + Gmail)
const scamJob = {
  title: 'Online Typing Work (₹3000/day guaranteed)',
  description: 'Urgent hiring! Guaranteed income without interview. Mandatory registration fee of 1200 INR. Contact on Telegram only: @fastjobshr or email hrrecruitment2026@gmail.com',
  company_name: 'Fast Cash HR',
  url: 'http://careers-easy.xyz'
};
const scamScore = evaluateScamScore(scamJob);
assert(scamScore.score >= 70, `Scam job flagged with high risk score (actual: ${scamScore.score})`);
assert(scamScore.isVerified === false, 'Scam job marked as unverified/dangerous');
assert(scamScore.flags.length >= 2, `Identified red flag rules (count: ${scamScore.flags.length})`);

// Test 3: Spatial Distance Math (Haversine formula)
// Distance between Koramangala (12.9352, 77.6245) and Indiranagar (12.9719, 77.6411) in Bengaluru is ~4.4km
const dist = calculateDistanceMeters(12.9352, 77.6245, 12.9719, 77.6411);
assert(dist > 4000 && dist < 5000, `Haversine distance accurate (${dist}m, expected ~4400m)`);

// Test 4: Commute Time Calculations
const commute = calculateCommuteTimes(5000); // 5km
assert(commute.distanceKm === '5.0 km', 'Distance formatted correctly');
assert(commute.rawMinutes.driving > 0, 'Driving time computed');
assert(commute.rawMinutes.transit > 0, 'Transit time computed');
assert(commute.rawMinutes.walking > 0, 'Walking time computed');

console.log(`\n==========================================`);
console.log(`Test Results: ${passed} passed, ${failed} failed`);
console.log(`==========================================\n`);

if (failed > 0) {
  process.exit(1);
}
